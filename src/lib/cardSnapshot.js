const dataUrlCache = new Map();
let fontCssPromise = null;

async function fetchAsDataUrl(url) {
  if (!url) return null;
  if (url.startsWith("data:")) return url;
  if (dataUrlCache.has(url)) return dataUrlCache.get(url);

  const promise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(url, {
        mode: "cors",
        credentials: "same-origin",
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  })();

  dataUrlCache.set(url, promise);
  return promise;
}

function resolveCssUrls(value, baseUrl) {
  return value.replace(/url\((['"]?)(.*?)\1\)/g, (match, quote, rawUrl) => {
    if (!rawUrl || rawUrl.startsWith("data:") || rawUrl.startsWith("#")) return match;
    try {
      return `url("${new URL(rawUrl, baseUrl).href}")`;
    } catch {
      return match;
    }
  });
}

async function rewriteCssUrls(value, baseUrl) {
  const resolved = resolveCssUrls(value, baseUrl);
  const urls = [];
  resolved.replace(/url\((['"]?)(.*?)\1\)/g, (match, quote, rawUrl) => {
    if (rawUrl && !rawUrl.startsWith("data:") && !rawUrl.startsWith("#")) {
      urls.push(rawUrl);
    }
    return match;
  });
  if (!urls.length) return resolved;

  const replacements = await Promise.all(urls.map((url) => fetchAsDataUrl(url)));
  let index = 0;
  return resolved.replace(/url\((['"]?)(.*?)\1\)/g, (match, quote, rawUrl) => {
    if (!rawUrl || rawUrl.startsWith("data:") || rawUrl.startsWith("#")) return match;
    const dataUrl = replacements[index++];
    return dataUrl ? `url("${dataUrl}")` : match;
  });
}

function getFontCss() {
  if (fontCssPromise) return fontCssPromise;

  fontCssPromise = (async () => {
    const rules = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let cssRules;
      try {
        cssRules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!cssRules) continue;
      for (const rule of Array.from(cssRules)) {
        if (rule.type === CSSRule.FONT_FACE_RULE) {
          rules.push(rule.cssText);
        }
      }
    }
    if (!rules.length) return "";
    const base = document.baseURI;
    const rewritten = await Promise.all(
      rules.map((rule) => rewriteCssUrls(rule, base))
    );
    return rewritten.join("\n");
  })();

  return fontCssPromise;
}

function copyInputState(source, clone) {
  if (source.tagName === "INPUT") {
    clone.setAttribute("value", source.value ?? "");
    if (source.checked) clone.setAttribute("checked", "");
    else clone.removeAttribute("checked");
    if (source.indeterminate) clone.setAttribute("data-snapshot-indeterminate", "true");
  } else if (source.tagName === "TEXTAREA") {
    clone.textContent = source.value ?? "";
  } else if (source.tagName === "OPTION") {
    if (source.selected) clone.setAttribute("selected", "");
    else clone.removeAttribute("selected");
  }
}

function buildStyleString(computed) {
  const parts = [];
  for (let i = 0; i < computed.length; i++) {
    const prop = computed[i];
    if (prop.startsWith("--") || prop === "inline-size" || prop === "block-size") continue;
    const value = computed.getPropertyValue(prop);
    if (!value) continue;
    parts.push(`${prop}:${value}`);
  }
  parts.push("animation:none");
  parts.push("transition:none");
  parts.push("caret-color:transparent");
  return `${parts.join(";")};`;
}

async function inlineSubtree(source, clone, baseUrl, dimensions) {
  const tasks = [];

  const processPair = (src, dst, isRoot) => {
    if (src.nodeType === Node.ELEMENT_NODE) {
      copyInputState(src, dst);

      const computed = window.getComputedStyle(src);
      let style = buildStyleString(computed);
      const isSingleLineControl =
        !isRoot &&
        (src.tagName === "A" || src.tagName === "BUTTON") &&
        src.getClientRects().length <= 1;
      const rootSuffix = isRoot
        ? `margin:0;transform:none;translate:none;rotate:none;scale:none;opacity:1;position:relative;left:0;top:0;right:auto;bottom:auto;width:${dimensions.width}px;height:${dimensions.height}px;min-width:0;min-height:0;max-width:none;max-height:none;box-sizing:border-box;`
        : isSingleLineControl
          ? "white-space:nowrap;"
          : "";

      if (src.tagName === "IMG" || dst.tagName === "IMG") {
        const isInvisible =
          computed.opacity === "0" ||
          computed.visibility === "hidden" ||
          computed.display === "none";
        const srcUrl = src.currentSrc || src.src;
        dst.removeAttribute("srcset");
        if (isInvisible) {
          dst.removeAttribute("src");
          if (dst.style) dst.style.visibility = "hidden";
        } else {
          dst.setAttribute("loading", "eager");
          dst.setAttribute("decoding", "sync");
          if (srcUrl) {
            tasks.push(
              fetchAsDataUrl(srcUrl).then((dataUrl) => {
                if (dataUrl) dst.setAttribute("src", dataUrl);
                else {
                  dst.removeAttribute("src");
                  dst.setAttribute("data-snapshot-missing", "true");
                  if (dst.style) dst.style.visibility = "hidden";
                }
              })
            );
          }
        }
      }

      if (style.includes("url(")) {
        tasks.push(
          rewriteCssUrls(style, baseUrl).then((rewritten) => {
            dst.setAttribute("style", rewritten + rootSuffix);
          })
        );
      } else {
        dst.setAttribute("style", style + rootSuffix);
      }

      if (src.tagName === "CANVAS") {
        try {
          const img = document.createElement("img");
          img.src = src.toDataURL();
          img.setAttribute("style", style + rootSuffix);
          dst.replaceWith(img);
          return;
        } catch {}
      }
    }

    const srcChildren = src.childNodes;
    const dstChildren = dst.childNodes;
    for (let i = 0; i < srcChildren.length; i++) {
      processPair(srcChildren[i], dstChildren[i], false);
    }
  };

  processPair(source, clone, true);
  await Promise.all(tasks);
}

function roundedRectPath(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src, timeoutMs) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("Snapshot image timed out"));
    }, timeoutMs);
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error("Snapshot image failed"));
    };
    img.decoding = "async";
    img.src = src;
  });
}

export async function captureElement(element, options = {}) {
  const rect = element.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  if (width < 1 || height < 1) {
    throw new Error("Element has no size");
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = options.scale || dpr;
  const baseUrl = document.baseURI;

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {}
  }

  const fontCss = await getFontCss();
  const clone = element.cloneNode(true);
  if (clone.removeAttribute) clone.removeAttribute("data-card-shards-hidden");
  await inlineSubtree(element, clone, baseUrl, { width, height });

  const computed = window.getComputedStyle(element);
  const radius = Math.max(
    parseFloat(computed.borderTopLeftRadius) || 0,
    parseFloat(computed.borderTopRightRadius) || 0,
    parseFloat(computed.borderBottomRightRadius) || 0,
    parseFloat(computed.borderBottomLeftRadius) || 0
  );

  const serializer = new XMLSerializer();
  const cloneXml = serializer.serializeToString(clone);
  const pxWidth = Math.max(1, Math.ceil(width * scale));
  const pxHeight = Math.max(1, Math.ceil(height * scale));
  const safeFontCss = fontCss.replace(/]]>/g, "]]]]><![CDATA[>");

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pxWidth}" height="${pxHeight}" viewBox="0 0 ${width} ${height}">` +
    `<foreignObject x="0" y="0" width="${width}" height="${height}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${width}px;height:${height}px;overflow:hidden;background:transparent;">` +
    (safeFontCss ? `<style><![CDATA[${safeFontCss}]]></style>` : "") +
    cloneXml +
    `</div>` +
    `</foreignObject>` +
    `</svg>`;

  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  try {
    const img = await loadImage(url, options.timeoutMs || 6000);
    const canvas = document.createElement("canvas");
    canvas.width = pxWidth;
    canvas.height = pxHeight;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    roundedRectPath(ctx, 0, 0, width, height, radius);
    ctx.clip();
    ctx.drawImage(img, 0, 0, width, height);

    // Composite visible DOM <img> elements directly onto the canvas so mobile browsers
    // (where SVG <foreignObject> often drops nested <img> rasterization) never lose photos.
    const imgEls = element.querySelectorAll("img");
    for (let i = 0; i < imgEls.length; i++) {
      const el = imgEls[i];
      if (!el.complete || el.naturalWidth < 1 || el.naturalHeight < 1) continue;
      const elStyle = window.getComputedStyle(el);
      const opacity = parseFloat(elStyle.opacity);
      if (opacity <= 0.05 || elStyle.visibility === "hidden" || elStyle.display === "none") continue;

      // Also check ancestor opacity (e.g., crossfade wrapper div)
      let hiddenByParent = false;
      let p = el.parentElement;
      while (p && p !== element) {
        const ps = window.getComputedStyle(p);
        if (parseFloat(ps.opacity) <= 0.05 || ps.visibility === "hidden" || ps.display === "none") {
          hiddenByParent = true;
          break;
        }
        p = p.parentElement;
      }
      if (hiddenByParent) continue;

      const ir = el.getBoundingClientRect();
      if (ir.width < 1 || ir.height < 1) continue;

      const dx = ir.left - rect.left;
      const dy = ir.top - rect.top;
      const dw = ir.width;
      const dh = ir.height;

      // Find nearest rounded ancestor radius for clean rounded clipping
      let imgRadius = parseFloat(elStyle.borderTopLeftRadius) || 0;
      let rp = el.parentElement;
      while (rp && rp !== element && imgRadius === 0) {
        const rps = window.getComputedStyle(rp);
        if (rps.overflow === "hidden" || rps.overflowX === "hidden") {
          imgRadius = parseFloat(rps.borderTopLeftRadius) || 0;
        }
        rp = rp.parentElement;
      }

      ctx.save();
      if (imgRadius > 0) {
        roundedRectPath(ctx, dx, dy, dw, dh, imgRadius);
        ctx.clip();
      } else {
        ctx.beginPath();
        ctx.rect(dx, dy, dw, dh);
        ctx.clip();
      }

      const nw = el.naturalWidth;
      const nh = el.naturalHeight;
      const imgAspect = nw / nh;
      const boxAspect = dw / dh;

      let sx = 0;
      let sy = 0;
      let sw = nw;
      let sh = nh;

      if (elStyle.objectFit === "cover") {
        const posParts = (elStyle.objectPosition || "50% 50%").split(/\s+/);
        const px = posParts[0]?.endsWith("%") ? parseFloat(posParts[0]) / 100 : 0.5;
        const py = posParts[1]?.endsWith("%") ? parseFloat(posParts[1]) / 100 : 0.5;
        if (imgAspect > boxAspect) {
          sw = nh * boxAspect;
          sx = (nw - sw) * (Number.isFinite(px) ? px : 0.5);
        } else {
          sh = nw / boxAspect;
          sy = (nh - sh) * (Number.isFinite(py) ? py : 0.5);
        }
      }

      try {
        ctx.drawImage(el, sx, sy, sw, sh, dx, dy, dw, dh);
      } catch {}
      ctx.restore();
    }

    return {
      canvas,
      width,
      height,
      scale,
      radius,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function clearSnapshotCache() {
  dataUrlCache.clear();
  fontCssPromise = null;
}

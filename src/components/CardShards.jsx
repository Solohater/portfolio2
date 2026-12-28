"use client";

import { useEffect, useRef, useState } from "react";
import {
  getCombinedActivation,
  sharedWaveSync,
} from "@/components/background/waveSync";
import {
  computeTileFragmentTransform,
  computeVisibleCells,
} from "@/components/background/hexScreen";
import { captureElement } from "@/lib/cardSnapshot";

const ACTIVATION_EPS = 0.005;
const CAPTURE_MARGIN = 220;
const BIN_SIZE = 96;
const SNAPSHOT_MAX_PIXELS = 7e6;
const CANVAS_MAX_PIXELS = 14e6;
const CAPTURE_DELAY = 45;
const CAPTURE_SETTLE_DELAY = 1000;
const DIRTY_DEBOUNCE = 320;

const _transform = {};
const _queryStamp = { value: 0 };

function rectsIntersect(a, b) {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

function getTopLevelCard(node) {
  if (!node) return null;
  const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  if (!el || !el.closest) return null;
  let card = el.closest(".glass-card");
  if (!card) return null;
  let outer = card.parentElement && card.parentElement.closest(".glass-card");
  while (outer) {
    card = outer;
    outer = card.parentElement && card.parentElement.closest(".glass-card");
  }
  return card;
}

function buildSpatialIndex(cells) {
  const bins = new Map();
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const bx0 = Math.floor(cell.bbox.left / BIN_SIZE);
    const bx1 = Math.floor(cell.bbox.right / BIN_SIZE);
    const by0 = Math.floor(cell.bbox.top / BIN_SIZE);
    const by1 = Math.floor(cell.bbox.bottom / BIN_SIZE);
    for (let bx = bx0; bx <= bx1; bx++) {
      for (let by = by0; by <= by1; by++) {
        const key = `${bx}:${by}`;
        let arr = bins.get(key);
        if (!arr) {
          arr = [];
          bins.set(key, arr);
        }
        arr.push(cell);
      }
    }
  }
  return bins;
}

function queryIndex(index, rect, out) {
  out.length = 0;
  if (!index) return out;
  const stamp = ++_queryStamp.value;
  const bx0 = Math.floor(rect.left / BIN_SIZE);
  const bx1 = Math.floor(rect.right / BIN_SIZE);
  const by0 = Math.floor(rect.top / BIN_SIZE);
  const by1 = Math.floor(rect.bottom / BIN_SIZE);
  for (let bx = bx0; bx <= bx1; bx++) {
    for (let by = by0; by <= by1; by++) {
      const bin = index.get(`${bx}:${by}`);
      if (!bin) continue;
      for (let i = 0; i < bin.length; i++) {
        const cell = bin[i];
        if (cell._queryStamp === stamp) continue;
        cell._queryStamp = stamp;
        if (rectsIntersect(cell.bbox, rect)) out.push(cell);
      }
    }
  }
  out.sort((a, b) => a.id - b.id);
  return out;
}

function freeSnapshot(card) {
  if (!card.snapshot) return;
  const canvas = card.snapshot.canvas;
  if (canvas) {
    canvas.width = 0;
    canvas.height = 0;
  }
  card.snapshot = null;
}

function cameraSignature(camera) {
  return `${camera.position.x},${camera.position.y},${camera.position.z},${camera.quaternion.x},${camera.quaternion.y},${camera.quaternion.z},${camera.quaternion.w},${camera.fov},${camera.aspect}:${camera.matrixWorld.elements.join(",")}:${camera.projectionMatrix.elements.join(",")}`;
}

export default function CardShards() {
  const canvasRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let disposed = false;
    let rafId = 0;
    let queueTimer = 0;
    let resizeTimer = 0;
    let scanTimer = 0;
    let themeTimer = 0;
    let hasDrawn = false;
    let cellsDirty = true;
    let lastCameraSig = "";
    let frame = 0;

    const state = {
      cards: new Map(),
      queue: [],
      running: false,
      cells: [],
      bins: null,
      vw: window.innerWidth,
      vh: window.innerHeight,
      dpr: Math.min(window.devicePixelRatio || 1, 2),
      canvasScale: 1,
    };

    const computeCanvasScale = () => {
      const raw = Math.min(window.devicePixelRatio || 1, 2);
      const maxByPixels = Math.sqrt(
        CANVAS_MAX_PIXELS / Math.max(1, state.vw * state.vh)
      );
      return Math.max(0.5, Math.min(raw, maxByPixels));
    };

    const updateCanvasSize = () => {
      state.vw = window.innerWidth;
      state.vh = window.innerHeight;
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.canvasScale = computeCanvasScale();
      const pxWidth = Math.max(1, Math.round(state.vw * state.canvasScale));
      const pxHeight = Math.max(1, Math.round(state.vh * state.canvasScale));
      if (canvas.width !== pxWidth) canvas.width = pxWidth;
      if (canvas.height !== pxHeight) canvas.height = pxHeight;
      canvas.style.width = `${state.vw}px`;
      canvas.style.height = `${state.vh}px`;
      cellsDirty = true;
    };

    const setHidden = (card, hidden) => {
      if (card.hidden === hidden) return;
      card.hidden = hidden;
      if (hidden) card.el.setAttribute("data-card-shards-hidden", "true");
      else card.el.removeAttribute("data-card-shards-hidden");
    };

    const scheduleQueue = (delay = CAPTURE_DELAY) => {
      if (queueTimer || state.running || disposed) return;
      queueTimer = window.setTimeout(() => {
        queueTimer = 0;
        processQueue();
      }, delay);
    };

    const enqueue = (card, urgent = false) => {
      if (
        !card ||
        disposed ||
        !card.visible ||
        card.capturing ||
        card.failed ||
        card.enterTimer ||
        !state.cards.has(card.el)
      ) {
        return;
      }
      if (card.snapshot && !card.dirty) return;
      if (card.queued) {
        if (urgent) {
          const index = state.queue.indexOf(card);
          if (index > 0) {
            state.queue.splice(index, 1);
            state.queue.unshift(card);
          }
        }
        scheduleQueue(0);
        return;
      }
      card.queued = true;
      if (urgent) state.queue.unshift(card);
      else state.queue.push(card);
      scheduleQueue(0);
    };

    const markDirty = (card) => {
      if (!card || disposed) return;
      card.version = (card.version || 0) + 1;
      card.dirty = true;
      card.lazyDirty = false;
      card.failed = false;
      freeSnapshot(card);
      setHidden(card, false);
      if (card.visible) enqueue(card);
    };

    const invalidateCardLazy = (card) => {
      if (!card || disposed) return;
      card.version = (card.version || 0) + 1;
      card.dirty = true;
      card.lazyDirty = true;
      card.failed = false;
      // If currently mid-wave (hidden), keep existing snapshot until wave ends to avoid flicker
      if (!card.hidden) {
        freeSnapshot(card);
      }
    };

    const scheduleDirty = (card) => {
      if (!card || card.dirtyTimer) return;
      card.dirtyTimer = window.setTimeout(() => {
        card.dirtyTimer = 0;
        markDirty(card);
      }, DIRTY_DEBOUNCE);
    };

    const processQueue = async () => {
      if (state.running || disposed) return;
      const card = state.queue.shift();
      if (!card) return;
      card.queued = false;
      if (
        !state.cards.has(card.el) ||
        !card.visible ||
        card.failed ||
        (card.snapshot && !card.dirty)
      ) {
        scheduleQueue(0);
        return;
      }

      state.running = true;
      card.capturing = true;
      const startVersion = card.version || 0;

      try {
        const rect = card.el.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) {
          throw new Error("Card has no size");
        }
        const maxByPixels = Math.sqrt(
          SNAPSHOT_MAX_PIXELS / (rect.width * rect.height)
        );
        const scale = Math.max(
          0.75,
          Math.min(state.dpr, maxByPixels)
        );
        const snap = await captureElement(card.el, { scale });

        if (disposed || !state.cards.has(card.el)) {
          snap.canvas.width = 0;
          snap.canvas.height = 0;
          return;
        }

        const currentRect = card.el.getBoundingClientRect();
        const sizeMatches =
          Math.abs(currentRect.width - snap.width) <= 1.5 &&
          Math.abs(currentRect.height - snap.height) <= 1.5;
        const stale = (card.version || 0) !== startVersion;

        if (!card.visible || !sizeMatches || stale) {
          snap.canvas.width = 0;
          snap.canvas.height = 0;
          card.dirty = true;
          if (card.visible && !stale) enqueue(card);
          return;
        }

        freeSnapshot(card);
        card.snapshot = snap;
        card.settled = true;
        card.dirty = false;
        card.lazyDirty = false;
        card.failed = false;
        card.fails = 0;
      } catch {
        card.fails = (card.fails || 0) + 1;
        if (card.visible) card.failed = true;
      } finally {
        card.capturing = false;
        state.running = false;
        if (
          card.visible &&
          card.dirty &&
          !card.lazyDirty &&
          !card.failed &&
          !card.snapshot
        ) {
          enqueue(card);
        }
        scheduleQueue(CAPTURE_DELAY);
      }
    };

    const registerCard = (el) => {
      const card = {
        el,
        snapshot: null,
        dirty: true,
        capturing: false,
        queued: false,
        failed: false,
        fails: 0,
        visible: false,
        solidUntil: 0,
        hidden: false,
        version: 0,
        dirtyTimer: 0,
        enterTimer: 0,
        settled: false,
        lazyDirty: false,
        queryCells: [],
        inactiveCells: [],
        activeCells: [],
      };
      state.cards.set(el, card);
      intersectionObserver.observe(el);
      return card;
    };

    const unregisterCard = (card) => {
      intersectionObserver.unobserve(card.el);
      if (card.dirtyTimer) window.clearTimeout(card.dirtyTimer);
      if (card.enterTimer) window.clearTimeout(card.enterTimer);
      card.queued = false;
      setHidden(card, false);
      freeSnapshot(card);
      state.cards.delete(card.el);
    };

    const scan = () => {
      if (disposed) return;
      const nodes = document.querySelectorAll(".glass-card");
      const seen = new Set();
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (el.parentElement && el.parentElement.closest(".glass-card")) {
          continue;
        }
        seen.add(el);
        if (!state.cards.has(el)) registerCard(el);
      }
      for (const [el, card] of state.cards) {
        if (!seen.has(el) || !el.isConnected) unregisterCard(card);
      }
    };

    const scheduleScan = () => {
      if (scanTimer || disposed) return;
      scanTimer = window.setTimeout(() => {
        scanTimer = 0;
        scan();
      }, 80);
    };

    const invalidateAll = () => {
      for (const card of state.cards.values()) {
        card.version = (card.version || 0) + 1;
        card.dirty = true;
        card.lazyDirty = false;
        card.failed = false;
        card.fails = 0;
        freeSnapshot(card);
        setHidden(card, false);
        if (card.visible) enqueue(card);
      }
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const card = state.cards.get(entry.target);
          if (!card) continue;
          card.visible = entry.isIntersecting;
          if (entry.isIntersecting) {
            if (card.settled) {
              enqueue(card);
            } else if (!card.enterTimer) {
              card.enterTimer = window.setTimeout(() => {
                card.enterTimer = 0;
                card.settled = true;
                enqueue(card);
              }, CAPTURE_SETTLE_DELAY);
            }
          } else {
            if (card.enterTimer) {
              window.clearTimeout(card.enterTimer);
              card.enterTimer = 0;
            }
            freeSnapshot(card);
            card.dirty = true;
            card.lazyDirty = false;
            setHidden(card, false);
          }
        }
      },
      { rootMargin: `${CAPTURE_MARGIN}px 0px ${CAPTURE_MARGIN}px 0px` }
    );

    const mutationObserver = new MutationObserver((mutations) => {
      let needsScan = false;
      const dirtyEls = new Set();
      for (let i = 0; i < mutations.length; i++) {
        const mutation = mutations[i];
        if (mutation.type === "childList") {
          needsScan = true;
        }
        const cardEl = getTopLevelCard(mutation.target);
        if (
          cardEl &&
          state.cards.has(cardEl) &&
          !cardEl.hasAttribute("data-card-snapshot-manual")
        ) {
          dirtyEls.add(cardEl);
        }
      }
      if (needsScan) scheduleScan();
      for (const el of dirtyEls) {
        const card = state.cards.get(el);
        if (card) scheduleDirty(card);
      }
    });

    const themeObserver = new MutationObserver(() => {
      if (themeTimer) return;
      themeTimer = window.setTimeout(() => {
        themeTimer = 0;
        invalidateAll();
      }, 100);
    });

    const onPointerDown = (event) => {
      const cardEl = getTopLevelCard(event.target);
      if (!cardEl) return;
      const card = state.cards.get(cardEl);
      if (!card) return;
      card.solidUntil = performance.now() + 500;
      if (card.visible && !card.snapshot && !card.capturing) {
        enqueue(card, true);
      }
    };

    const onSnapshotChange = (event) => {
      const cardEl = getTopLevelCard(event.target);
      if (!cardEl) return;
      const card = state.cards.get(cardEl);
      if (!card) return;
      invalidateCardLazy(card);
    };

    const onResize = () => {
      updateCanvasSize();
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = 0;
        invalidateAll();
      }, 150);
    };

    const getCellActivation = (cell, currentFrame) => {
      if (cell._frame === currentFrame) return cell._activation;
      cell._frame = currentFrame;
      const activation = getCombinedActivation(cell.x, cell.z);
      cell._activation = activation;
      return activation;
    };

    const tick = () => {
      if (disposed) return;
      const camera = sharedWaveSync.camera;
      const vw = state.vw;
      const vh = state.vh;

      if (!camera) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const sig = cameraSignature(camera);
      if (sig !== lastCameraSig || cellsDirty || !state.bins) {
        lastCameraSig = sig;
        state.cells = computeVisibleCells(camera, vw, vh);
        state.bins = buildSpatialIndex(state.cells);
        cellsDirty = false;
      }

      if (hasDrawn) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasDrawn = false;
      }
      ctx.setTransform(
        state.canvasScale,
        0,
        0,
        state.canvasScale,
        0,
        0
      );

      frame += 1;
      const now = performance.now();
      const isLight = sharedWaveSync.isLight;

      for (const card of state.cards.values()) {
        if (!card.visible || !card.el.isConnected) {
          if (card.hidden) setHidden(card, false);
          continue;
        }

        const rect = card.el.getBoundingClientRect();
        if (
          rect.width < 1 ||
          rect.height < 1 ||
          rect.right <= 0 ||
          rect.bottom <= 0 ||
          rect.left >= vw ||
          rect.top >= vh
        ) {
          if (card.hidden) setHidden(card, false);
          continue;
        }

        const isSolid =
          card.solidUntil > now ||
          card.el.matches(":hover, :focus-within, :active");
        if (isSolid) {
          if (card.hidden) setHidden(card, false);
          continue;
        }

        if (card.lazyDirty && !card.snapshot) {
          const lazyRect = {
            left: Math.max(rect.left, 0),
            top: Math.max(rect.top, 0),
            right: Math.min(rect.right, vw),
            bottom: Math.min(rect.bottom, vh),
          };
          if (lazyRect.right > lazyRect.left && lazyRect.bottom > lazyRect.top) {
            const lazyCells = queryIndex(
              state.bins,
              lazyRect,
              card.queryCells
            );
            for (let i = 0; i < lazyCells.length; i++) {
              if (getCellActivation(lazyCells[i], frame) > ACTIVATION_EPS) {
                if (!card.capturing) enqueue(card, true);
                break;
              }
            }
          }
          if (card.hidden) setHidden(card, false);
          continue;
        }

        if (card.dirty && !card.snapshot) {
          if (card.visible) enqueue(card, true);
          if (card.hidden) setHidden(card, false);
          continue;
        }

        if (!card.snapshot) {
          if (card.visible && !card.failed) enqueue(card, true);
          if (card.hidden) setHidden(card, false);
          continue;
        }

        if (
          Math.abs(rect.width - card.snapshot.width) > 1.5 ||
          Math.abs(rect.height - card.snapshot.height) > 1.5
        ) {
          markDirty(card);
          if (card.hidden) setHidden(card, false);
          continue;
        }

        const queryRect = {
          left: Math.max(rect.left, 0),
          top: Math.max(rect.top, 0),
          right: Math.min(rect.right, vw),
          bottom: Math.min(rect.bottom, vh),
        };
        if (queryRect.right <= queryRect.left || queryRect.bottom <= queryRect.top) {
          if (card.hidden) setHidden(card, false);
          continue;
        }

        const cells = queryIndex(state.bins, queryRect, card.queryCells);
        const inactive = card.inactiveCells;
        const active = card.activeCells;
        inactive.length = 0;
        active.length = 0;

        for (let i = 0; i < cells.length; i++) {
          const cell = cells[i];
          const activation = getCellActivation(cell, frame);
          if (activation > ACTIVATION_EPS) active.push({ cell, activation });
          else inactive.push(cell);
        }

        if (active.length === 0) {
          if (card.hidden) setHidden(card, false);
          continue;
        }

        const snap = card.snapshot;
        if (!card.hidden) setHidden(card, true);

        if (inactive.length > 0) {
          ctx.save();
          ctx.beginPath();
          for (let i = 0; i < inactive.length; i++) {
            const verts = inactive[i].verts;
            ctx.moveTo(verts[0].x, verts[0].y);
            for (let k = 1; k < 6; k++) ctx.lineTo(verts[k].x, verts[k].y);
            ctx.closePath();
          }
          ctx.clip("nonzero");
          ctx.drawImage(
            snap.canvas,
            0,
            0,
            snap.canvas.width,
            snap.canvas.height,
            rect.left,
            rect.top,
            snap.width,
            snap.height
          );
          ctx.restore();
        }

        const ratioX = snap.canvas.width / snap.width;
        const ratioY = snap.canvas.height / snap.height;

        for (let i = 0; i < active.length; i++) {
          const { cell, activation } = active[i];
          const t = computeTileFragmentTransform(
            camera,
            cell.x,
            cell.z,
            activation,
            isLight,
            vw,
            vh,
            _transform
          );

          const x0 = Math.max(cell.bbox.left, rect.left);
          const x1 = Math.min(cell.bbox.right, rect.right);
          const y0 = Math.max(cell.bbox.top, rect.top);
          const y1 = Math.min(cell.bbox.bottom, rect.bottom);
          if (x1 <= x0 || y1 <= y0) continue;

          ctx.save();
          ctx.translate(cell.center.x + t.dx, cell.center.y + t.dy);
          ctx.scale(t.sx, t.sy);
          ctx.translate(-cell.center.x, -cell.center.y);
          ctx.beginPath();
          const verts = cell.verts;
          ctx.moveTo(verts[0].x, verts[0].y);
          for (let k = 1; k < 6; k++) ctx.lineTo(verts[k].x, verts[k].y);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(
            snap.canvas,
            (x0 - rect.left) * ratioX,
            (y0 - rect.top) * ratioY,
            (x1 - x0) * ratioX,
            (y1 - y0) * ratioY,
            x0,
            y0,
            x1 - x0,
            y1 - y0
          );
          ctx.restore();
        }

        hasDrawn = true;
      }

      rafId = requestAnimationFrame(tick);
    };

    updateCanvasSize();
    scan();

    const bodyObserverTarget = document.body;
    if (bodyObserverTarget) {
      mutationObserver.observe(bodyObserverTarget, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "class",
          "aria-pressed",
          "aria-expanded",
          "aria-selected",
          "aria-hidden",
          "hidden",
          "open",
          "selected",
        ],
      });
    }
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("card-snapshot-change", onSnapshotChange);
    window.addEventListener("resize", onResize);
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (queueTimer) window.clearTimeout(queueTimer);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      if (scanTimer) window.clearTimeout(scanTimer);
      if (themeTimer) window.clearTimeout(themeTimer);
      intersectionObserver.disconnect();
      mutationObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("card-snapshot-change", onSnapshotChange);
      window.removeEventListener("resize", onResize);
      for (const card of state.cards.values()) {
        if (card.dirtyTimer) window.clearTimeout(card.dirtyTimer);
        if (card.enterTimer) window.clearTimeout(card.enterTimer);
        setHidden(card, false);
        freeSnapshot(card);
      }
      state.cards.clear();
      state.queue.length = 0;
      if (hasDrawn) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: 45 }}
    />
  );
}

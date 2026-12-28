"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  TILE_GRID,
  TILE_REST_TOP_Y,
  getCombinedActivation,
  sharedWaveSync,
} from "@/components/background/waveSync";
import {
  computeProjectedCell,
  computeTileFragmentTransform,
  projectPoint,
} from "@/components/background/hexScreen";

const CELL_BAND_PAD = 90;
const _transform = {};

function computeHeaderCells(camera, rowRect, vw, vh) {
  const bandLeft = rowRect.left - CELL_BAND_PAD;
  const bandRight = rowRect.right + CELL_BAND_PAD;
  const bandTop = rowRect.top - CELL_BAND_PAD;
  const bandBottom = rowRect.bottom + CELL_BAND_PAD;

  const cells = [];
  const center = { x: 0, y: 0 };

  for (let i = 0; i < TILE_GRID.length; i++) {
    const tile = TILE_GRID[i];
    projectPoint(camera, tile.x, TILE_REST_TOP_Y, tile.z, vw, vh, center);

    if (
      center.x < bandLeft ||
      center.x > bandRight ||
      center.y < bandTop ||
      center.y > bandBottom
    ) {
      continue;
    }

    cells.push(computeProjectedCell(camera, tile, vw, vh));
  }

  return cells;
}

function collectHeaderItems(row) {
  const nodes = row.querySelectorAll("[data-shard-item]");
  const items = [];
  nodes.forEach((node) => {
    const rect = node.getBoundingClientRect();
    if (rect.width < 0.5 || rect.height < 0.5) return;
    items.push({
      id: node.dataset.shardItem,
      rect: {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
    });
  });
  return items;
}

function rectsIntersect(a, b) {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

export default function HeaderShards({
  rowRef,
  layoutKey,
  renderClone,
}) {
  const [viewport, setViewport] = useState(null);
  const [cameraVersion, setCameraVersion] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [shards, setShards] = useState([]);
  const [layoutTick, setLayoutTick] = useState(0);

  const layerRef = useRef(null);
  const cellCacheRef = useRef(null);
  const tileElsRef = useRef(new Map());

  useEffect(() => {
    const updateViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) setLayoutTick((t) => t + 1);
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setLayoutTick((t) => t + 1);
    });
    observer.observe(row);
    row.querySelectorAll("[data-shard-item]").forEach((el) => {
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, [rowRef, layoutKey]);

  useLayoutEffect(() => {
    if (reducedMotion || !viewport) {
      setShards((prev) => (prev.length ? [] : prev));
      return;
    }

    const row = rowRef.current;
    const camera = sharedWaveSync.camera;
    if (!row || !camera) return;

    const vw = viewport.w;
    const vh = viewport.h;
    const rowRect = row.getBoundingClientRect();
    const cacheKey = `${vw}x${vh}:${cameraVersion}:${Math.round(rowRect.left)}:${Math.round(rowRect.top)}:${Math.round(rowRect.width)}:${Math.round(rowRect.height)}`;

    if (!cellCacheRef.current || cellCacheRef.current.key !== cacheKey) {
      cellCacheRef.current = {
        key: cacheKey,
        cells: computeHeaderCells(camera, rowRect, vw, vh),
      };
    }

    const items = collectHeaderItems(row);
    if (items.length === 0) {
      setShards([]);
      return;
    }

    const cells = cellCacheRef.current.cells;
    const nextShards = [];

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const hits = [];
      for (let j = 0; j < items.length; j++) {
        if (rectsIntersect(cell.bbox, items[j].rect)) {
          hits.push(items[j]);
        }
      }
      if (hits.length === 0) continue;

      const bbox = cell.bbox;
      const clipPath = `polygon(${cell.verts
        .map(
          (v) =>
            `${(v.x - bbox.left).toFixed(2)}px ${(v.y - bbox.top).toFixed(2)}px`
        )
        .join(", ")})`;

      nextShards.push({
        id: cell.id,
        x: cell.x,
        z: cell.z,
        clipPath,
        originX: cell.center.x - bbox.left,
        originY: cell.center.y - bbox.top,
        bbox,
        items: hits.map((it) => ({
          id: it.id,
          style: {
            position: "absolute",
            left: `${(it.rect.left - bbox.left).toFixed(2)}px`,
            top: `${(it.rect.top - bbox.top).toFixed(2)}px`,
            width: `${it.rect.width.toFixed(2)}px`,
            height: `${it.rect.height.toFixed(2)}px`,
            margin: 0,
          },
        })),
      });
    }

    setShards(nextShards);
  }, [viewport, cameraVersion, layoutKey, reducedMotion, rowRef, layoutTick]);

  useEffect(() => {
    const layer = layerRef.current;
    const map = new Map();
    if (layer) {
      const nodes = layer.querySelectorAll("[data-shard-tile]");
      nodes.forEach((el) => {
        map.set(el.dataset.shardTile, {
          el,
          x: Number(el.dataset.tileX),
          z: Number(el.dataset.tileZ),
        });
      });
    }
    tileElsRef.current = map;
  }, [shards]);

  useEffect(() => {
    let rafId = 0;
    let lastCameraSig = "";

    const restore = () => {
      const row = rowRef.current;
      const layer = layerRef.current;
      if (row) row.style.opacity = "";
      if (layer) layer.style.opacity = "";
      const map = tileElsRef.current;
      map.forEach(({ el }) => {
        el.style.transform = "";
      });
    };

    const tick = () => {
      const camera = sharedWaveSync.camera;

      if (camera) {
        const sig = `${camera.position.x},${camera.position.y},${camera.position.z},${camera.quaternion.x},${camera.quaternion.y},${camera.quaternion.z},${camera.quaternion.w},${camera.fov},${camera.aspect}`;
        if (sig !== lastCameraSig) {
          lastCameraSig = sig;
          setCameraVersion((v) => v + 1);
        }
      }

      if (!reducedMotion && camera) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const isLight = sharedWaveSync.isLight;
        const map = tileElsRef.current;
        let anyActive = false;

        map.forEach(({ el, x, z }) => {
          const activation = getCombinedActivation(x, z);
          if (activation <= 0.005) {
            if (el.style.transform) el.style.transform = "";
            return;
          }

          anyActive = true;
          computeTileFragmentTransform(
            camera,
            x,
            z,
            activation,
            isLight,
            vw,
            vh,
            _transform
          );

          el.style.transform = `translate(${_transform.dx.toFixed(2)}px, ${_transform.dy.toFixed(2)}px) scale(${_transform.sx.toFixed(4)}, ${_transform.sy.toFixed(4)})`;
        });

        const row = rowRef.current;
        const layer = layerRef.current;
        if (row && layer) {
          if (anyActive) {
            if (layer.style.opacity !== "1") layer.style.opacity = "1";
            if (row.style.opacity !== "0") row.style.opacity = "0";
          } else {
            if (layer.style.opacity !== "0") layer.style.opacity = "0";
            if (row.style.opacity !== "1") row.style.opacity = "1";
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      restore();
    };
  }, [reducedMotion, rowRef]);

  if (!viewport || reducedMotion) return null;

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0"
      style={{ opacity: 0, zIndex: 10 }}
    >
      {shards.map((shard) => (
        <div
          key={shard.id}
          data-shard-tile={shard.id}
          data-tile-x={shard.x}
          data-tile-z={shard.z}
          style={{
            position: "absolute",
            left: `${shard.bbox.left}px`,
            top: `${shard.bbox.top}px`,
            width: `${shard.bbox.width}px`,
            height: `${shard.bbox.height}px`,
            clipPath: shard.clipPath,
            WebkitClipPath: shard.clipPath,
            transformOrigin: `${shard.originX}px ${shard.originY}px`,
            willChange: "transform",
          }}
        >
          {shard.items.map((item) => (
            <Fragment key={item.id}>
              {renderClone(item.id, item.style)}
            </Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}

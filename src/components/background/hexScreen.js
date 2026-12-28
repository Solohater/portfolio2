import * as THREE from "three";
import {
  SPACING_RADIUS,
  TILE_GRID,
  TILE_REST_TOP_Y,
  computeTileMotion,
} from "./waveSync";

export const HEX_ANGLES = Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3);
export const CELL_EXPAND = 1.012;

const _vec = new THREE.Vector3();
const _p0 = { x: 0, y: 0 };
const _p1 = { x: 0, y: 0 };
const _p2 = { x: 0, y: 0 };
const _p3 = { x: 0, y: 0 };
const _p4 = { x: 0, y: 0 };

export function projectPoint(camera, x, y, z, vw, vh, out) {
  _vec.set(x, y, z).project(camera);
  out.x = (_vec.x * 0.5 + 0.5) * vw;
  out.y = (1 - (_vec.y * 0.5 + 0.5)) * vh;
  return out;
}

export function computeProjectedCell(camera, tile, vw, vh, expand = CELL_EXPAND) {
  const center = { x: 0, y: 0 };
  projectPoint(camera, tile.x, TILE_REST_TOP_Y, tile.z, vw, vh, center);

  const verts = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let k = 0; k < 6; k++) {
    const angle = HEX_ANGLES[k];
    const wx = tile.x + SPACING_RADIUS * Math.cos(angle);
    const wz = tile.z + SPACING_RADIUS * Math.sin(angle);
    projectPoint(camera, wx, TILE_REST_TOP_Y, wz, vw, vh, _p0);
    const ex = center.x + (_p0.x - center.x) * expand;
    const ey = center.y + (_p0.y - center.y) * expand;
    verts.push({ x: ex, y: ey });
    if (ex < minX) minX = ex;
    if (ex > maxX) maxX = ex;
    if (ey < minY) minY = ey;
    if (ey > maxY) maxY = ey;
  }

  return {
    id: tile.id,
    x: tile.x,
    z: tile.z,
    verts,
    center,
    bbox: {
      left: minX,
      top: minY,
      right: maxX,
      bottom: maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };
}

export function computeVisibleCells(camera, vw, vh, pad = 140) {
  const cells = [];
  for (let i = 0; i < TILE_GRID.length; i++) {
    const tile = TILE_GRID[i];
    projectPoint(camera, tile.x, TILE_REST_TOP_Y, tile.z, vw, vh, _p0);
    if (
      _p0.x < -pad ||
      _p0.x > vw + pad ||
      _p0.y < -pad ||
      _p0.y > vh + pad
    ) {
      continue;
    }
    const cell = computeProjectedCell(camera, tile, vw, vh);
    if (
      cell.bbox.right < -pad ||
      cell.bbox.left > vw + pad ||
      cell.bbox.bottom < -pad ||
      cell.bbox.top > vh + pad
    ) {
      continue;
    }
    cells.push(cell);
  }
  return cells;
}

export function computeTileFragmentTransform(
  camera,
  x,
  z,
  activation,
  isLight,
  vw,
  vh,
  out = {}
) {
  const { lift, scaleXZ, baseScale } = computeTileMotion(activation, isLight);

  projectPoint(camera, x, TILE_REST_TOP_Y, z, vw, vh, _p0);
  projectPoint(camera, x, TILE_REST_TOP_Y + lift, z, vw, vh, _p1);
  const dx = _p1.x - _p0.x;
  const dy = _p1.y - _p0.y;

  projectPoint(camera, x + SPACING_RADIUS, TILE_REST_TOP_Y, z, vw, vh, _p2);
  const restDx = Math.hypot(_p2.x - _p0.x, _p2.y - _p0.y);
  projectPoint(camera, x + SPACING_RADIUS, TILE_REST_TOP_Y + lift, z, vw, vh, _p3);
  const activeDx = Math.hypot(_p3.x - _p1.x, _p3.y - _p1.y);

  projectPoint(camera, x, TILE_REST_TOP_Y, z + SPACING_RADIUS, vw, vh, _p2);
  const restDz = Math.hypot(_p2.x - _p0.x, _p2.y - _p0.y);
  projectPoint(camera, x, TILE_REST_TOP_Y + lift, z + SPACING_RADIUS, vw, vh, _p4);
  const activeDz = Math.hypot(_p4.x - _p1.x, _p4.y - _p1.y);

  const shrink = scaleXZ / baseScale;
  out.dx = dx;
  out.dy = dy;
  out.sx = restDx > 0.0001 ? (activeDx / restDx) * shrink : shrink;
  out.sy = restDz > 0.0001 ? (activeDz / restDz) * shrink : shrink;
  out.lift = lift;
  out.scaleXZ = scaleXZ;
  out.baseScale = baseScale;
  return out;
}

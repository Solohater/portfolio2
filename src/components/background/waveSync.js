import * as THREE from "three";

export const WAVE_BAND_HALF_WIDTH = 2.3;
export const SWEEP_DURATION = 5.5;
export const PATTERN_PAUSE = 4.5;
export const PATTERN_DURATION = SWEEP_DURATION + PATTERN_PAUSE;
export const PATTERN_COUNT = 8;

export const SWEEP_X = 11.0;
export const SWEEP_Z = 7.0;
export const SWEEP_DIAG = 12.5;
export const SWEEP_RADIAL = 11.5;

export const RIPPLE_SPEED = 4.5;
export const RIPPLE_DURATION = 2.4;
export const RIPPLE_BAND = 1.75;

export const TILE_RADIUS = 0.24;
export const SPACING_RADIUS = 0.256;
export const TILE_HEIGHT = 0.28;
export const TILE_REST_TOP_Y = TILE_HEIGHT / 2;
export const COLUMNS = 84;
export const ROWS = 56;
export const TOUCH_RADIUS = 1.85;
export const MAX_RIPPLES = 4;

export const TILE_GRID = (() => {
  const horizontalSpacing = SPACING_RADIUS * 1.5;
  const verticalSpacing = SPACING_RADIUS * Math.sqrt(3);
  const totalWidth = (COLUMNS - 1) * horizontalSpacing;
  const totalDepth = (ROWS - 1) * verticalSpacing;

  const list = [];
  for (let col = 0; col < COLUMNS; col++) {
    const colOffset = col % 2 === 0 ? 0 : verticalSpacing / 2;
    for (let row = 0; row < ROWS; row++) {
      const x = col * horizontalSpacing - totalWidth / 2;
      const z = row * verticalSpacing + colOffset - totalDepth / 2;
      list.push({ id: `${col}-${row}`, x, z });
    }
  }
  return list;
})();

// Shared frame-locked state written by HexagonScene's useFrame and read by DOM sync
export const sharedWaveSync = {
  patternIndex: 0,
  wavePos: -SWEEP_Z,
  activeRipples: [],
  touchX: 0,
  touchZ: 0,
  touchStrength: 0,
  isLight: false,
  camera: null,
};

export function computeTileMotion(activation, isLight) {
  const baseScale = isLight ? 1.068 : 1.0;
  const lift = activation * 0.36;
  const scaleXZ = baseScale - activation * (isLight ? 0.22 : 0.15);
  return { lift, scaleXZ, baseScale };
}

export function computeWaveState(elapsedTime) {
  const totalCycle = elapsedTime / PATTERN_DURATION;
  const patternIndex = Math.floor(totalCycle) % PATTERN_COUNT;
  const elapsedInPattern =
    (totalCycle - Math.floor(totalCycle)) * PATTERN_DURATION;
  const rawProgress = Math.min(1, elapsedInPattern / SWEEP_DURATION);
  // Smoothstep easing so waves accelerate and decelerate smoothly
  const progress = rawProgress * rawProgress * (3 - 2 * rawProgress);

  let wavePos = 0;
  switch (patternIndex) {
    case 0:
      wavePos = THREE.MathUtils.lerp(-SWEEP_Z, SWEEP_Z, progress);
      break;
    case 1:
      wavePos = THREE.MathUtils.lerp(SWEEP_Z, -SWEEP_Z, progress);
      break;
    case 2:
      wavePos = THREE.MathUtils.lerp(-SWEEP_X, SWEEP_X, progress);
      break;
    case 3:
      wavePos = THREE.MathUtils.lerp(SWEEP_X, -SWEEP_X, progress);
      break;
    case 4:
      wavePos = THREE.MathUtils.lerp(-SWEEP_DIAG, SWEEP_DIAG, progress);
      break;
    case 5:
      wavePos = THREE.MathUtils.lerp(-SWEEP_DIAG, SWEEP_DIAG, progress);
      break;
    case 6:
      wavePos = THREE.MathUtils.lerp(
        -WAVE_BAND_HALF_WIDTH,
        SWEEP_RADIAL,
        progress
      );
      break;
    case 7:
    default:
      wavePos = THREE.MathUtils.lerp(
        SWEEP_RADIAL,
        -WAVE_BAND_HALF_WIDTH,
        progress
      );
      break;
  }

  return { patternIndex, wavePos };
}

export function getWaveDistance(x, z, patternIndex, wavePos) {
  switch (patternIndex) {
    case 0:
    case 1:
      return Math.abs(z - wavePos);
    case 2:
    case 3:
      return Math.abs(x - wavePos);
    case 4:
      return Math.abs((x + z) * Math.SQRT1_2 - wavePos);
    case 5:
      return Math.abs((-x + z) * Math.SQRT1_2 - wavePos);
    case 6:
    case 7:
    default:
      return Math.abs(Math.hypot(x, z) - wavePos);
  }
}

export function getCombinedActivation(x, z, state = sharedWaveSync) {
  const { patternIndex, wavePos, activeRipples } = state;

  let activation = 0;
  const dist = getWaveDistance(x, z, patternIndex, wavePos);
  if (dist < WAVE_BAND_HALF_WIDTH) {
    const norm = dist / WAVE_BAND_HALF_WIDTH;
    activation = Math.pow(Math.cos(norm * (Math.PI / 2)), 2);
  }

  if (state.touchStrength > 0.005) {
    const td = Math.hypot(x - state.touchX, z - state.touchZ);
    if (td < TOUCH_RADIUS) {
      const tAct =
        Math.pow(1 - td / TOUCH_RADIUS, 2) * state.touchStrength;
      if (tAct > activation) activation = tAct;
    }
  }

  for (let i = 0; i < activeRipples.length; i++) {
    const rp = activeRipples[i];
    const rd = Math.abs(Math.hypot(x - rp.x, z - rp.z) - rp.radius);
    if (rd < RIPPLE_BAND) {
      const rAct =
        Math.pow(Math.cos((rd / RIPPLE_BAND) * (Math.PI / 2)), 2) * rp.alpha;
      if (rAct > activation) activation = rAct;
    }
  }

  return activation;
}

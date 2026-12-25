"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const TILE_RADIUS = 0.24;
const SPACING_RADIUS = 0.256;
const TILE_HEIGHT = 0.28;
const COLUMNS = 84;
const ROWS = 56;

const WAVE_BAND_HALF_WIDTH = 2.3;
const PATTERN_DURATION = 4.5;
const PATTERN_COUNT = 8;

const SWEEP_X = 11.0;
const SWEEP_Z = 7.0;
const SWEEP_DIAG = 12.5;
const SWEEP_RADIAL = 11.5;

const MAX_RIPPLES = 4;
const RIPPLE_SPEED = 6.5;
const RIPPLE_DURATION = 1.8;
const RIPPLE_BAND = 1.75;
const TOUCH_RADIUS = 1.85;

const THEME_PALETTES = {
  dark: {
    bg: "#020403",
    side: "#030504",
    top: "#080C0A",
    bottom: "#020403",
    topRoughness: 0.78,
    topMetalness: 0.14,
    ambientIntensity: 0.32,
    keyIntensity: 1.3,
    glowBase: [0.005, 0.009, 0.007],
    glowAccent: [0.06, 1.0, 0.58],
    vaporColor: [0.06, 1.0, 0.58],
    vaporOpacity: 0.78,
    pointLightColor: "#10b981",
    pointLightIntensity: 5.2,
  },
  light: {
    bg: "#ECEFF4",
    side: "#E5E7EB",
    top: "#FFFFFF",
    bottom: "#D1D5DB",
    topRoughness: 0.62,
    topMetalness: 0.04,
    ambientIntensity: 0.9,
    keyIntensity: 1.05,
    glowBase: [0.88, 0.89, 0.91],
    glowAccent: [1.0, 0.86, 0.02],
    vaporColor: [1.0, 0.85, 0.02],
    vaporOpacity: 0.72,
    pointLightColor: "#facc15",
    pointLightIntensity: 5.0,
  },
};

const WAVE_DISTANCE_GLSL = `
  float waveDistance(vec2 xz, int patternIndex, float wavePos) {
    if (patternIndex == 0 || patternIndex == 1) {
      return abs(xz.y - wavePos);
    } else if (patternIndex == 2 || patternIndex == 3) {
      return abs(xz.x - wavePos);
    } else if (patternIndex == 4) {
      return abs((xz.x + xz.y) * 0.70710678 - wavePos);
    } else if (patternIndex == 5) {
      return abs((-xz.x + xz.y) * 0.70710678 - wavePos);
    }
    return abs(length(xz) - wavePos);
  }

  float interactiveActivation(
    vec2 xz,
    vec2 touchPos,
    float touchStrength,
    float touchRadius,
    vec4 r0,
    vec4 r1,
    vec4 r2,
    vec4 r3,
    float rippleBand
  ) {
    float act = 0.0;
    if (touchStrength > 0.001) {
      float td = length(xz - touchPos);
      float tAct = smoothstep(touchRadius, 0.0, td) * touchStrength;
      act = max(act, tAct * tAct);
    }
    vec4 ripples[4];
    ripples[0] = r0;
    ripples[1] = r1;
    ripples[2] = r2;
    ripples[3] = r3;
    for (int i = 0; i < 4; i++) {
      if (ripples[i].w > 0.001) {
        float rd = abs(length(xz - ripples[i].xy) - ripples[i].z);
        float rAct = smoothstep(rippleBand, 0.0, rd) * ripples[i].w;
        act = max(act, rAct);
      }
    }
    return act;
  }
`;

// 3-octave FBM for crisp vapor wisps with low mobile GPU cost
const NOISE_GLSL = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.55;
    for (int i = 0; i < 3; i++) {
      v += amp * noise2D(p);
      p = p * 2.05 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return v;
  }
`;

function computeWaveState(elapsedTime) {
  const totalCycle = elapsedTime / PATTERN_DURATION;
  const patternIndex = Math.floor(totalCycle) % PATTERN_COUNT;
  const progress = totalCycle - Math.floor(totalCycle);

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

function getWaveDistance(x, z, patternIndex, wavePos) {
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

function HexagonTiles({ waveStateRef, interactionRef, palette }) {
  const meshRef = useRef(null);

  const geometry = useMemo(
    () =>
      new THREE.CylinderGeometry(
        TILE_RADIUS,
        TILE_RADIUS,
        TILE_HEIGHT,
        6,
        1,
        false
      ),
    []
  );

  const materials = useMemo(
    () => [
      new THREE.MeshStandardMaterial({
        color: palette.side,
        roughness: 0.88,
        metalness: 0.06,
      }),
      new THREE.MeshStandardMaterial({
        color: palette.top,
        roughness: palette.topRoughness,
        metalness: palette.topMetalness,
      }),
      new THREE.MeshStandardMaterial({
        color: palette.bottom,
        roughness: 1,
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    materials[0].color.set(palette.side);
    materials[1].color.set(palette.top);
    materials[1].roughness = palette.topRoughness;
    materials[1].metalness = palette.topMetalness;
    materials[2].color.set(palette.bottom);
  }, [materials, palette]);

  const tiles = useMemo(() => {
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
        list.push({ x, z });
      }
    }
    return list;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const t = clock.getElapsedTime();
    const { patternIndex, wavePos } = computeWaveState(t);
    waveStateRef.current.patternIndex = patternIndex;
    waveStateRef.current.wavePos = wavePos;

    // Decay touch trail and advance expanding ripples
    const inter = interactionRef.current;
    inter.touchStrength = Math.max(0, inter.touchStrength - 0.035);
    const activeRipples = [];
    for (let r = 0; r < inter.ripples.length; r++) {
      const rp = inter.ripples[r];
      const age = t - rp.startTime;
      if (age >= 0 && age < RIPPLE_DURATION) {
        const radius = age * RIPPLE_SPEED;
        const alpha = Math.pow(1 - age / RIPPLE_DURATION, 1.4);
        activeRipples.push({ x: rp.x, z: rp.z, radius, alpha });
      }
    }
    inter.computedRipples = activeRipples;

    const hasTouch = inter.touchStrength > 0.005;
    const tx = inter.touchX;
    const tz = inter.touchZ;
    const tStr = inter.touchStrength;

    for (let i = 0; i < tiles.length; i++) {
      const { x, z } = tiles[i];
      const dist = getWaveDistance(x, z, patternIndex, wavePos);

      let activation = 0;

      if (dist < WAVE_BAND_HALF_WIDTH) {
        const norm = dist / WAVE_BAND_HALF_WIDTH;
        activation = Math.pow(Math.cos(norm * (Math.PI / 2)), 2);
      }

      if (hasTouch) {
        const td = Math.hypot(x - tx, z - tz);
        if (td < TOUCH_RADIUS) {
          const tAct = Math.pow(1 - td / TOUCH_RADIUS, 2) * tStr;
          if (tAct > activation) activation = tAct;
        }
      }

      for (let r = 0; r < activeRipples.length; r++) {
        const rp = activeRipples[r];
        const rd = Math.abs(Math.hypot(x - rp.x, z - rp.z) - rp.radius);
        if (rd < RIPPLE_BAND) {
          const rAct =
            Math.pow(Math.cos((rd / RIPPLE_BAND) * (Math.PI / 2)), 2) *
            rp.alpha;
          if (rAct > activation) activation = rAct;
        }
      }

      const lift = activation * 0.36;
      const scaleXZ = 1 - activation * 0.15;

      dummy.position.set(x, lift, z);
      dummy.rotation.set(0, Math.PI / 6, 0);
      dummy.scale.set(scaleXZ, 1, scaleXZ);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, materials, tiles.length]}
      castShadow
      receiveShadow
    />
  );
}

function WaveUnderGlowAndVapor({
  waveStateRef,
  interactionRef,
  palette,
  isLight,
}) {
  const light1Ref = useRef(null);
  const light2Ref = useRef(null);
  const light3Ref = useRef(null);
  const touchLightRef = useRef(null);

  const glowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uPatternIndex: { value: 0 },
          uWavePos: { value: -20 },
          uBandWidth: { value: WAVE_BAND_HALF_WIDTH * 1.25 },
          uTime: { value: 0 },
          uTouchPos: { value: new THREE.Vector2(0, 0) },
          uTouchStrength: { value: 0 },
          uTouchRadius: { value: TOUCH_RADIUS },
          uRippleBand: { value: RIPPLE_BAND * 1.15 },
          uRipple0: { value: new THREE.Vector4(0, 0, 0, 0) },
          uRipple1: { value: new THREE.Vector4(0, 0, 0, 0) },
          uRipple2: { value: new THREE.Vector4(0, 0, 0, 0) },
          uRipple3: { value: new THREE.Vector4(0, 0, 0, 0) },
          uBaseColor: { value: new THREE.Color(...palette.glowBase) },
          uGlowColor: { value: new THREE.Color(...palette.glowAccent) },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform int uPatternIndex;
          uniform float uWavePos;
          uniform float uBandWidth;
          uniform float uTime;
          uniform vec2 uTouchPos;
          uniform float uTouchStrength;
          uniform float uTouchRadius;
          uniform float uRippleBand;
          uniform vec4 uRipple0;
          uniform vec4 uRipple1;
          uniform vec4 uRipple2;
          uniform vec4 uRipple3;
          uniform vec3 uBaseColor;
          uniform vec3 uGlowColor;
          varying vec3 vWorldPos;

          ${WAVE_DISTANCE_GLSL}
          ${NOISE_GLSL}

          void main() {
            float d = waveDistance(vWorldPos.xz, uPatternIndex, uWavePos);
            float waveGlow = smoothstep(uBandWidth, 0.0, d);
            float touchGlow = interactiveActivation(
              vWorldPos.xz,
              uTouchPos,
              uTouchStrength,
              uTouchRadius,
              uRipple0,
              uRipple1,
              uRipple2,
              uRipple3,
              uRippleBand
            );
            float combined = max(waveGlow, touchGlow);
            float vapor = fbm(vWorldPos.xz * 0.75 + vec2(uTime * 0.35, -uTime * 0.25));
            float intensity = clamp(pow(combined, 1.2) * (0.85 + vapor * 0.95), 0.0, 1.0);
            gl_FragColor = vec4(mix(uBaseColor, uGlowColor * 1.65, intensity), 1.0);
          }
        `,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const vaporMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
        uniforms: {
          uPatternIndex: { value: 0 },
          uWavePos: { value: -20 },
          uBandWidth: { value: WAVE_BAND_HALF_WIDTH * 1.4 },
          uTime: { value: 0 },
          uTouchPos: { value: new THREE.Vector2(0, 0) },
          uTouchStrength: { value: 0 },
          uTouchRadius: { value: TOUCH_RADIUS * 1.15 },
          uRippleBand: { value: RIPPLE_BAND * 1.25 },
          uRipple0: { value: new THREE.Vector4(0, 0, 0, 0) },
          uRipple1: { value: new THREE.Vector4(0, 0, 0, 0) },
          uRipple2: { value: new THREE.Vector4(0, 0, 0, 0) },
          uRipple3: { value: new THREE.Vector4(0, 0, 0, 0) },
          uVaporColor: { value: new THREE.Color(...palette.vaporColor) },
          uVaporOpacity: { value: palette.vaporOpacity },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform int uPatternIndex;
          uniform float uWavePos;
          uniform float uBandWidth;
          uniform float uTime;
          uniform vec2 uTouchPos;
          uniform float uTouchStrength;
          uniform float uTouchRadius;
          uniform float uRippleBand;
          uniform vec4 uRipple0;
          uniform vec4 uRipple1;
          uniform vec4 uRipple2;
          uniform vec4 uRipple3;
          uniform vec3 uVaporColor;
          uniform float uVaporOpacity;
          varying vec3 vWorldPos;

          ${WAVE_DISTANCE_GLSL}
          ${NOISE_GLSL}

          void main() {
            float d = waveDistance(vWorldPos.xz, uPatternIndex, uWavePos);
            float waveBand = smoothstep(uBandWidth, 0.0, d);
            float touchBand = interactiveActivation(
              vWorldPos.xz,
              uTouchPos,
              uTouchStrength,
              uTouchRadius,
              uRipple0,
              uRipple1,
              uRipple2,
              uRipple3,
              uRippleBand
            );
            float band = max(waveBand, touchBand);
            if (band <= 0.001) discard;

            float wisp1 = fbm(vWorldPos.xz * 0.85 + vec2(uTime * 0.42, uTime * 0.24));
            float wisp2 = fbm(vWorldPos.xz * 1.45 - vec2(uTime * 0.32, uTime * 0.48));
            float mist = smoothstep(0.16, 0.78, (wisp1 * 0.6 + wisp2 * 0.4));
            float alpha = clamp(pow(band, 1.45) * mist * uVaporOpacity, 0.0, 0.92);
            gl_FragColor = vec4(uVaporColor * 1.25, alpha);
          }
        `,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    glowMaterial.uniforms.uBaseColor.value.setRGB(...palette.glowBase);
    glowMaterial.uniforms.uGlowColor.value.setRGB(...palette.glowAccent);
    vaporMaterial.uniforms.uVaporColor.value.setRGB(...palette.vaporColor);
    vaporMaterial.uniforms.uVaporOpacity.value = palette.vaporOpacity;
    vaporMaterial.blending = isLight
      ? THREE.NormalBlending
      : THREE.AdditiveBlending;
    vaporMaterial.needsUpdate = true;
  }, [glowMaterial, vaporMaterial, palette, isLight]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { patternIndex, wavePos } = waveStateRef.current;
    const inter = interactionRef.current;
    const ripples = inter.computedRipples || [];

    const syncUniforms = (mat) => {
      mat.uniforms.uPatternIndex.value = patternIndex;
      mat.uniforms.uWavePos.value = wavePos;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uTouchPos.value.set(inter.touchX, inter.touchZ);
      mat.uniforms.uTouchStrength.value = inter.touchStrength;

      for (let i = 0; i < MAX_RIPPLES; i++) {
        const key = `uRipple${i}`;
        const rp = ripples[i];
        if (rp) {
          mat.uniforms[key].value.set(rp.x, rp.z, rp.radius, rp.alpha);
        } else {
          mat.uniforms[key].value.set(0, 0, 0, 0);
        }
      }
    };

    syncUniforms(glowMaterial);
    syncUniforms(vaporMaterial);

    if (touchLightRef.current) {
      touchLightRef.current.position.set(inter.touchX, 0.3, inter.touchZ);
      const rippleBoost = ripples.length > 0 ? ripples[0].alpha * 2.5 : 0;
      touchLightRef.current.intensity =
        (inter.touchStrength * 3.5 + rippleBoost) *
        (palette.pointLightIntensity / 4.5);
    }

    if (light1Ref.current && light2Ref.current && light3Ref.current) {
      if (patternIndex === 0 || patternIndex === 1) {
        light1Ref.current.position.set(-5.5, 0.22, wavePos);
        light2Ref.current.position.set(0, 0.22, wavePos);
        light3Ref.current.position.set(5.5, 0.22, wavePos);
      } else if (patternIndex === 2 || patternIndex === 3) {
        light1Ref.current.position.set(wavePos, 0.22, -3.5);
        light2Ref.current.position.set(wavePos, 0.22, 0);
        light3Ref.current.position.set(wavePos, 0.22, 3.5);
      } else if (patternIndex === 4) {
        const c = wavePos * Math.SQRT1_2;
        light1Ref.current.position.set(c - 3.5, 0.22, c + 3.5);
        light2Ref.current.position.set(c, 0.22, c);
        light3Ref.current.position.set(c + 3.5, 0.22, c - 3.5);
      } else if (patternIndex === 5) {
        const c = wavePos * Math.SQRT1_2;
        light1Ref.current.position.set(-c - 3.5, 0.22, c - 3.5);
        light2Ref.current.position.set(-c, 0.22, c);
        light3Ref.current.position.set(-c + 3.5, 0.22, c + 3.5);
      } else {
        const r = Math.max(0.1, wavePos);
        light1Ref.current.position.set(-r * 0.7, 0.22, 0);
        light2Ref.current.position.set(0, 0.22, 0);
        light3Ref.current.position.set(r * 0.7, 0.22, 0);
      }
    }
  });

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]}>
        <planeGeometry args={[120, 120]} />
        <primitive object={glowMaterial} attach="material" />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.25, 0]}>
        <planeGeometry args={[120, 120]} />
        <primitive object={vaporMaterial} attach="material" />
      </mesh>

      <pointLight
        ref={light1Ref}
        position={[-5.5, 0.22, -20]}
        color={palette.pointLightColor}
        intensity={palette.pointLightIntensity * 0.9}
        distance={6.5}
        decay={2}
      />
      <pointLight
        ref={light2Ref}
        position={[0, 0.22, -20]}
        color={palette.pointLightColor}
        intensity={palette.pointLightIntensity * 1.15}
        distance={6.5}
        decay={2}
      />
      <pointLight
        ref={light3Ref}
        position={[5.5, 0.22, -20]}
        color={palette.pointLightColor}
        intensity={palette.pointLightIntensity * 0.9}
        distance={6.5}
        decay={2}
      />
      <pointLight
        ref={touchLightRef}
        position={[0, 0.3, 0]}
        color={palette.pointLightColor}
        intensity={0}
        distance={6}
        decay={2}
      />
    </>
  );
}

export default function HexagonScene({ theme = "dark", isMobile = false }) {
  const waveStateRef = useRef({ patternIndex: 0, wavePos: -20 });
  const interactionRef = useRef({
    touchX: 0,
    touchZ: 0,
    touchStrength: 0,
    ripples: [],
    computedRipples: [],
    lastMoveAt: 0,
  });

  const { camera, clock } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const groundPlane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    []
  );
  const hitPoint = useMemo(() => new THREE.Vector3(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);

  useEffect(() => {
    const projectToGround = (clientX, clientY) => {
      ndc.set(
        (clientX / window.innerWidth) * 2 - 1,
        -(clientY / window.innerHeight) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(groundPlane, hitPoint);
      return hit ? { x: hit.x, z: hit.z } : null;
    };

    const spawnRipple = (x, z) => {
      const list = interactionRef.current.ripples;
      list.unshift({ x, z, startTime: clock.getElapsedTime() });
      if (list.length > MAX_RIPPLES) list.length = MAX_RIPPLES;
    };

    const handlePointerDown = (e) => {
      const pt = projectToGround(e.clientX, e.clientY);
      if (!pt) return;
      interactionRef.current.touchX = pt.x;
      interactionRef.current.touchZ = pt.z;
      interactionRef.current.touchStrength = 1.0;
      spawnRipple(pt.x, pt.z);
    };

    const handlePointerMove = (e) => {
      const now = performance.now();
      if (now - interactionRef.current.lastMoveAt < 32) return;
      interactionRef.current.lastMoveAt = now;

      const pt = projectToGround(e.clientX, e.clientY);
      if (!pt) return;
      interactionRef.current.touchX = pt.x;
      interactionRef.current.touchZ = pt.z;
      interactionRef.current.touchStrength = Math.max(
        interactionRef.current.touchStrength,
        0.75
      );
    };

    const handleTouchStart = (e) => {
      if (e.touches && e.touches.length > 0) {
        const touch = e.touches[0];
        const pt = projectToGround(touch.clientX, touch.clientY);
        if (!pt) return;
        interactionRef.current.touchX = pt.x;
        interactionRef.current.touchZ = pt.z;
        interactionRef.current.touchStrength = 1.0;
        spawnRipple(pt.x, pt.z);
      }
    };

    const handleTouchMove = (e) => {
      const now = performance.now();
      if (now - interactionRef.current.lastMoveAt < 32) return;
      interactionRef.current.lastMoveAt = now;

      if (e.touches && e.touches.length > 0) {
        const touch = e.touches[0];
        const pt = projectToGround(touch.clientX, touch.clientY);
        if (!pt) return;
        interactionRef.current.touchX = pt.x;
        interactionRef.current.touchZ = pt.z;
        interactionRef.current.touchStrength = 0.9;
      }
    };

    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
    };
  }, [camera, clock, groundPlane, hitPoint, ndc, raycaster]);

  const isLight = theme === "light";
  const palette = isLight ? THEME_PALETTES.light : THEME_PALETTES.dark;
  const shadowSize = isMobile ? 1024 : 2048;

  return (
    <>
      <color attach="background" args={[palette.bg]} />

      <ambientLight intensity={palette.ambientIntensity} />

      <directionalLight
        position={[-5, 12, -4]}
        intensity={palette.keyIntensity}
        castShadow
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={1}
        shadow-camera-far={35}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
      />

      <WaveUnderGlowAndVapor
        waveStateRef={waveStateRef}
        interactionRef={interactionRef}
        palette={palette}
        isLight={isLight}
      />
      <HexagonTiles
        waveStateRef={waveStateRef}
        interactionRef={interactionRef}
        palette={palette}
      />
    </>
  );
}

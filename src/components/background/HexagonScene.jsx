"use client";

import { useFrame } from "@react-three/fiber";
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
    vaporColor: [0.08, 1.0, 0.62],
    vaporOpacity: 0.42,
    pointLightColor: "#10b981",
    pointLightIntensity: 4.8,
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
    glowAccent: [1.0, 0.84, 0.04],
    vaporColor: [1.0, 0.82, 0.06],
    vaporOpacity: 0.48,
    pointLightColor: "#facc15",
    pointLightIntensity: 4.6,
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
`;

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
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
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
      wavePos = THREE.MathUtils.lerp(-WAVE_BAND_HALF_WIDTH, SWEEP_RADIAL, progress);
      break;
    case 7:
    default:
      wavePos = THREE.MathUtils.lerp(SWEEP_RADIAL, -WAVE_BAND_HALF_WIDTH, progress);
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

function HexagonTiles({ waveStateRef, palette }) {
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

    const { patternIndex, wavePos } = computeWaveState(clock.getElapsedTime());
    waveStateRef.current.patternIndex = patternIndex;
    waveStateRef.current.wavePos = wavePos;

    for (let i = 0; i < tiles.length; i++) {
      const { x, z } = tiles[i];
      const dist = getWaveDistance(x, z, patternIndex, wavePos);

      let lift = 0;
      let scaleXZ = 1;

      if (dist < WAVE_BAND_HALF_WIDTH) {
        const norm = dist / WAVE_BAND_HALF_WIDTH;
        const activation = Math.pow(Math.cos(norm * (Math.PI / 2)), 2);
        lift = activation * 0.34;
        // Open seams wider so strong colored light and vapor pour through
        scaleXZ = 1 - activation * 0.14;
      }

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

function WaveUnderGlowAndVapor({ waveStateRef, palette, isLight }) {
  const light1Ref = useRef(null);
  const light2Ref = useRef(null);
  const light3Ref = useRef(null);

  const glowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uPatternIndex: { value: 0 },
          uWavePos: { value: -20 },
          uBandWidth: { value: WAVE_BAND_HALF_WIDTH * 1.25 },
          uTime: { value: 0 },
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
          uniform vec3 uBaseColor;
          uniform vec3 uGlowColor;
          varying vec3 vWorldPos;

          ${WAVE_DISTANCE_GLSL}
          ${NOISE_GLSL}

          void main() {
            float d = waveDistance(vWorldPos.xz, uPatternIndex, uWavePos);
            float glow = smoothstep(uBandWidth, 0.0, d);
            float vapor = fbm(vWorldPos.xz * 0.75 + vec2(uTime * 0.35, -uTime * 0.25));
            float intensity = clamp(pow(glow, 1.35) * (0.75 + vapor * 0.85), 0.0, 1.0);
            gl_FragColor = vec4(mix(uBaseColor, uGlowColor * 1.35, intensity), 1.0);
          }
        `,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Translucent drifting vapor layer rising above the opened seams
  const vaporMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
        uniforms: {
          uPatternIndex: { value: 0 },
          uWavePos: { value: -20 },
          uBandWidth: { value: WAVE_BAND_HALF_WIDTH * 1.3 },
          uTime: { value: 0 },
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
          uniform vec3 uVaporColor;
          uniform float uVaporOpacity;
          varying vec3 vWorldPos;

          ${WAVE_DISTANCE_GLSL}
          ${NOISE_GLSL}

          void main() {
            float d = waveDistance(vWorldPos.xz, uPatternIndex, uWavePos);
            float band = smoothstep(uBandWidth, 0.0, d);
            if (band <= 0.001) discard;

            float wisp1 = fbm(vWorldPos.xz * 0.85 + vec2(uTime * 0.4, uTime * 0.22));
            float wisp2 = fbm(vWorldPos.xz * 1.5 - vec2(uTime * 0.3, uTime * 0.45));
            float mist = smoothstep(0.28, 0.88, (wisp1 * 0.6 + wisp2 * 0.4));
            float alpha = band * band * mist * uVaporOpacity;
            gl_FragColor = vec4(uVaporColor, alpha);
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
    vaporMaterial.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    vaporMaterial.needsUpdate = true;
  }, [glowMaterial, vaporMaterial, palette, isLight]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { patternIndex, wavePos } = waveStateRef.current;

    glowMaterial.uniforms.uPatternIndex.value = patternIndex;
    glowMaterial.uniforms.uWavePos.value = wavePos;
    glowMaterial.uniforms.uTime.value = t;

    vaporMaterial.uniforms.uPatternIndex.value = patternIndex;
    vaporMaterial.uniforms.uWavePos.value = wavePos;
    vaporMaterial.uniforms.uTime.value = t;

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
      {/* Emissive foundation under the tiles */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]}>
        <planeGeometry args={[120, 120]} />
        <primitive object={glowMaterial} attach="material" />
      </mesh>

      {/* Atmospheric vapor veil drifting across opened hexagonal seams */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.24, 0]}>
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
    </>
  );
}

export default function HexagonScene({ theme = "dark" }) {
  const waveStateRef = useRef({ patternIndex: 0, wavePos: -20 });
  const isLight = theme === "light";
  const palette = isLight ? THEME_PALETTES.light : THEME_PALETTES.dark;

  return (
    <>
      <color attach="background" args={[palette.bg]} />

      <ambientLight intensity={palette.ambientIntensity} />

      <directionalLight
        position={[-5, 12, -4]}
        intensity={palette.keyIntensity}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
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
        palette={palette}
        isLight={isLight}
      />
      <HexagonTiles waveStateRef={waveStateRef} palette={palette} />
    </>
  );
}

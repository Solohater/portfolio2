"use client";

import { Canvas } from "@react-three/fiber";
import { useTheme } from "@/context/ThemeContext";
import HexagonScene from "./HexagonScene";

export default function PortfolioBackground() {
  const { theme } = useTheme();

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    >
      <Canvas
        camera={{
          position: [0, 11.5, 0.01],
          fov: 42,
          near: 0.1,
          far: 100,
        }}
        shadows
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
        }}
      >
        <HexagonScene theme={theme} />
      </Canvas>
    </div>
  );
}

"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { useTheme } from "@/context/ThemeContext";
import HexagonScene from "./HexagonScene";

export default function PortfolioBackground() {
  const { theme } = useTheme();
  const [viewportMode, setViewportMode] = useState({
    isPhone: false,
    isCompactGpu: false,
  });

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      setViewportMode({
        isPhone: w < 768,
        isCompactGpu: w < 1024 || coarse,
      });
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const { isPhone, isCompactGpu } = viewportMode;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    >
      <Canvas
        camera={{
          position: [0, isPhone ? 10.2 : 11.5, 0.01],
          fov: isPhone ? 46 : 42,
          near: 0.1,
          far: 100,
        }}
        shadows
        dpr={isCompactGpu ? [1, 1.25] : [1, 1.5]}
        gl={{
          antialias: !isCompactGpu,
          alpha: false,
          powerPreference: "high-performance",
        }}
      >
        <HexagonScene theme={theme} isMobile={isCompactGpu} />
      </Canvas>
    </div>
  );
}

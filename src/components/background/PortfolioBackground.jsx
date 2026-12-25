"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { useTheme } from "@/context/ThemeContext";
import HexagonScene from "./HexagonScene";

export default function PortfolioBackground() {
  const { theme } = useTheme();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    >
      <Canvas
        camera={{
          position: [0, isMobile ? 10.2 : 11.5, 0.01],
          fov: isMobile ? 46 : 42,
          near: 0.1,
          far: 100,
        }}
        shadows
        dpr={isMobile ? [1, 1.25] : [1, 1.5]}
        gl={{
          antialias: !isMobile,
          alpha: false,
          powerPreference: "high-performance",
        }}
      >
        <HexagonScene theme={theme} isMobile={isMobile} />
      </Canvas>
    </div>
  );
}

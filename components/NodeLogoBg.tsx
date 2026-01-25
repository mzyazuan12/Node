"use client";

import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useEffect, useState } from "react";

export function NodeLogoBg() {
  const [mounted, setMounted] = useState(false);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { damping: 30, stiffness: 100 };
  const springX = useSpring(mouseX, springConfig);
  const springY = useSpring(mouseY, springConfig);

  useEffect(() => {
    setMounted(true);
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [mouseX, mouseY]);

  if (!mounted) return null;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
      {[...Array(8)].map((_, i) => (
        <LogoElement key={i} index={i} springX={springX} springY={springY} />
      ))}
    </div>
  );
}

function LogoElement({ index, springX, springY }: { index: number; springX: any; springY: any }) {
  const factor = 0.02 + (index * 0.015);
  const x = useTransform(springX, (val) => (val - 800) * factor);
  const y = useTransform(springY, (val) => (val - 400) * factor);
  const rotate = useTransform(springX, (val) => (val / 50) * (index % 2 === 0 ? 1 : -1));

  const positions = [
    { top: "10%", left: "5%", size: 160, opacity: 0.04, delay: 0 },
    { top: "60%", left: "10%", size: 280, opacity: 0.02, delay: 0.1 },
    { top: "20%", left: "80%", size: 320, opacity: 0.03, delay: 0.2 },
    { top: "80%", left: "85%", size: 200, opacity: 0.05, delay: 0.3 },
    { top: "5%", left: "40%", size: 120, opacity: 0.02, delay: 0.4 },
    { top: "70%", left: "45%", size: 240, opacity: 0.03, delay: 0.5 },
    { top: "40%", left: "90%", size: 180, opacity: 0.02, delay: 0.6 },
    { top: "30%", left: "-5%", size: 220, opacity: 0.03, delay: 0.7 },
  ];

  const pos = positions[index] || positions[0];

  return (
    <motion.div
      style={{
        position: "absolute",
        top: pos.top,
        left: pos.left,
        width: pos.size,
        height: pos.size,
        x,
        y,
        rotate,
      }}
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: pos.opacity, scale: 1 }}
      transition={{ duration: 1.5, delay: pos.delay, ease: "easeOut" }}
      whileHover={{ scale: 1.1, opacity: pos.opacity * 2 }}
    >
      <svg
        viewBox="4 4 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id={`logo-gradient-bg-${index}`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="32" height="32" rx="8" fill={`url(#logo-gradient-bg-${index})`} />
        <path d="M22.6667 12L14.3333 22H20.3333L19.6667 28.6667L28 18.6667H22L22.6667 12Z" fill="white" />
      </svg>
    </motion.div>
  );
}

"use client";

import React, { useEffect, useRef } from "react";

export function HeroParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let mouse = { x: -1000, y: -1000 };

    const parent = canvas.parentElement;
    if (!parent) return;

    const updateSize = () => {
      const rect = parent.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };

    const handleResize = () => {
      updateSize();
      init();
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove);
    updateSize();

    interface Dash {
      x: number;
      y: number;
      baseX: number;
      baseY: number;
      length: number;
      angle: number;
      glowIntensity: number;
      speed: number;
      offset: number;
    }

    const dashes: Dash[] = [];
    const spacing = 45;

    const init = () => {
      dashes.length = 0;
      const width = canvas.width;
      const height = canvas.height;

      for (let x = 0; x < width; x += spacing) {
        for (let y = 0; y < height; y += spacing) {
          const px = x + (Math.random() - 0.5) * 20;
          const py = y + (Math.random() - 0.5) * 20;
          
          dashes.push({
            x: px,
            y: py,
            baseX: px,
            baseY: py,
            length: 8 + Math.random() * 12,
            angle: Math.random() * Math.PI * 2,
            glowIntensity: 0,
            speed: 0.0005 + Math.random() * 0.001,
            offset: Math.random() * Math.PI * 2,
          });
        }
      }
    };

    init();

    const animate = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const time = Date.now() * 0.001;

      dashes.forEach((dash) => {
        dash.x = dash.baseX + Math.sin(time * dash.speed * 1000 + dash.offset) * 3;
        dash.y = dash.baseY + Math.cos(time * dash.speed * 1000 + dash.offset) * 3;
        dash.angle += 0.002;

        const dist = Math.sqrt((mouse.x - dash.x) ** 2 + (mouse.y - dash.y) ** 2);
        const maxDist = 120;

        if (dist < maxDist) {
          dash.glowIntensity = (1 - dist / maxDist) * 1;
        } else {
          dash.glowIntensity *= 0.92;
        }

        const endX = dash.x + Math.cos(dash.angle) * dash.length;
        const endY = dash.y + Math.sin(dash.angle) * dash.length;

        ctx.beginPath();
        ctx.moveTo(dash.x, dash.y);
        ctx.lineTo(endX, endY);

        if (dash.glowIntensity > 0.01) {
          ctx.strokeStyle = `rgba(249, 115, 22, ${0.15 + dash.glowIntensity * 0.85})`;
          ctx.lineWidth = 1.5 + dash.glowIntensity * 2;
          ctx.shadowBlur = dash.glowIntensity * 20;
          ctx.shadowColor = "rgba(249, 115, 22, 0.8)";
        } else {
          ctx.strokeStyle = "rgba(249, 115, 22, 0.08)";
          ctx.lineWidth = 1;
          ctx.shadowBlur = 0;
        }

        ctx.lineCap = "round";
        ctx.stroke();
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-0"
    />
  );
}

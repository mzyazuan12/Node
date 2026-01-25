"use client";

import React, { useEffect, useRef } from "react";

export function InteractiveNodeBg() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let mouse = { x: -1000, y: -1000 };

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove);
    handleResize();

    // Particle class for the "parts of the node"
    class Particle {
      x: number;
      y: number;
      baseX: number;
      baseY: number;
      size: number;
      color: string;
      glowIntensity: number;

      constructor(x: number, y: number, isLogoArea: boolean) {
        this.x = x;
        this.y = y;
        this.baseX = x;
        this.baseY = y;
        this.size = isLogoArea ? 1.5 : 0.8;
        this.color = isLogoArea ? "rgba(249, 115, 22, 0.4)" : "rgba(249, 115, 22, 0.1)";
        this.glowIntensity = 0;
      }

      draw() {
        if (!ctx) return;
        
        const dist = Math.sqrt((mouse.x - this.x) ** 2 + (mouse.y - this.y) ** 2);
        const maxDist = 150;
        
        if (dist < maxDist) {
          this.glowIntensity = (1 - dist / maxDist) * 0.8;
        } else {
          this.glowIntensity *= 0.95; // Fade out
        }

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size + (this.glowIntensity * 2), 0, Math.PI * 2);
        
        if (this.glowIntensity > 0.01) {
            ctx.fillStyle = `rgba(249, 115, 22, ${0.1 + this.glowIntensity})`;
            ctx.shadowBlur = this.glowIntensity * 15;
            ctx.shadowColor = "rgba(249, 115, 22, 0.5)";
        } else {
            ctx.fillStyle = this.color;
            ctx.shadowBlur = 0;
        }
        
        ctx.fill();
      }

      update() {
          // Subtle floating movement
          const time = Date.now() * 0.001;
          this.x = this.baseX + Math.sin(time + this.baseX) * 2;
          this.y = this.baseY + Math.cos(time + this.baseY) * 2;
      }
    }

    const particles: Particle[] = [];
    const spacing = 30;
    
    const init = () => {
        particles.length = 0;
        const centerX = width * 0.75;
        const centerY = height * 0.5;
        const size = Math.min(width, height) * 0.55;
        
        for (let x = 0; x < width; x += spacing) {
            for (let y = 0; y < height; y += spacing) {
                // Check if inside the rounded square (Logo Shape)
                const dx = Math.abs(x - centerX);
                const dy = Math.abs(y - centerY);
                const borderRadius = size * 0.2;
                
                let isInsideSquare = false;
                if (dx <= size / 2 && dy <= size / 2) {
                    // Check corners for roundness
                    if (dx > size / 2 - borderRadius && dy > size / 2 - borderRadius) {
                        const cornerDx = dx - (size / 2 - borderRadius);
                        const cornerDy = dy - (size / 2 - borderRadius);
                        if (Math.sqrt(cornerDx * cornerDx + cornerDy * cornerDy) <= borderRadius) {
                            isInsideSquare = true;
                        }
                    } else {
                        isInsideSquare = true;
                    }
                }
                
                const isLogoArea = isInsideSquare;
                
                const px = x + (Math.random() - 0.5) * 5;
                const py = y + (Math.random() - 0.5) * 5;
                
                if (isLogoArea || Math.random() > 0.8) { 
                    particles.push(new Particle(px, py, isLogoArea));
                }
            }
        }
    };

    init();

    const animate = () => {
      ctx.clearRect(0, 0, width, height);
      
      // Draw connections between nearby particles in logo area
      ctx.lineWidth = 0.5;
      for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
              const dx = particles[i].x - particles[j].x;
              const dy = particles[i].y - particles[j].y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              
              if (dist < spacing * 1.5) {
                  const opacity = (1 - dist / (spacing * 1.5)) * 0.05;
                  ctx.strokeStyle = `rgba(249, 115, 22, ${opacity})`;
                  ctx.beginPath();
                  ctx.moveTo(particles[i].x, particles[i].y);
                  ctx.lineTo(particles[j].x, particles[j].y);
                  ctx.stroke();
              }
          }
      }

      particles.forEach((p) => {
        p.update();
        p.draw();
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
      className="fixed inset-0 pointer-events-none z-0 bg-black"
      style={{ opacity: 0.6 }}
    />
  );
}

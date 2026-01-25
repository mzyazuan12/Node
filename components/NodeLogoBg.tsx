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
      {[...Array(6)].map((_, i) => (
        <LogoElement key={i} index={i} springX={springX} springY={springY} />
      ))}
    </div>
  );
}

function LogoElement({ index, springX, springY }: { index: number; springX: any; springY: any }) {
  const factor = 0.03 + (index * 0.02);
  const x = useTransform(springX, (val) => (val - 800) * factor);
  const y = useTransform(springY, (val) => (val - 400) * factor);
  const rotate = useTransform(springX, (val) => (val / 100) * (index % 2 === 0 ? 1 : -1));

  const positions = [
    { top: "15%", left: "10%", size: 300, opacity: 0.12, delay: 0 },
    { top: "65%", left: "5%", size: 450, opacity: 0.08, delay: 0.1 },
    { top: "25%", left: "75%", size: 500, opacity: 0.1, delay: 0.2 },
    { top: "75%", left: "80%", size: 350, opacity: 0.15, delay: 0.3 },
    { top: "10%", left: "45%", size: 250, opacity: 0.07, delay: 0.4 },
    { top: "60%", left: "50%", size: 400, opacity: 0.09, delay: 0.5 },
  ];

  const pos = positions[index] || positions[0];

  // Node logo icon path extracted from file.svg
  const logoPath = "M 262 253 L 251 248 L 236 248 L 227 252 L 217 262 L 213 273 L 214 287 L 219 296 L 229 305 L 228 312 L 226 315 L 222 330 L 218 333 L 208 333 L 198 335 L 181 344 L 172 353 L 169 354 L 151 348 L 143 344 L 140 340 L 139 333 L 137 329 L 131 323 L 122 319 L 111 320 L 105 323 L 99 329 L 96 335 L 96 348 L 99 354 L 107 361 L 112 363 L 124 363 L 137 355 L 158 363 L 165 368 L 165 389 L 167 397 L 171 405 L 171 408 L 145 433 L 140 434 L 134 431 L 123 430 L 122 431 L 117 431 L 109 435 L 103 440 L 97 450 L 96 466 L 101 477 L 108 484 L 121 489 L 129 489 L 136 487 L 145 482 L 151 475 L 155 466 L 155 452 L 153 448 L 153 443 L 176 421 L 180 419 L 183 419 L 197 426 L 207 428 L 218 428 L 227 426 L 237 421 L 240 422 L 247 429 L 262 449 L 262 452 L 260 454 L 256 464 L 256 475 L 260 485 L 269 494 L 278 498 L 292 498 L 300 495 L 310 485 L 314 475 L 314 465 L 312 458 L 309 453 L 303 447 L 293 442 L 288 442 L 287 441 L 277 442 L 276 443 L 272 442 L 249 414 L 249 411 L 255 403 L 259 393 L 260 373 L 254 357 L 244 345 L 233 337 L 234 329 L 239 315 L 239 312 L 244 308 L 255 306 L 262 302 L 268 296 L 272 289 L 274 282 L 273 268 L 268 259 Z M 283 452 L 289 452 L 294 454 L 301 461 L 303 466 L 303 474 L 301 479 L 295 485 L 287 488 L 280 487 L 276 485 L 269 478 L 267 472 L 267 468 L 270 460 L 277 454 Z M 118 443 L 121 442 L 130 442 L 141 451 L 144 457 L 144 462 L 142 468 L 138 473 L 130 477 L 119 476 L 112 471 L 108 464 L 108 454 L 110 450 Z M 201 349 L 216 347 L 226 350 L 237 357 L 241 361 L 246 370 L 248 379 L 246 392 L 242 400 L 234 408 L 225 413 L 206 414 L 202 412 L 199 412 L 188 404 L 181 394 L 178 382 L 181 367 L 184 362 L 192 354 Z M 116 330 L 120 330 L 124 332 L 128 336 L 129 339 L 128 346 L 121 352 L 115 352 L 111 350 L 107 345 L 107 339 L 109 335 Z M 239 259 L 246 259 L 254 262 L 258 266 L 262 274 L 262 281 L 259 288 L 254 293 L 247 296 L 241 296 L 235 294 L 229 289 L 225 281 L 225 274 L 227 268 L 233 262 Z";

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
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: pos.opacity, scale: 1 }}
      transition={{ duration: 1.5, delay: pos.delay, ease: "easeOut" }}
    >
      <svg
        viewBox="90 240 230 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_15px_rgba(249,115,22,0.3)]"
      >
        <defs>
          <linearGradient id={`logo-gradient-${index}`} x1="90" y1="240" x2="320" y2="500" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f97316" stopOpacity={0.8} />
            <stop offset="100%" stopColor="#ea580c" stopOpacity={0.4} />
          </linearGradient>
          <filter id={`glow-${index}`}>
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        <path 
          d={logoPath} 
          fill={`url(#logo-gradient-${index})`}
          filter={`url(#glow-${index})`}
        />
      </svg>
    </motion.div>
  );
}

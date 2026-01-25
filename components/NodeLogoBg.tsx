"use client";

import React, { useRef, useMemo, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, PerspectiveCamera, MeshDistortMaterial, Trail, Float as FloatDrei } from "@react-three/drei";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";

const logoPath = "M 262 253 L 251 248 L 236 248 L 227 252 L 217 262 L 213 273 L 214 287 L 219 296 L 229 305 L 228 312 L 226 315 L 222 330 L 218 333 L 208 333 L 198 335 L 181 344 L 172 353 L 169 354 L 151 348 L 143 344 L 140 340 L 139 333 L 137 329 L 131 323 L 122 319 L 111 320 L 105 323 L 99 329 L 96 335 L 96 348 L 99 354 L 107 361 L 112 363 L 124 363 L 137 355 L 158 363 L 165 368 L 165 389 L 167 397 L 171 405 L 171 408 L 145 433 L 140 434 L 134 431 L 123 430 L 122 431 L 117 431 L 109 435 L 103 440 L 97 450 L 96 466 L 101 477 L 108 484 L 121 489 L 129 489 L 136 487 L 145 482 L 151 475 L 155 466 L 155 452 L 153 448 L 153 443 L 176 421 L 180 419 L 183 419 L 197 426 L 207 428 L 218 428 L 227 426 L 237 421 L 240 422 L 247 429 L 262 449 L 262 452 L 260 454 L 256 464 L 256 475 L 260 485 L 269 494 L 278 498 L 292 498 L 300 495 L 310 485 L 314 475 L 314 465 L 312 458 L 309 453 L 303 447 L 293 442 L 288 442 L 287 441 L 277 442 L 276 443 L 272 442 L 249 414 L 249 411 L 255 403 L 259 393 L 260 373 L 254 357 L 244 345 L 233 337 L 234 329 L 239 315 L 239 312 L 244 308 L 255 306 L 262 302 L 268 296 L 272 289 L 274 282 L 273 268 L 268 259 Z M 283 452 L 289 452 L 294 454 L 301 461 L 303 466 L 303 474 L 301 479 L 295 485 L 287 488 L 280 487 L 276 485 L 269 478 L 267 472 L 267 468 L 270 460 L 277 454 Z M 118 443 L 121 442 L 130 442 L 141 451 L 144 457 L 144 462 L 142 468 L 138 473 L 130 477 L 119 476 L 112 471 L 108 464 L 108 454 L 110 450 Z M 201 349 L 216 347 L 226 350 L 237 357 L 241 361 L 246 370 L 248 379 L 246 392 L 242 400 L 234 408 L 225 413 L 206 414 L 202 412 L 199 412 L 188 404 L 181 394 L 178 382 L 181 367 L 184 362 L 192 354 Z M 116 330 L 120 330 L 124 332 L 128 336 L 129 339 L 128 346 L 121 352 L 115 352 L 111 350 L 107 345 L 107 339 L 109 335 Z M 239 259 L 246 259 L 254 262 L 258 266 L 262 274 L 262 281 L 259 288 L 254 293 L 247 296 L 241 296 L 235 294 L 229 289 L 225 281 L 225 274 L 227 268 L 233 262 Z";

function LogoModel({ isHovered }: { isHovered: boolean }) {
  const meshRef = useRef<THREE.Group>(null);
  const velocity = useRef({ x: 0.002, y: 0.0015 });
  const position = useRef({ x: (Math.random() - 0.5) * 4, y: (Math.random() - 0.5) * 2 });
  
  const shapes = useMemo(() => {
    const loader = new SVGLoader();
    const path = loader.parse(`<svg><path d="${logoPath}" /></svg>`);
    return SVGLoader.createShapes(path.paths[0]);
  }, []);

  const extrudeSettings = useMemo(() => ({
    steps: 2,
    depth: 20,
    bevelEnabled: true,
    bevelThickness: 5,
    bevelSize: 5,
    bevelOffset: 0,
    bevelSegments: 5
  }), []);

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    // Floating movement
    position.current.x += velocity.current.x;
    position.current.y += velocity.current.y;

    if (Math.abs(position.current.x) > 6) velocity.current.x *= -1;
    if (Math.abs(position.current.y) > 3) velocity.current.y *= -1;

    meshRef.current.position.x = position.current.x;
    meshRef.current.position.y = position.current.y;

    // Revolving rotation
    const slowFactor = isHovered ? 0.5 : 1;
    meshRef.current.rotation.x += delta * 0.2 * slowFactor;
    meshRef.current.rotation.y += delta * 0.3 * slowFactor;
    meshRef.current.rotation.z += delta * 0.1 * slowFactor;

    // Mouse follow when hovered
    if (isHovered) {
      const mouseX = (state.mouse.x * state.viewport.width) / 2;
      const mouseY = (state.mouse.y * state.viewport.height) / 2;
      meshRef.current.rotation.x += (mouseY * 0.05 - meshRef.current.rotation.x) * 0.02;
      meshRef.current.rotation.y += (mouseX * 0.05 - meshRef.current.rotation.y) * 0.02;
    }
  });

  return (
    <group ref={meshRef} scale={0.01} rotation={[Math.PI, 0, 0]}>
      <mesh position={[-200, -370, 0]}>
        {shapes.map((shape, index) => (
          <extrudeGeometry key={index} args={[shape, extrudeSettings]} />
        ))}
        <meshStandardMaterial
          color={isHovered ? "#ff6a00" : "#f97316"}
          emissive={isHovered ? "#ff4500" : "#f97316"}
          emissiveIntensity={isHovered ? 15 : 0.5}
          metalness={0.8}
          roughness={0.2}
          transparent
          opacity={isHovered ? 1 : 0.4}
        />
      </mesh>
      
      {/* Glow layers */}
      {isHovered && (
        <mesh position={[-200, -370, 0]}>
          {shapes.map((shape, index) => (
            <extrudeGeometry key={index} args={[shape, { ...extrudeSettings, depth: 25, bevelSize: 8 }]} />
          ))}
          <meshBasicMaterial
            color="#ff6a00"
            transparent
            opacity={0.3}
          />
        </mesh>
      )}
    </group>
  );
}

export function NodeLogoBg() {
  const [isHovered, setIsHovered] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <div className="absolute inset-0 z-0 pointer-events-none" style={{ height: '100vh' }}>
      <Canvas
        shadows
        gl={{ antialias: true, alpha: true }}
        className="w-full h-full pointer-events-auto"
        onPointerOver={() => setIsHovered(true)}
        onPointerOut={() => setIsHovered(false)}
      >
        <PerspectiveCamera makeDefault position={[0, 0, 15]} fov={50} />
        
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1.5} color="#ff6a00" />
        <spotLight position={[-10, 10, 10]} angle={0.15} penumbra={1} intensity={2} color="#ff4500" />
        
        <LogoModel isHovered={isHovered} />
        
        {/* Environment glow */}
        <fog attach="fog" args={["#000000", 10, 25]} />
      </Canvas>
    </div>
  );
}

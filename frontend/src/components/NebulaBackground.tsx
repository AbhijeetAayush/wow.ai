"use client";

import { motion, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";
import { MotionValue } from "framer-motion";

interface NebulaBackgroundProps {
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
}

export default function NebulaBackground({ mouseX, mouseY }: NebulaBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const parallaxX = useTransform(mouseX, (v) => v * 0.1);
  const parallaxY = useTransform(mouseY, (v) => v * 0.1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles: Array<{
      x: number;
      y: number;
      radius: number;
      vx: number;
      vy: number;
      color: string;
    }> = [];

    const colors = [
      "rgba(107, 33, 168, 0.6)", // Royal purple
      "rgba(245, 158, 11, 0.5)", // Sunset gold
      "rgba(10, 10, 10, 0.8)", // Obsidian
      "rgba(139, 92, 246, 0.4)", // Lighter purple
      "rgba(251, 191, 36, 0.4)", // Liquid gold
    ];

    // Create nebula particles
    for (let i = 0; i < 150; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 3 + 1,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    function animate() {
      if (!ctx || !canvas) return;

      ctx.fillStyle = "rgba(10, 10, 10, 0.1)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x < 0 || particle.x > canvas.width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > canvas.height) particle.vy *= -1;

        const gradient = ctx.createRadialGradient(
          particle.x,
          particle.y,
          0,
          particle.x,
          particle.y,
          particle.radius * 20
        );
        gradient.addColorStop(0, particle.color);
        gradient.addColorStop(1, "transparent");

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius * 20, 0, Math.PI * 2);
        ctx.fill();
      });

      requestAnimationFrame(animate);
    }

    animate();

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <motion.div
      className="absolute inset-0 z-0"
      style={{
        x: parallaxX,
        y: parallaxY,
      }}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ mixBlendMode: "screen" }}
      />
      {/* Gradient overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-b from-royal-purple/20 via-transparent to-obsidian" />
      <div className="absolute inset-0 bg-gradient-radial from-sunset-gold/10 via-transparent to-transparent" />
    </motion.div>
  );
}

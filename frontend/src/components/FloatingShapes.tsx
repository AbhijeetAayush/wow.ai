"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

interface FloatingShapesProps {
  mousePosition: { x: number; y: number };
}

interface Shape {
  id: number;
  x: number;
  y: number;
  size: number;
  rotation: number;
  shape: "triangle" | "hexagon" | "circle" | "diamond";
  delay: number;
}

export default function FloatingShapes({ mousePosition }: FloatingShapesProps) {
  const [shapes, setShapes] = useState<Shape[]>([]);
  const shapesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Generate floating shapes
    const newShapes: Shape[] = Array.from({ length: 12 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 80 + 40,
      rotation: Math.random() * 360,
      shape: ["triangle", "hexagon", "circle", "diamond"][
        Math.floor(Math.random() * 4)
      ] as Shape["shape"],
      delay: Math.random() * 2,
    }));
    setShapes(newShapes);
  }, []);

  useEffect(() => {
    if (!shapesRef.current) return;

    const shapes = shapesRef.current.children;
    Array.from(shapes).forEach((shape, index) => {
      const element = shape as HTMLElement;
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const distance = Math.sqrt(
        Math.pow(mousePosition.x - centerX, 2) +
          Math.pow(mousePosition.y - centerY, 2)
      );
      const maxDistance = 300;
      const influence = Math.max(0, 1 - distance / maxDistance);

      gsap.to(element, {
        x: (mousePosition.x - centerX) * influence * 0.1,
        y: (mousePosition.y - centerY) * influence * 0.1,
        rotation: element.style.transform.includes("rotate")
          ? parseFloat(element.style.transform.match(/rotate\(([^)]+)\)/)?.[1] || "0") +
            influence * 5
          : influence * 5,
        scale: 1 + influence * 0.2,
        duration: 0.5,
        ease: "power2.out",
      });
    });
  }, [mousePosition]);

  const getShapeStyle = (shape: Shape) => {
    const baseStyle: React.CSSProperties = {
      width: `${shape.size}px`,
      height: `${shape.size}px`,
    };

    switch (shape.shape) {
      case "triangle":
        return {
          ...baseStyle,
          clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)",
        };
      case "hexagon":
        return {
          ...baseStyle,
          clipPath:
            "polygon(30% 0%, 70% 0%, 100% 50%, 70% 100%, 30% 100%, 0% 50%)",
        };
      case "diamond":
        return {
          ...baseStyle,
          clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
        };
      default:
        return baseStyle;
    }
  };

  return (
    <div ref={shapesRef} className="absolute inset-0 z-10 pointer-events-none">
      {shapes.map((shape) => (
        <motion.div
          key={shape.id}
          initial={{ opacity: 0, scale: 0 }}
          animate={{
            opacity: [0.2, 0.4, 0.2],
            scale: [1, 1.1, 1],
            y: [0, -20, 0],
            rotate: shape.rotation + 360,
          }}
          transition={{
            duration: 4 + shape.delay,
            repeat: Infinity,
            ease: "easeInOut",
            delay: shape.delay,
          }}
          style={{
            position: "absolute",
            left: `${shape.x}%`,
            top: `${shape.y}%`,
            ...getShapeStyle(shape),
          }}
          className={`glass-effect opacity-30 ${
            shape.shape === "circle" ? "rounded-full" : ""
          }`}
        />
      ))}
    </div>
  );
}

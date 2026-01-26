"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Music } from "lucide-react";

interface MusicalNotesProps {
  mousePosition: { x: number; y: number };
}

interface Note {
  id: number;
  x: number;
  y: number;
  size: number;
  delay: number;
  duration: number;
}

export default function MusicalNotes({ mousePosition }: MusicalNotesProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const notesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Generate musical notes
    const newNotes: Note[] = Array.from({ length: 8 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 30 + 20,
      delay: Math.random() * 3,
      duration: Math.random() * 3 + 2,
    }));
    setNotes(newNotes);
  }, []);

  useEffect(() => {
    if (!notesRef.current) return;

    const noteElements = notesRef.current.children;
    Array.from(noteElements).forEach((note) => {
      const element = note as HTMLElement;
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const distance = Math.sqrt(
        Math.pow(mousePosition.x - centerX, 2) +
          Math.pow(mousePosition.y - centerY, 2)
      );
      const maxDistance = 250;
      const influence = Math.max(0, 1 - distance / maxDistance);

      gsap.to(element, {
        x: (mousePosition.x - centerX) * influence * 0.15,
        y: (mousePosition.y - centerY) * influence * 0.15,
        scale: 1 + influence * 0.3,
        rotation: influence * 15,
        duration: 0.6,
        ease: "power2.out",
      });
    });
  }, [mousePosition]);

  return (
    <div
      ref={notesRef}
      className="absolute inset-0 z-20 pointer-events-none"
    >
      {notes.map((note) => (
        <motion.div
          key={note.id}
          initial={{ opacity: 0, scale: 0, y: 0 }}
          animate={{
            opacity: [0.3, 0.7, 0.3],
            scale: [1, 1.2, 1],
            y: [0, -30, 0],
            rotate: [0, 180, 360],
          }}
          transition={{
            duration: note.duration,
            repeat: Infinity,
            ease: "easeInOut",
            delay: note.delay,
          }}
          style={{
            position: "absolute",
            left: `${note.x}%`,
            top: `${note.y}%`,
            width: `${note.size}px`,
            height: `${note.size}px`,
          }}
          className="text-liquid-gold"
        >
          <Music
            size={note.size}
            className="w-full h-full drop-shadow-[0_0_10px_rgba(251,191,36,0.5)]"
            style={{
              filter: "drop-shadow(0 0 10px rgba(251, 191, 36, 0.5))",
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}

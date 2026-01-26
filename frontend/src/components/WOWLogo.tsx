"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";

export default function WOWLogo() {
  const router = useRouter();

  const handleClick = () => {
    router.push("/dashboard");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8 }}
      onClick={handleClick}
      className="fixed top-6 left-6 z-20 cursor-pointer"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
    >
      <div className="relative">
        {/* Base text with distortion and faded effect */}
        <h1
          className="text-4xl sm:text-5xl md:text-6xl font-black tracking-[-0.05em] select-none text-white/12 relative flex items-center"
          style={{
            fontFamily: "system-ui, -apple-system, sans-serif",
            letterSpacing: "-0.05em",
            textShadow: "0 0 20px rgba(255, 255, 255, 0.02)",
            filter: "blur(0.5px) contrast(1.1)",
            transform: "perspective(1000px) rotateX(2deg) rotateY(-1deg)",
          }}
        >
          <span className="inline-block">W</span>
          <motion.span
            className="inline-block"
            style={{ marginLeft: "-0.05em", marginRight: "-0.05em" }}
            animate={{
              opacity: [1, 0.3, 1],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            O
          </motion.span>
          <span className="inline-block">W</span>
        </h1>
        
        {/* Mosaic square grid overlay - primary pattern */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              repeating-linear-gradient(0deg, 
                transparent 0px, 
                transparent 3px, 
                rgba(255, 255, 255, 0.15) 3px, 
                rgba(255, 255, 255, 0.15) 4px, 
                transparent 4px, 
                transparent 7px
              ),
              repeating-linear-gradient(90deg, 
                transparent 0px, 
                transparent 3px, 
                rgba(255, 255, 255, 0.15) 3px, 
                rgba(255, 255, 255, 0.15) 4px, 
                transparent 4px, 
                transparent 7px
              )
            `,
            backgroundSize: "7px 7px",
            mixBlendMode: "overlay",
            opacity: 0.5,
            maskImage: "radial-gradient(ellipse 100% 50% at center, black 60%, transparent 90%)",
            WebkitMaskImage: "radial-gradient(ellipse 100% 50% at center, black 60%, transparent 90%)",
            transform: "perspective(1000px) rotateX(1.5deg) rotateY(-0.5deg)",
          }}
        />
        
        {/* Secondary square pattern for depth */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              repeating-linear-gradient(0deg, 
                transparent 0px, 
                transparent 5px, 
                rgba(255, 255, 255, 0.1) 5px, 
                rgba(255, 255, 255, 0.1) 6px, 
                transparent 6px, 
                transparent 11px
              ),
              repeating-linear-gradient(90deg, 
                transparent 0px, 
                transparent 5px, 
                rgba(255, 255, 255, 0.1) 5px, 
                rgba(255, 255, 255, 0.1) 6px, 
                transparent 6px, 
                transparent 11px
              )
            `,
            backgroundSize: "11px 11px",
            mixBlendMode: "screen",
            opacity: 0.3,
            maskImage: "radial-gradient(ellipse 100% 50% at center, black 60%, transparent 90%)",
            WebkitMaskImage: "radial-gradient(ellipse 100% 50% at center, black 60%, transparent 90%)",
            transform: "perspective(1000px) rotateX(1deg) rotateY(-0.3deg)",
          }}
        />
        
        {/* Distorted square pattern overlay */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              repeating-linear-gradient(45deg, 
                transparent 0px, 
                transparent 4px, 
                rgba(255, 255, 255, 0.08) 4px, 
                rgba(255, 255, 255, 0.08) 5px, 
                transparent 5px, 
                transparent 9px
              ),
              repeating-linear-gradient(-45deg, 
                transparent 0px, 
                transparent 4px, 
                rgba(255, 255, 255, 0.08) 4px, 
                rgba(255, 255, 255, 0.08) 5px, 
                transparent 5px, 
                transparent 9px
              )
            `,
            backgroundSize: "9px 9px",
            mixBlendMode: "overlay",
            opacity: 0.4,
            maskImage: "radial-gradient(ellipse 100% 50% at center, black 60%, transparent 90%)",
            WebkitMaskImage: "radial-gradient(ellipse 100% 50% at center, black 60%, transparent 90%)",
            transform: "perspective(1000px) rotateX(0.5deg) rotateY(-0.2deg) scale(1.1)",
          }}
        />
      </div>
    </motion.div>
  );
}

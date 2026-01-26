"use client";

import { useState, useEffect } from "react";
import { motion, useAnimation } from "framer-motion";
import SignUpCard from "./SignUpCard";

export default function SignUpPage() {
  const [phoneVisible, setPhoneVisible] = useState(false);
  const [wPulse, setWPulse] = useState(false);
  const oControls = useAnimation();
  const wLeftControls = useAnimation();
  const wRightControls = useAnimation();

  // Animation sequence: O goes up, phone comes from bottom, then W's pulse
  useEffect(() => {
    // Step 1: O goes up after 1.5s
    const timer1 = setTimeout(() => {
      oControls.start({
        y: -80,
        opacity: 0,
        scale: 0.8,
        transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
      });
    }, 1500);

    // Step 2: Phone comes from bottom after O starts moving (1.7s)
    const timer2 = setTimeout(() => {
      setPhoneVisible(true);
    }, 1700);

    // Step 3: W's pulse once after phone is in place (3.5s)
    const timer3 = setTimeout(() => {
      setWPulse(true);
      wLeftControls.start({
        scale: [1, 1.15, 1, 1.1, 1],
        transition: { 
          duration: 1.5, 
          ease: "easeInOut",
          times: [0, 0.3, 0.6, 0.8, 1]
        }
      });
      wRightControls.start({
        scale: [1, 1.15, 1, 1.1, 1],
        transition: { 
          duration: 1.5, 
          ease: "easeInOut",
          times: [0, 0.3, 0.6, 0.8, 1]
        }
      });
    }, 3500);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [oControls, wLeftControls, wRightControls]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0a0a0a]">
      {/* Rich gradient background with depth */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d]" />
      
      {/* Premium animated gradient overlay */}
      <motion.div
        animate={{
          background: [
            "radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.04) 0%, transparent 60%)",
            "radial-gradient(circle at 80% 50%, rgba(255, 255, 255, 0.04) 0%, transparent 60%)",
            "radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.04) 0%, transparent 60%)",
          ],
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute inset-0"
      />
      
      {/* Subtle vignette effect */}
      <div className="absolute inset-0 bg-radial-gradient from-transparent via-transparent to-black/20" />
      
      {/* Very subtle texture overlay */}
      <div 
        className="absolute inset-0 opacity-[0.015]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      {/* Large WOW text - pixelated/mosaic square effect with distortion - Responsive */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1 }}
        className="absolute inset-0 flex items-center justify-center z-0 pointer-events-none overflow-hidden"
      >
        {/* Base text with distortion and faded effect - Split into W, O, W for animation */}
        <h1
          className="text-[180px] sm:text-[240px] md:text-[300px] lg:text-[400px] xl:text-[450px] font-black tracking-[-0.05em] select-none text-white/8 relative flex items-center justify-center"
          style={{
            fontFamily: "system-ui, -apple-system, sans-serif",
            letterSpacing: "-0.05em",
            textShadow: "0 0 100px rgba(255, 255, 255, 0.02)",
            filter: "blur(0.8px) contrast(1.1)",
            transform: "perspective(1000px) rotateX(2deg) rotateY(-1deg) scale(1.01)",
            opacity: 0.12,
          }}
        >
          <motion.span
            animate={wLeftControls}
            className="inline-block"
          >
            W
          </motion.span>
          <motion.span
            animate={oControls}
            className="inline-block"
            style={{ marginLeft: "-0.05em", marginRight: "-0.05em" }}
          >
            O
          </motion.span>
          <motion.span
            animate={wRightControls}
            className="inline-block"
          >
            W
          </motion.span>
        </h1>
        
        {/* Mosaic square grid overlay - primary pattern */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            backgroundImage: `
              repeating-linear-gradient(0deg, 
                transparent 0px, 
                transparent 6px, 
                rgba(255, 255, 255, 0.15) 6px, 
                rgba(255, 255, 255, 0.15) 7px, 
                transparent 7px, 
                transparent 13px
              ),
              repeating-linear-gradient(90deg, 
                transparent 0px, 
                transparent 6px, 
                rgba(255, 255, 255, 0.15) 6px, 
                rgba(255, 255, 255, 0.15) 7px, 
                transparent 7px, 
                transparent 13px
              )
            `,
            backgroundSize: "13px 13px",
            mixBlendMode: "overlay",
            opacity: 0.5,
            maskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            transform: "perspective(1000px) rotateX(1.5deg) rotateY(-0.5deg)",
          }}
        />
        
        {/* Secondary square pattern for depth */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            backgroundImage: `
              repeating-linear-gradient(0deg, 
                transparent 0px, 
                transparent 10px, 
                rgba(255, 255, 255, 0.1) 10px, 
                rgba(255, 255, 255, 0.1) 11px, 
                transparent 11px, 
                transparent 21px
              ),
              repeating-linear-gradient(90deg, 
                transparent 0px, 
                transparent 10px, 
                rgba(255, 255, 255, 0.1) 10px, 
                rgba(255, 255, 255, 0.1) 11px, 
                transparent 11px, 
                transparent 21px
              )
            `,
            backgroundSize: "21px 21px",
            mixBlendMode: "screen",
            opacity: 0.3,
            maskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            transform: "perspective(1000px) rotateX(1deg) rotateY(-0.3deg)",
          }}
        />
        
        {/* Distorted square pattern overlay */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            backgroundImage: `
              repeating-linear-gradient(45deg, 
                transparent 0px, 
                transparent 8px, 
                rgba(255, 255, 255, 0.08) 8px, 
                rgba(255, 255, 255, 0.08) 9px, 
                transparent 9px, 
                transparent 17px
              ),
              repeating-linear-gradient(-45deg, 
                transparent 0px, 
                transparent 8px, 
                rgba(255, 255, 255, 0.08) 8px, 
                rgba(255, 255, 255, 0.08) 9px, 
                transparent 9px, 
                transparent 17px
              )
            `,
            backgroundSize: "17px 17px",
            mixBlendMode: "overlay",
            opacity: 0.4,
            maskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse 75% 50% at center, black 40%, transparent 70%)",
            transform: "perspective(1000px) rotateX(2deg) rotateY(-1deg) scale(1.02)",
          }}
        />
      </motion.div>

      {/* Centered signup card - Responsive with entrance from bottom replacing O */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 150 }}
        animate={phoneVisible ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.9, y: 150 }}
        transition={{ 
          delay: 1.7,
          duration: 1, 
          ease: [0.22, 1, 0.36, 1],
          type: "spring",
          stiffness: 120,
          damping: 25
        }}
        className="absolute inset-0 flex items-center justify-center z-10 px-4 sm:px-6 md:px-8 py-4 sm:py-6 md:py-8"
      >
        <SignUpCard />
      </motion.div>
    </div>
  );
}

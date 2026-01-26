"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Mail, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import GoogleIcon from "./icons/GoogleIcon";
import AppleIcon from "./icons/AppleIcon";
import { api, setAuthToken } from "@/lib/api";

export default function LoginCard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Update time immediately
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, "0");
      const minutes = now.getMinutes().toString().padStart(2, "0");
      setCurrentTime(`${hours}:${minutes}`);
    };

    updateTime();

    // Update time every minute
    const interval = setInterval(updateTime, 60000);

    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.login({ email, password });
      setAuthToken(response.access_token);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuthStart = async (provider: "google" | "apple") => {
    setError(null);
    setIsLoading(true);
    try {
      const redirectUrl = typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : "http://localhost:3000/auth/callback";
      const response = await api.oauthStart({ provider, redirect_url: redirectUrl });
      if (!response.auth_url) {
        throw new Error("Failed to start OAuth");
      }
      window.location.href = response.auth_url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth failed. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[320px] sm:max-w-[360px] md:max-w-[380px] px-2 sm:px-3">
      {/* iPhone-shaped Premium Glassmorphism Card - Responsive */}
      <div className="relative overflow-hidden" style={{ borderRadius: "clamp(32px, 8vw, 47px)" }}>
        {/* iPhone Frame with notch - Responsive */}
        <div 
          className="relative w-full"
          style={{
            background: "rgba(15, 15, 15, 0.75)",
            backdropFilter: "blur(24px) saturate(200%)",
            WebkitBackdropFilter: "blur(24px) saturate(200%)",
            border: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
            borderRadius: "clamp(32px, 8vw, 47px)",
            boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05) inset",
            minHeight: "clamp(620px, 82vh, 700px)",
          }}
        >
          {/* iPhone Notch - Responsive */}
          <div 
            className="absolute top-0 left-1/2 -translate-x-1/2 z-20"
            style={{
              width: "clamp(120px, 25vw, 150px)",
              height: "clamp(24px, 4vw, 30px)",
              background: "#0a0a0a",
              borderRadius: "0 0 clamp(16px, 3vw, 20px) clamp(16px, 3vw, 20px)",
              borderLeft: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
              borderRight: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
              borderBottom: "clamp(4px, 1.5vw, 8px) solid rgba(255, 255, 255, 0.15)",
            }}
          >
            {/* Notch inner detail - Responsive */}
            <div 
              className="absolute top-0 left-1/2 -translate-x-1/2"
              style={{
                width: "clamp(48px, 10vw, 60px)",
                height: "clamp(4px, 1vw, 6px)",
                background: "rgba(255, 255, 255, 0.1)",
                borderRadius: "0 0 clamp(8px, 1.5vw, 10px) clamp(8px, 1.5vw, 10px)",
                marginTop: "clamp(6px, 1.5vw, 8px)",
              }}
            />
          </div>

          {/* Status Bar Area - Responsive */}
          <div className="absolute top-0 left-0 right-0 h-10 sm:h-12 z-10 flex items-center justify-between px-4 sm:px-6 md:px-8 pt-1 sm:pt-2">
            <div className="text-white/80 text-[10px] sm:text-xs font-medium">{currentTime || "00:00"}</div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-2 border border-white/60 rounded-sm">
                <div className="w-3 h-1.5 bg-white/80 rounded-sm m-0.5" />
              </div>
              <div className="w-5 h-2.5 border border-white/60 rounded-sm relative">
                <div className="absolute top-0.5 left-0.5 w-3 h-1.5 bg-white/80 rounded-sm" />
                <div className="absolute top-0.5 right-0.5 w-1 h-1.5 bg-white/80 rounded-sm" />
              </div>
            </div>
          </div>
        
          {/* Premium inner glow - Responsive */}
          <div 
            className="absolute inset-0 pointer-events-none"
            style={{
              borderRadius: "clamp(24px, 6vw, 39px)",
              background: "linear-gradient(to bottom right, rgba(255, 255, 255, 0.12), transparent)",
            }}
          />
          <div 
            className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent"
            style={{ marginTop: "clamp(36px, 6vw, 48px)" }}
          />
          
          {/* Rich depth effect - Responsive */}
          <div 
            className="absolute inset-0 pointer-events-none"
            style={{
              borderRadius: "clamp(24px, 6vw, 39px)",
              background: "linear-gradient(to top, rgba(0, 0, 0, 0.3), transparent)",
            }}
          />
          
          {/* Subtle corner highlights - Responsive */}
          <div 
            className="absolute top-0 left-0 pointer-events-none"
            style={{
              width: "clamp(80px, 20vw, 128px)",
              height: "clamp(80px, 20vw, 128px)",
              borderRadius: "clamp(24px, 6vw, 39px)",
              background: "radial-gradient(circle, rgba(255, 255, 255, 0.05), transparent)",
            }}
          />
          <div 
            className="absolute bottom-0 right-0 pointer-events-none"
            style={{
              width: "clamp(80px, 20vw, 128px)",
              height: "clamp(80px, 20vw, 128px)",
              borderRadius: "clamp(24px, 6vw, 39px)",
              background: "radial-gradient(circle, rgba(255, 255, 255, 0.03), transparent)",
            }}
          />
        
          <div className="relative z-10 pt-10 sm:pt-12 pb-4 sm:pb-5 px-3 sm:px-4">
          {/* Premium Logo and Title - Responsive */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="text-center mb-6 sm:mb-7"
          >
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extralight tracking-[-0.02em] text-white mb-2 sm:mb-3 leading-none">
              WOW
            </h1>
            <p className="text-[#a0a0a0] text-[10px] sm:text-xs font-light tracking-[0.05em] uppercase">
              Sign in to continue
            </p>
            <div className="mt-4 sm:mt-5 w-10 sm:w-12 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent mx-auto" />
          </motion.div>

          {/* Error Message */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 rounded-lg text-sm text-red-400 bg-red-500/10 border border-red-500/20"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit}>
          {/* Premium Input Fields - Responsive */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-3 sm:space-y-3.5 mb-4 sm:mb-5"
          >
            <div 
              className="relative rounded-xl transition-all duration-500 ease-out w-full overflow-hidden"
              style={{
                background: focusedField === "email" 
                  ? "rgba(8, 8, 8, 0.7)" 
                  : "rgba(8, 8, 8, 0.5)",
                backdropFilter: "blur(12px) saturate(200%)",
                WebkitBackdropFilter: "blur(12px) saturate(200%)",
                border: focusedField === "email" 
                  ? "1px solid rgba(255, 255, 255, 0.25)" 
                  : "1px solid rgba(255, 255, 255, 0.08)",
                boxShadow: focusedField === "email" 
                  ? "0 0 0 1px rgba(255, 255, 255, 0.1), 0 8px 24px rgba(0, 0, 0, 0.3)" 
                  : "0 4px 12px rgba(0, 0, 0, 0.2)",
                transform: focusedField === "email" ? "translateY(-1px)" : "translateY(0)",
              }}
            >
              <div className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5">
                <Mail
                  className={`transition-all duration-300 ${
                    focusedField === "email" ? "text-white scale-110" : "text-[#999999]"
                  }`}
                  size={16}
                />
                <input
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  className="flex-1 bg-transparent text-white text-[13px] sm:text-[14px] placeholder:text-[#999999] font-light tracking-wide outline-none"
                />
              </div>
            </div>

            <div 
              className="relative rounded-xl transition-all duration-500 ease-out w-full overflow-hidden"
              style={{
                background: focusedField === "password" 
                  ? "rgba(8, 8, 8, 0.7)" 
                  : "rgba(8, 8, 8, 0.5)",
                backdropFilter: "blur(12px) saturate(200%)",
                WebkitBackdropFilter: "blur(12px) saturate(200%)",
                border: focusedField === "password" 
                  ? "1px solid rgba(255, 255, 255, 0.25)" 
                  : "1px solid rgba(255, 255, 255, 0.08)",
                boxShadow: focusedField === "password" 
                  ? "0 0 0 1px rgba(255, 255, 255, 0.1), 0 8px 24px rgba(0, 0, 0, 0.3)" 
                  : "0 4px 12px rgba(0, 0, 0, 0.2)",
                transform: focusedField === "password" ? "translateY(-1px)" : "translateY(0)",
              }}
            >
              <div className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5">
                <Lock
                  className={`transition-all duration-300 ${
                    focusedField === "password" ? "text-white scale-110" : "text-[#999999]"
                  }`}
                  size={16}
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  className="flex-1 bg-transparent text-white text-[13px] sm:text-[14px] placeholder:text-[#999999] font-light tracking-wide outline-none"
                />
              </div>
            </div>
          </motion.div>

          {/* Premium Sign In Button - Responsive */}
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ scale: isLoading ? 1 : 1.01, y: isLoading ? 0 : -1 }}
            whileTap={{ scale: isLoading ? 1 : 0.99 }}
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 sm:py-4 px-5 sm:px-6 rounded-xl font-medium text-[14px] sm:text-[15px] tracking-wider transition-all duration-300 mb-6 sm:mb-7 md:mb-8 relative overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: "rgba(255, 255, 255, 0.98)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              color: "#0a0a0a",
              boxShadow: "0 8px 24px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1) inset",
            }}
          >
            <span className="relative z-10 font-medium">
              {isLoading ? "Signing in..." : "Sign In"}
            </span>
            <motion.div
              whileHover={{ opacity: isLoading ? 0 : 1 }}
              className="absolute inset-0 bg-gradient-to-r from-white/60 via-white/30 to-transparent opacity-0 transition-opacity duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          </motion.button>
          </form>

          {/* Premium Divider - Responsive */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center mb-6 sm:mb-7 md:mb-8"
          >
            <div className="flex-1 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />
            <span className="px-3 sm:px-4 text-[#999999] text-[10px] sm:text-xs font-light tracking-wider uppercase">or</span>
            <div className="flex-1 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          </motion.div>

          {/* Premium Social Login Buttons - Responsive */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="flex gap-3 sm:gap-4"
          >
            {/* Google Button with Premium Glass - Responsive */}
            <motion.button
              type="button"
              onClick={() => handleOAuthStart("google")}
              disabled={isLoading}
              whileHover={{ scale: isLoading ? 1 : 1.02, y: isLoading ? 0 : -1 }}
              whileTap={{ scale: isLoading ? 1 : 0.98 }}
              className="flex-1 rounded-xl p-4 sm:p-5 flex items-center justify-center gap-2 sm:gap-3 transition-all duration-300 group relative overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                background: "rgba(8, 8, 8, 0.6)",
                backdropFilter: "blur(12px) saturate(200%)",
                WebkitBackdropFilter: "blur(12px) saturate(200%)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)",
              }}
            >
              <GoogleIcon className="w-4 h-4 sm:w-5 sm:h-5 transition-all duration-300 group-hover:scale-110 group-hover:brightness-110 relative z-10" />
              <span className="text-white/95 text-xs sm:text-sm font-light tracking-wide relative z-10">Google</span>
              <motion.div
                whileHover={{ opacity: 1 }}
                className="absolute inset-0 bg-white/[0.08] opacity-0 transition-opacity duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </motion.button>

            {/* Apple Button with Premium Glass - Responsive */}
            <motion.button
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="flex-1 rounded-xl p-4 sm:p-5 flex items-center justify-center gap-2 sm:gap-3 transition-all duration-300 group relative overflow-hidden"
              onClick={() => handleOAuthStart("apple")}
              style={{
                background: "rgba(8, 8, 8, 0.6)",
                backdropFilter: "blur(12px) saturate(200%)",
                WebkitBackdropFilter: "blur(12px) saturate(200%)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)",
              }}
            >
              <AppleIcon className="w-4 h-4 sm:w-5 sm:h-5 text-white transition-all duration-300 group-hover:scale-110 group-hover:brightness-110 relative z-10" />
              <span className="text-white/95 text-xs sm:text-sm font-light tracking-wide relative z-10">Apple</span>
              <motion.div
                whileHover={{ opacity: 1 }}
                className="absolute inset-0 bg-white/[0.08] opacity-0 transition-opacity duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </motion.button>
          </motion.div>

          {/* Premium Footer - Responsive */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 sm:mt-9 md:mt-10 text-center"
          >
            <p className="text-[#999999] text-[10px] sm:text-xs font-light tracking-wide">
              Don't have an account?{" "}
              <button
                onClick={() => router.push("/signup")}
                className="text-white/90 hover:text-white transition-all duration-300 underline underline-offset-3 sm:underline-offset-4 decoration-white/30 hover:decoration-white/60"
              >
                Sign up
              </button>
            </p>
          </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}

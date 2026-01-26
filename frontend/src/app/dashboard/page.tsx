"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthToken, removeAuthToken } from "@/lib/api";

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<{ email?: string } | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.push("/");
      return;
    }

    // TODO: Fetch user profile from API
    // For now, just show the dashboard
  }, [router]);

  const handleLogout = () => {
    removeAuthToken();
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#1a1a1a] to-[#0a0a0a] flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-8">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-4xl font-extralight text-white">WOW Dashboard</h1>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-white transition-colors"
            >
              Logout
            </button>
          </div>
          <p className="text-white/60">Welcome to your music dashboard!</p>
        </div>
      </div>
    </div>
  );
}

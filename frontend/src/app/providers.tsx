"use client";

import { NextUIProvider } from "@nextui-org/react";
import { PlayerProvider } from "@/contexts/PlayerContext";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NextUIProvider>
      <PlayerProvider>{children}</PlayerProvider>
    </NextUIProvider>
  );
}

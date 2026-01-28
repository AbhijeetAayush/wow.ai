"use client";

import { NextUIProvider } from "@nextui-org/react";
import { SWRConfig } from "swr";
import { PlayerProvider } from "@/contexts/PlayerContext";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NextUIProvider>
      <SWRConfig
        value={{
          dedupingInterval: 2000,
          revalidateOnFocus: true,
          revalidateOnReconnect: true,
        }}
      >
        <PlayerProvider>{children}</PlayerProvider>
      </SWRConfig>
    </NextUIProvider>
  );
}

"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X, ListMusic } from "lucide-react";
import { Playlist } from "@/lib/api";

interface PlaylistPickerProps {
  readonly isOpen: boolean;
  readonly playlists: Playlist[];
  readonly onClose: () => void;
  readonly onSelectPlaylist: (playlist: Playlist) => void;
  readonly onCreatePlaylist: (name: string) => void;
}

export default function PlaylistPicker({
  isOpen,
  playlists,
  onClose,
  onSelectPlaylist,
  onCreatePlaylist,
}: Readonly<PlaylistPickerProps>) {
  const [name, setName] = useState("");
  const inputId = "playlist-picker-name";

  useEffect(() => {
    if (isOpen) {
      setName("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-label="Close playlist picker"
      />
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="relative w-full max-w-lg rounded-2xl p-6"
        style={{
          background: "rgba(15, 15, 15, 0.96)",
          backdropFilter: "blur(20px) saturate(200%)",
          WebkitBackdropFilter: "blur(20px) saturate(200%)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-white/80" />
            <h3 className="text-lg text-white font-medium">Add to playlist</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>

        {playlists.length > 0 ? (
          <div className="space-y-2 mb-6">
            {playlists.map((playlist) => (
              <button
                key={playlist.id}
                onClick={() => onSelectPlaylist(playlist)}
                className="w-full text-left px-4 py-3 rounded-xl text-white/90 hover:bg-white/5 transition-colors"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                {playlist.name}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-white/60 mb-4">No playlists yet. Create your first one.</p>
        )}

        <div className="space-y-3">
          <label htmlFor={inputId} className="text-xs uppercase tracking-wide text-white/50">Create new playlist</label>
          <input
            id={inputId}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name"
            className="w-full px-4 py-3 rounded-xl bg-[#1a1a1a] border border-[#333333] text-white placeholder:text-[#666666] focus:outline-none focus:border-white/30 focus:bg-[#1f1f1f] transition-all duration-300"
          />
          <button
            onClick={() => name.trim() && onCreatePlaylist(name.trim())}
            className="w-full px-4 py-3 rounded-xl text-white text-sm font-medium transition-all duration-300"
            style={{
              background: "rgba(255, 255, 255, 0.1)",
              backdropFilter: "blur(20px)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
            }}
          >
            Create and add
          </button>
        </div>
      </motion.div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ListMusic, Music, Play, Pause, Plus, Heart, ListPlus, Check, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import PlaylistPicker from "@/components/PlaylistPicker";
import MusicPlayer from "@/components/MusicPlayer";
import { api, Track, Playlist, getAuthToken } from "@/lib/api";
import { usePlayer } from "@/contexts/PlayerContext";
import { useRouter } from "next/navigation";

export default function PlaylistsPage() {
  const router = useRouter();
  const { currentTrack, isPlaying, youtubeVideoId, playTrack, pauseTrack, resumeTrack, nextTrack, previousTrack, toggleLike, isLiked } = usePlayer();
  const canToggleLike = typeof toggleLike === "function";
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<Track[]>([]);
  const [isLoadingPlaylists, setIsLoadingPlaylists] = useState(true);
  const [isLoadingTracks, setIsLoadingTracks] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [playlistOptions, setPlaylistOptions] = useState<Playlist[]>([]);
  const [pendingTrack, setPendingTrack] = useState<Track | null>(null);
  const [addedTrackId, setAddedTrackId] = useState<string | null>(null);
  const addedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.push("/");
      return;
    }

    const loadPlaylists = async () => {
      try {
        const response = await api.getPlaylists(100, 0);
        const list = response.playlists || [];
        setPlaylists(list);
        if (list.length > 0) {
          setSelectedPlaylist(list[0]);
        }
      } catch (err) {
        console.error("Failed to load playlists:", err);
        setPlaylists([]);
      } finally {
        setIsLoadingPlaylists(false);
      }
    };

    loadPlaylists();
  }, [router]);

  useEffect(() => {
    if (!selectedPlaylist?.id) {
      setPlaylistTracks([]);
      return;
    }

    const loadTracks = async () => {
      setIsLoadingTracks(true);
      try {
        const response = await api.getPlaylistTracks(selectedPlaylist.id, 200, 0);
        setPlaylistTracks(response.tracks || []);
      } catch (err) {
        console.error("Failed to load playlist tracks:", err);
        setPlaylistTracks([]);
      } finally {
        setIsLoadingTracks(false);
      }
    };

    loadTracks();
  }, [selectedPlaylist]);

  const handleCreatePlaylist = async () => {
    const name = newPlaylistName.trim();
    if (!name) return;
    try {
      const response = await api.createPlaylist(name);
      const created = response.playlist;
      setPlaylists((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      setSelectedPlaylist(created);
      setNewPlaylistName("");
    } catch (err) {
      console.error("Failed to create playlist:", err);
    }
  };

  const handleAddToPlaylist = async (track: Track) => {
    try {
      const response = await api.getPlaylists(100, 0);
      const list = response.playlists || [];
      if (list.length === 1) {
        await api.addTrackToPlaylist(list[0].id, track);
        if (addedTimeoutRef.current) {
          clearTimeout(addedTimeoutRef.current);
        }
        setAddedTrackId(track.deezer_id);
        addedTimeoutRef.current = setTimeout(() => setAddedTrackId(null), 1500);
        return;
      }
      setPlaylistOptions(list);
      setPendingTrack(track);
      setPlaylistModalOpen(true);
    } catch (err) {
      console.error("Failed to load playlists:", err);
      setPlaylistOptions(playlists);
      setPendingTrack(track);
      setPlaylistModalOpen(true);
    }
  };

  const handleSelectPlaylist = async (playlist: Playlist) => {
    if (!pendingTrack) return;
    try {
      await api.addTrackToPlaylist(playlist.id, pendingTrack);
      if (addedTimeoutRef.current) {
        clearTimeout(addedTimeoutRef.current);
      }
      setAddedTrackId(pendingTrack.deezer_id);
      addedTimeoutRef.current = setTimeout(() => setAddedTrackId(null), 1500);
      setPlaylistModalOpen(false);
      setPendingTrack(null);
    } catch (err) {
      console.error("Failed to add track to playlist:", err);
    }
  };

  const handleCreatePlaylistWithTrack = async (name: string) => {
    if (!pendingTrack) return;
    try {
      const response = await api.createPlaylist(name);
      await api.addTrackToPlaylist(response.playlist.id, pendingTrack);
      if (addedTimeoutRef.current) {
        clearTimeout(addedTimeoutRef.current);
      }
      setAddedTrackId(pendingTrack.deezer_id);
      addedTimeoutRef.current = setTimeout(() => setAddedTrackId(null), 1500);
      setPlaylists((prev) => [response.playlist, ...prev.filter((p) => p.id !== response.playlist.id)]);
      setPlaylistOptions((prev) => [response.playlist, ...prev.filter((p) => p.id !== response.playlist.id)]);
      setPlaylistModalOpen(false);
      setPendingTrack(null);
    } catch (err) {
      console.error("Failed to create playlist:", err);
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    try {
      await api.deletePlaylist(playlistId);
      setPlaylists((prev) => {
        const next = prev.filter((p) => p.id !== playlistId);
        setSelectedPlaylist((current) => {
          if (!current || current.id !== playlistId) {
            return current;
          }
          setPlaylistTracks([]);
          return next.length > 0 ? next[0] : null;
        });
        return next;
      });
      setPlaylistOptions((prev) => prev.filter((p) => p.id !== playlistId));
    } catch (err) {
      console.error("Failed to delete playlist:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d]">
      <Navbar />

      <motion.div
        animate={{
          background: [
            "radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.03) 0%, transparent 60%)",
            "radial-gradient(circle at 80% 50%, rgba(255, 255, 255, 0.03) 0%, transparent 60%)",
            "radial-gradient(circle at 20% 50%, rgba(255, 255, 255, 0.03) 0%, transparent 60%)",
          ],
        }}
        transition={{
          duration: 15,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="fixed inset-0 pointer-events-none"
      />

      <div className="relative z-10 px-4 sm:px-6 md:px-8 lg:px-12 pt-24 sm:pt-28 pb-6 sm:pb-8">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-8"
          >
            <div className="flex items-center gap-3 mb-2">
              <ListMusic className="w-6 h-6 text-white/80" />
              <h1 className="text-3xl sm:text-4xl font-light text-white">My Playlists</h1>
            </div>
            <p className="text-[#a0a0a0] text-sm sm:text-base">Create playlists and manage your tracks</p>
          </motion.div>

          <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
            <div className="space-y-4">
              <div
                className="rounded-2xl p-4"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  backdropFilter: "blur(14px)",
                }}
              >
                <p className="text-xs uppercase tracking-wide text-white/50 mb-3">Create playlist</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="Playlist name"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#1a1a1a] border border-[#333333] text-white placeholder:text-[#666666] focus:outline-none focus:border-white/30 focus:bg-[#1f1f1f] transition-all duration-300 text-sm"
                  />
                  <button
                    onClick={handleCreatePlaylist}
                    className="p-2 rounded-lg text-white"
                    style={{
                      background: "rgba(255, 255, 255, 0.1)",
                      border: "1px solid rgba(255, 255, 255, 0.2)",
                    }}
                    aria-label="Create playlist"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div
                className="rounded-2xl p-4"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  backdropFilter: "blur(14px)",
                }}
              >
                <p className="text-xs uppercase tracking-wide text-white/50 mb-3">Your playlists</p>
                {isLoadingPlaylists ? (
                  <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-10 rounded-lg bg-white/5" />
                    ))}
                  </div>
                ) : playlists.length === 0 ? (
                  <p className="text-white/60 text-sm">No playlists yet</p>
                ) : (
                  <div className="space-y-2">
                    {playlists.map((playlist) => (
                      <div
                        key={playlist.id}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                          selectedPlaylist?.id === playlist.id ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5"
                        }`}
                      >
                        <button
                          onClick={() => setSelectedPlaylist(playlist)}
                          className="flex-1 text-left"
                        >
                          {playlist.name}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeletePlaylist(playlist.id);
                          }}
                          className="p-1 rounded-full hover:bg-white/10 transition-colors"
                          aria-label={`Delete ${playlist.name}`}
                        >
                          <Trash2 className="w-4 h-4 text-white/60" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              {selectedPlaylist ? (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <ListMusic className="w-5 h-5 text-white/80" />
                    <h2 className="text-2xl sm:text-3xl font-light text-white">{selectedPlaylist.name}</h2>
                  </div>

                  {isLoadingTracks ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                      {Array.from({ length: 12 }).map((_, i) => (
                        <div
                          key={i}
                          className="relative aspect-square rounded-xl overflow-hidden"
                          style={{
                            background: "rgba(255, 255, 255, 0.03)",
                            backdropFilter: "blur(20px) saturate(200%)",
                            WebkitBackdropFilter: "blur(20px) saturate(200%)",
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                          }}
                        />
                      ))}
                    </div>
                  ) : playlistTracks.length === 0 ? (
                    <div className="text-center py-12">
                      <Music className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                      <p className="text-[#a0a0a0]">No tracks in this playlist</p>
                    </div>
                  ) : (
                    <>
                      <div className="md:hidden space-y-3">
                        {playlistTracks.map((track, index) => {
                          const isCurrent = currentTrack?.deezer_id === track.deezer_id;
                          return (
                            <motion.div
                              key={`${selectedPlaylist.id}-${track.deezer_id}`}
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.3, delay: index * 0.02 }}
                              className="flex items-center gap-3 rounded-2xl px-3 py-2"
                              style={{
                                background: "rgba(255, 255, 255, 0.04)",
                                border: "1px solid rgba(255, 255, 255, 0.08)",
                                backdropFilter: "blur(14px)",
                              }}
                            >
                              {track.album_art_url ? (
                                <img
                                  src={track.album_art_url}
                                  alt={track.track_name}
                                  className="w-14 h-14 rounded-xl object-cover"
                                />
                              ) : (
                                <div className="w-14 h-14 rounded-xl bg-[#1a1a1a] flex items-center justify-center">
                                  <Music className="w-6 h-6 text-[#666666]" />
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="marquee-wrap">
                                  <div className="marquee text-white font-semibold text-sm">
                                    {track.track_name}
                                  </div>
                                </div>
                                <p className="text-[#a0a0a0] text-xs truncate">{track.artist_name}</p>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => {
                                    if (isCurrent && isPlaying) {
                                      pauseTrack();
                                    } else {
                                      playTrack(track);
                                    }
                                  }}
                                  className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center"
                                  aria-label={isCurrent && isPlaying ? "Pause" : "Play"}
                                >
                                  {isCurrent && isPlaying ? (
                                    <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                                      <Pause className="w-5 h-5 text-black" />
                                    </motion.div>
                                  ) : (
                                    <Play className="w-5 h-5 text-black ml-0.5" fill="black" />
                                  )}
                                </button>

                                <button
                                  onClick={() => {
                                    if (canToggleLike) {
                                      toggleLike(track);
                                    }
                                  }}
                                  className="p-2 rounded-full hover:bg-white/10 transition-colors"
                                  aria-label={typeof isLiked === "function" && isLiked(track) ? "Unlike" : "Like"}
                                >
                                  <Heart className={`w-4 h-4 ${typeof isLiked === "function" && isLiked(track) ? "text-pink-400 fill-pink-400" : "text-white/60"}`} />
                                </button>
                                <button
                                  onClick={() => handleAddToPlaylist(track)}
                                  className={`p-2 rounded-full transition-all duration-300 ${addedTrackId === track.deezer_id ? "bg-emerald-500/15" : "hover:bg-white/10"}`}
                                  aria-label="Add to playlist"
                                >
                                  {addedTrackId === track.deezer_id ? (
                                    <Check className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <ListPlus className="w-4 h-4 text-white/70" />
                                  )}
                                </button>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>

                      <div className="hidden md:grid grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                        {playlistTracks.map((track, index) => (
                          <motion.div
                            key={`${selectedPlaylist.id}-grid-${track.deezer_id}`}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, delay: index * 0.03 }}
                            whileHover={{ y: -4 }}
                            className="group cursor-pointer"
                            onClick={() => playTrack(track)}
                          >
                            <div className="relative aspect-square mb-3 rounded-xl overflow-hidden">
                              {track.album_art_url ? (
                                <img
                                  src={track.album_art_url}
                                  alt={track.track_name}
                                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-[#1a1a1a]">
                                  <Music className="w-12 h-12 text-[#666666]" />
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
                                <motion.button
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playTrack(track);
                                  }}
                                  className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <Play className="w-6 h-6 text-black ml-1" fill="black" />
                                </motion.button>
                              </div>
                            </div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="text-white font-semibold text-sm truncate mb-1">{track.track_name}</h3>
                                <p className="text-[#a0a0a0] text-xs truncate">{track.artist_name}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (canToggleLike) {
                                      toggleLike(track);
                                    }
                                  }}
                                  className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
                                  aria-label={typeof isLiked === "function" && isLiked(track) ? "Unlike" : "Like"}
                                >
                                  <Heart className={`w-4 h-4 ${typeof isLiked === "function" && isLiked(track) ? "text-pink-400 fill-pink-400" : "text-white/60"}`} />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddToPlaylist(track);
                                  }}
                                  className={`p-1.5 rounded-full transition-all duration-300 ${addedTrackId === track.deezer_id ? "bg-emerald-500/15" : "hover:bg-white/10"}`}
                                  aria-label="Add to playlist"
                                >
                                  {addedTrackId === track.deezer_id ? (
                                    <Check className="w-4 h-4 text-emerald-400" />
                                  ) : (
                                    <ListPlus className="w-4 h-4 text-white/70" />
                                  )}
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="text-center py-12">
                  <ListMusic className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                  <p className="text-[#a0a0a0]">Select or create a playlist to start</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <MusicPlayer
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onPlay={resumeTrack}
        onPause={pauseTrack}
        onNext={nextTrack}
        onPrevious={previousTrack}
        youtubeVideoId={youtubeVideoId}
        isLiked={typeof isLiked === "function" ? isLiked(currentTrack) : false}
        onToggleLike={() => currentTrack && canToggleLike && toggleLike(currentTrack)}
        onAddToPlaylist={() => currentTrack && handleAddToPlaylist(currentTrack)}
        playlistAdded={!!currentTrack && addedTrackId === currentTrack.deezer_id}
      />

      <PlaylistPicker
        isOpen={playlistModalOpen}
        playlists={playlistOptions}
        onClose={() => {
          setPlaylistModalOpen(false);
          setPendingTrack(null);
        }}
        onSelectPlaylist={handleSelectPlaylist}
        onCreatePlaylist={handleCreatePlaylistWithTrack}
      />

      <style jsx>{`
        .marquee-wrap {
          width: 100%;
          overflow: hidden;
        }
        .marquee {
          display: inline-block;
          white-space: nowrap;
          animation: marquee 8s linear infinite;
          padding-right: 24px;
        }
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </div>
  );
}

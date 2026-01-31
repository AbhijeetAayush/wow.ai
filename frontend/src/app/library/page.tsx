"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Heart, ListMusic, Clock, Music, Play, Pause, ChevronRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import MusicPlayer from "@/components/MusicPlayer";
import { api, Track, Playlist, MashupJob, getAuthToken } from "@/lib/api";
import { usePlayer } from "@/contexts/PlayerContext";
import { useRouter } from "next/navigation";
import Link from "next/link";

const LIKED_PREVIEW = 4;
const RECENT_PREVIEW = 10;

export default function LibraryPage() {
  const router = useRouter();
  const { currentTrack, isPlaying, youtubeVideoId, playTrack, pauseTrack, resumeTrack, nextTrack, previousTrack, toggleLike, isLiked } = usePlayer();
  const canToggleLike = typeof toggleLike === "function";
  const [likedTracks, setLikedTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [mashups, setMashups] = useState<MashupJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.push("/");
      return;
    }

    const load = async () => {
      setLoading(true);
      try {
        const [likedRes, playlistsRes, recentRes, mashupRes] = await Promise.all([
          api.getLikedTracks(50, 0),
          api.getPlaylists(50, 0),
          api.getRecentPlays(30, 0),
          api.listMashups(10, 0),
        ]);
        setLikedTracks(likedRes.tracks || []);
        setPlaylists(playlistsRes.playlists || []);
        setRecentTracks(recentRes.tracks || []);
        setMashups((mashupRes.jobs || []).filter((j: MashupJob) => j.output_url));
      } catch (err) {
        console.error("Failed to load library:", err);
        setLikedTracks([]);
        setPlaylists([]);
        setRecentTracks([]);
        setMashups([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [router]);

  const handlePlayTrack = (track: Track) => {
    const isCurrent = currentTrack?.deezer_id === track.deezer_id;
    if (isCurrent && isPlaying) {
      pauseTrack();
    } else {
      playTrack(track);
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
              <Music className="w-6 h-6 text-white/80" />
              <h1 className="text-3xl sm:text-4xl font-light text-white">Your Library</h1>
            </div>
            <p className="text-[#a0a0a0] text-sm sm:text-base">Liked songs, playlists, and recently played</p>
          </motion.div>

          {loading ? (
            <div className="space-y-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl overflow-hidden"
                  style={{
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    minHeight: 160,
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-8">
              {/* Liked Songs */}
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                className="rounded-2xl overflow-hidden"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  backdropFilter: "blur(20px) saturate(200%)",
                  WebkitBackdropFilter: "blur(20px) saturate(200%)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <Heart className="w-5 h-5 text-pink-400/80" />
                    <h2 className="text-xl sm:text-2xl font-light text-white">Liked Songs</h2>
                  </div>
                  <Link
                    href="/liked"
                    className="flex items-center gap-1 text-sm text-white/70 hover:text-white transition-colors"
                  >
                    See all
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="p-4 sm:p-6">
                  {likedTracks.length === 0 ? (
                    <p className="text-[#a0a0a0] text-sm py-4">No liked tracks yet</p>
                  ) : (
                    <>
                      <p className="text-white/60 text-sm mb-4">
                        {likedTracks.length} {likedTracks.length === 1 ? "song" : "songs"}
                      </p>
                      <div className="space-y-2">
                        {likedTracks.slice(0, LIKED_PREVIEW).map((track) => {
                          const isCurrent = currentTrack?.deezer_id === track.deezer_id;
                          return (
                            <button
                              type="button"
                              key={track.deezer_id}
                              onClick={() => handlePlayTrack(track)}
                              className="w-full flex items-center gap-3 rounded-xl px-3 py-2 cursor-pointer transition-colors hover:bg-white/5 text-left"
                            >
                              {track.album_art_url ? (
                                <img
                                  src={track.album_art_url}
                                  alt=""
                                  className="w-12 h-12 rounded-lg object-cover shrink-0"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-lg bg-[#1a1a1a] flex items-center justify-center shrink-0">
                                  <Music className="w-6 h-6 text-[#666666]" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-white font-medium text-sm truncate">{track.track_name}</p>
                                <p className="text-[#a0a0a0] text-xs truncate">{track.artist_name}</p>
                              </div>
                              <span className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shrink-0 pointer-events-none" aria-hidden>
                                {isCurrent && isPlaying ? (
                                  <Pause className="w-5 h-5 text-black" />
                                ) : (
                                  <Play className="w-5 h-5 text-black ml-0.5" fill="black" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </motion.section>

              {/* Mashups */}
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.35 }}
                className="rounded-2xl overflow-hidden"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  backdropFilter: "blur(20px) saturate(200%)",
                  WebkitBackdropFilter: "blur(20px) saturate(200%)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <Music className="w-5 h-5 text-white/80" />
                    <h2 className="text-xl sm:text-2xl font-light text-white">Mashups</h2>
                  </div>
                  <Link
                    href="/mashups"
                    className="flex items-center gap-1 text-sm text-white/70 hover:text-white transition-colors"
                  >
                    Create new
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="p-4 sm:p-6">
                  {mashups.length === 0 ? (
                    <p className="text-[#a0a0a0] text-sm py-4">No mashups yet</p>
                  ) : (
                    <div className="space-y-4">
                      {mashups.map((job) => (
                        <div key={job.id} className="rounded-xl bg-white/5 border border-white/10 p-3">
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-white text-sm">Mashup</div>
                            <div className="text-white/50 text-xs">{job.status}</div>
                          </div>
                          {job.output_url && (
                            <audio controls src={job.output_url} className="w-full">
                              <track kind="captions" />
                            </audio>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.section>

              {/* Playlists */}
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="rounded-2xl overflow-hidden"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  backdropFilter: "blur(20px) saturate(200%)",
                  WebkitBackdropFilter: "blur(20px) saturate(200%)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <ListMusic className="w-5 h-5 text-white/80" />
                    <h2 className="text-xl sm:text-2xl font-light text-white">Playlists</h2>
                  </div>
                  <Link
                    href="/playlists"
                    className="flex items-center gap-1 text-sm text-white/70 hover:text-white transition-colors"
                  >
                    See all
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="p-4 sm:p-6">
                  {playlists.length === 0 ? (
                    <p className="text-[#a0a0a0] text-sm py-4">No playlists yet</p>
                  ) : (
                    <>
                      <p className="text-white/60 text-sm mb-4">
                        {playlists.length} {playlists.length === 1 ? "playlist" : "playlists"}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {playlists.slice(0, 8).map((pl) => (
                          <Link
                            key={pl.id}
                            href="/playlists"
                            className="px-4 py-2.5 rounded-xl text-sm font-medium text-white/90 transition-colors hover:bg-white/10"
                            style={{
                              background: "rgba(255, 255, 255, 0.08)",
                              border: "1px solid rgba(255, 255, 255, 0.1)",
                            }}
                          >
                            {pl.name}
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.section>

              {/* Recently Played */}
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
                className="rounded-2xl overflow-hidden"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  backdropFilter: "blur(20px) saturate(200%)",
                  WebkitBackdropFilter: "blur(20px) saturate(200%)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-white/5">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-white/80" />
                    <h2 className="text-xl sm:text-2xl font-light text-white">Recently Played</h2>
                  </div>
                  <Link
                    href="/dashboard"
                    className="flex items-center gap-1 text-sm text-white/70 hover:text-white transition-colors"
                  >
                    See on dashboard
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="p-4 sm:p-6">
                  {recentTracks.length === 0 ? (
                    <p className="text-[#a0a0a0] text-sm py-4">No recent plays</p>
                  ) : (
                    <div className="space-y-2">
                      {recentTracks.slice(0, RECENT_PREVIEW).map((track) => {
                        const isCurrent = currentTrack?.deezer_id === track.deezer_id;
                        return (
                          <button
                            type="button"
                            key={track.deezer_id}
                            onClick={() => handlePlayTrack(track)}
                            className="w-full flex items-center gap-3 rounded-xl px-3 py-2 cursor-pointer transition-colors hover:bg-white/5 text-left"
                          >
                            {track.album_art_url ? (
                              <img
                                src={track.album_art_url}
                                alt=""
                                className="w-12 h-12 rounded-lg object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-[#1a1a1a] flex items-center justify-center shrink-0">
                                <Music className="w-6 h-6 text-[#666666]" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-white font-medium text-sm truncate">{track.track_name}</p>
                              <p className="text-[#a0a0a0] text-xs truncate">{track.artist_name}</p>
                            </div>
                            <span className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shrink-0 pointer-events-none" aria-hidden>
                              {isCurrent && isPlaying ? (
                                <Pause className="w-5 h-5 text-black" />
                              ) : (
                                <Play className="w-5 h-5 text-black ml-0.5" fill="black" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.section>
            </div>
          )}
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
      />
    </div>
  );
}

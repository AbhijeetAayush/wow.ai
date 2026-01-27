"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Search, Music, Heart, ListMusic, Clock, TrendingUp, Play, ChevronLeft, ChevronRight } from "lucide-react";
import { getAuthToken, removeAuthToken, api, Track, Playlist } from "@/lib/api";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import MusicPlayer from "@/components/MusicPlayer";
import { usePlayer } from "@/contexts/PlayerContext";
import PlaylistPicker from "@/components/PlaylistPicker";

interface UserData {
  email: string;
  name?: string;
  user_id: string;
}

export default function Dashboard() {
  const router = useRouter();
  const { currentTrack, isPlaying, youtubeVideoId, playTrack, pauseTrack, resumeTrack, nextTrack, previousTrack, toggleLike, isLiked } = usePlayer();
  const canToggleLike = typeof toggleLike === "function";
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [recentPage, setRecentPage] = useState(0);
  const [topTracks, setTopTracks] = useState<Track[]>([]);
  const [recommended, setRecommended] = useState<Track[]>([]);
  const [topSlide, setTopSlide] = useState(0);
  const [recSlide, setRecSlide] = useState(0);
  const [preferences, setPreferences] = useState<{ languages?: string[]; artists?: string[] } | null>(null);
  const [loadingSections, setLoadingSections] = useState({
    recent: true,
    top: true,
    recommended: true,
  });
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [playlistOptions, setPlaylistOptions] = useState<Playlist[]>([]);
  const [pendingTrack, setPendingTrack] = useState<Track | null>(null);
  const [addedTrackId, setAddedTrackId] = useState<string | null>(null);
  const addedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const loadDashboard = async () => {
      const token = getAuthToken();
      if (!token) {
        router.push("/");
        return;
      }

      try {
        const userData = await api.verifyToken(token);
        setUser({
          email: userData.email,
          user_id: userData.user_id,
          name: userData.name,
        });

        // Check if onboarding is complete
        try {
          const profile = await api.getUserProfile();
          const userPreferences = profile.profile?.preferences || {};
          const onboardingComplete = userPreferences.onboarding_complete;

          console.log("Profile loaded:", { profile, preferences: userPreferences, onboardingComplete });

          if (!onboardingComplete) {
            console.log("Onboarding not complete, redirecting to /onboarding");
            router.push("/onboarding");
            return;
          }

          // Store preferences for use in UI
          setPreferences(userPreferences);
          
          // Prefer profile name when available
          if (profile.name) {
            setUser(prev => prev ? { ...prev, name: profile.name } : prev);
          }

          // Load recent plays
          try {
            const recentData = await api.getRecentPlays(30, 0);
            setRecentTracks(recentData.tracks || []);
          } catch (err) {
            console.error("Failed to load recent plays:", err);
          } finally {
            setLoadingSections(prev => ({ ...prev, recent: false }));
          }


          // Load Top Tracks (from onboarding preferences) and Recommended (from history + mood + language)
          const languages = userPreferences.languages || [];
          const artists = userPreferences.artists || [];

          const loadTop = async () => {
            if (languages.length > 0 || artists.length > 0) {
              try {
                const personalizedData = await api.getPersonalizedTracks(languages, artists, 60);
                const tracks = personalizedData.tracks || [];
                if (tracks.length > 0) {
                  const artistTracks = tracks.filter(track =>
                    artists.some(artist =>
                      track.artist_name?.toLowerCase().includes(artist.toLowerCase()) ||
                      artist.toLowerCase().includes(track.artist_name?.toLowerCase() || "")
                    )
                  );
                  setTopTracks(artistTracks.slice(0, 12));
                }
              } catch (err) {
                console.error("Failed to load personalized tracks:", err);
              }
            }
          };
          const loadRecommended = async () => {
            try {
              const recData = await api.getRecommendations(12);
              setRecommended((recData.tracks || []).slice(0, 12));
            } catch (err) {
              console.error("Failed to load recommendations:", err);
              setRecommended([]);
            }
          };
          await Promise.all([loadTop(), loadRecommended()]);
          setLoadingSections(prev => ({ ...prev, top: false, recommended: false }));
          setIsLoading(false);
        } catch (profileErr) {
          // If profile doesn't exist or there's an error, redirect to onboarding
          console.log("Profile not found or error loading profile, redirecting to onboarding:", profileErr);
          router.push("/onboarding");
          return;
        }
      } catch (err) {
        // Only redirect to login if token verification fails
        console.error("Token verification failed:", err);
        removeAuthToken();
        router.push("/");
      }
    };

    loadDashboard();
  }, [router]);


  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const LoadingCard = () => (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="relative aspect-square rounded-xl overflow-hidden"
      style={{
        background: "rgba(255, 255, 255, 0.03)",
        backdropFilter: "blur(20px) saturate(200%)",
        WebkitBackdropFilter: "blur(20px) saturate(200%)",
        border: "1px solid rgba(255, 255, 255, 0.08)",
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent" />
      <div 
        className="absolute inset-0"
        style={{ 
          background: "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent)",
          animation: "shimmer 2s infinite",
        }}
      />
    </motion.div>
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d]">
        <div className="relative z-10 px-4 sm:px-6 md:px-8 lg:px-12 py-6 sm:py-8">
          <div className="max-w-7xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8"
            >
              <div className="h-16 bg-white/5 rounded-2xl mb-6" style={{
                backdropFilter: "blur(20px)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
              }} />
            </motion.div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-8">
              {Array.from({ length: 12 }).map((_, i) => (
                <LoadingCard key={i} />
              ))}
            </div>
          </div>
        </div>
        <style jsx>{`
          @keyframes shimmer {
            0% {
              transform: translateX(-100%);
            }
            100% {
              transform: translateX(100%);
            }
          }
        `}</style>
      </div>
    );
  }

  const recentPageSize = 6;
  const recentPageCount = Math.ceil(recentTracks.length / recentPageSize);
  const recentPageStart = recentPage * recentPageSize;
  const recentPageItems = recentTracks.slice(recentPageStart, recentPageStart + recentPageSize);

  const handleRecentPrev = () => {
    setRecentPage((prev) => Math.max(0, prev - 1));
  };

  const handleRecentNext = () => {
    if (recentPageCount === 0) {
      return;
    }
    setRecentPage((prev) => Math.min(recentPageCount - 1, prev + 1));
  };

  const handlePlayTrack = (track: Track) => {
    playTrack(track);
    setRecentTracks((prev) => {
      const filtered = prev.filter((t) => t.deezer_id !== track.deezer_id);
      return [track, ...filtered];
    });
    setRecentPage(0);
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
      setPlaylistOptions([]);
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

  const handleCreatePlaylist = async (name: string) => {
    if (!pendingTrack) return;
    try {
      const response = await api.createPlaylist(name);
      await api.addTrackToPlaylist(response.playlist.id, pendingTrack);
      if (addedTimeoutRef.current) {
        clearTimeout(addedTimeoutRef.current);
      }
      setAddedTrackId(pendingTrack.deezer_id);
      addedTimeoutRef.current = setTimeout(() => setAddedTrackId(null), 1500);
      setPlaylistOptions((prev) => [response.playlist, ...prev.filter((p) => p.id !== response.playlist.id)]);
      setPlaylistModalOpen(false);
      setPendingTrack(null);
    } catch (err) {
      console.error("Failed to create playlist:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d]">
      {/* Navbar */}
      <Navbar />

      {/* Premium animated gradient overlay */}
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

      {/* Main Content */}
      <div className="relative z-10 px-4 sm:px-6 md:px-8 lg:px-12 pt-24 sm:pt-28 pb-6 sm:pb-8">
        <div className="max-w-7xl mx-auto">
          {/* Premium Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-8"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <h1 className="text-4xl sm:text-5xl md:text-6xl font-extralight text-white mb-2">
                  Good {new Date().getHours() < 12 ? "Morning" : new Date().getHours() < 18 ? "Afternoon" : "Evening"}
                </h1>
                <p className="text-[#a0a0a0] text-sm sm:text-base">
                  {user?.name || user?.email || "Welcome back"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Link href="/search">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="p-3 rounded-xl transition-all duration-300"
                    style={{
                      background: "rgba(255, 255, 255, 0.08)",
                      backdropFilter: "blur(20px) saturate(200%)",
                      WebkitBackdropFilter: "blur(20px) saturate(200%)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                    }}
                  >
                    <Search className="w-5 h-5 text-white" />
                  </motion.button>
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Quick Access Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8"
          >
            {[
              { icon: Search, label: "Search", href: "/search", color: "from-blue-500/20 to-purple-500/20" },
              { icon: Music, label: "Library", href: "/library", color: "from-purple-500/20 to-pink-500/20" },
              { icon: Heart, label: "Liked", href: "/liked", color: "from-pink-500/20 to-red-500/20" },
              { icon: ListMusic, label: "My Playlists", href: "/playlists", color: "from-orange-500/20 to-yellow-500/20" },
            ].map((item, index) => (
              <Link key={item.label} href={item.href}>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, delay: 0.1 + index * 0.05 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="relative p-6 rounded-2xl overflow-hidden cursor-pointer group"
                  style={{
                    background: "rgba(255, 255, 255, 0.05)",
                    backdropFilter: "blur(20px) saturate(200%)",
                    WebkitBackdropFilter: "blur(20px) saturate(200%)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                  }}
                >
                  <div className={`absolute inset-0 bg-gradient-to-br ${item.color} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                  <item.icon className="w-8 h-8 text-white mb-3 relative z-10" />
                  <p className="text-white font-medium text-sm relative z-10">{item.label}</p>
                </motion.div>
              </Link>
            ))}
          </motion.div>

          {/* Recently Played Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mb-8"
          >
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-white/80" />
                <h2 className="text-2xl sm:text-3xl font-light text-white">Recently Played</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleRecentPrev}
                  disabled={recentPage === 0}
                  className="p-2 rounded-full hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Previous recent tracks"
                >
                  <ChevronLeft className="w-4 h-4 text-white" />
                </button>
                <button
                  onClick={handleRecentNext}
                  disabled={recentPageCount <= 1 || recentPage >= recentPageCount - 1}
                  className="p-2 rounded-full hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Next recent tracks"
                >
                  <ChevronRight className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {loadingSections.recent
                ? Array.from({ length: 6 }).map((_, i) => <LoadingCard key={i} />)
                : recentPageItems.length > 0
                ? recentPageItems.map((track, index) => (
                    <motion.div
                      key={track.deezer_id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.05 }}
                      whileHover={{ y: -4 }}
                      className="group cursor-pointer"
                      onClick={() => handlePlayTrack(track)}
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
                                handlePlayTrack(track);
                            }}
                            className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Play className="w-6 h-6 text-black ml-1" fill="black" />
                          </motion.button>
                        </div>
                      </div>
                      <h3 className="text-white font-semibold text-sm truncate mb-1">{track.track_name}</h3>
                      <p className="text-[#a0a0a0] text-xs truncate">{track.artist_name}</p>
                    </motion.div>
                  ))
                : (
                    <div className="col-span-full text-center py-12">
                      <Music className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                      <p className="text-[#a0a0a0]">No recent tracks</p>
                      <Link href="/search">
                        <button className="mt-4 px-6 py-2 rounded-xl text-white text-sm font-medium transition-all duration-300"
                          style={{
                            background: "rgba(255, 255, 255, 0.1)",
                            backdropFilter: "blur(20px)",
                            border: "1px solid rgba(255, 255, 255, 0.2)",
                          }}
                        >
                          Start Searching
                        </button>
                      </Link>
                    </div>
                  )}
            </div>
          </motion.div>


          {/* Top Tracks Section - From Selected Artists */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mb-8"
          >
            {/* Carousel for phones/tablets: 4 at a time + left/right sliders */}
            <div className="lg:hidden">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-5 h-5 text-white/80" />
                  <h2 className="text-2xl sm:text-3xl font-light text-white">Top Tracks</h2>
                  {preferences?.artists && preferences.artists.length > 0 && (
                    <span className="text-sm text-white/60">from your artists</span>
                  )}
                </div>
                {topTracks.length > 4 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setTopSlide((p) => Math.max(0, p - 1))}
                      disabled={topSlide === 0}
                      className="p-2 rounded-full hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Previous top tracks"
                    >
                      <ChevronLeft className="w-4 h-4 text-white" />
                    </button>
                    <button
                      onClick={() => setTopSlide((p) => Math.min(Math.ceil(topTracks.length / 4) - 1, p + 1))}
                      disabled={topSlide >= Math.ceil(topTracks.length / 4) - 1}
                      className="p-2 rounded-full hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Next top tracks"
                    >
                      <ChevronRight className="w-4 h-4 text-white" />
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                {loadingSections.top
                  ? Array.from({ length: 4 }).map((_, i) => <LoadingCard key={i} />)
                  : topTracks.length > 0
                  ? topTracks.slice(topSlide * 4, topSlide * 4 + 4).map((track, index) => (
                      <motion.div
                        key={track.deezer_id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.05 }}
                        whileHover={{ y: -4 }}
                        className="group cursor-pointer min-w-0"
                        onClick={() => handlePlayTrack(track)}
                      >
                        <div className="relative aspect-square mb-2 sm:mb-3 rounded-xl overflow-hidden">
                          {track.album_art_url ? (
                            <img
                              src={track.album_art_url}
                              alt={track.track_name}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#1a1a1a]">
                              <Music className="w-8 h-8 sm:w-12 sm:h-12 text-[#666666]" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePlayTrack(track);
                              }}
                              className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Play className="w-5 h-5 sm:w-6 sm:h-6 text-black ml-0.5 sm:ml-1" fill="black" />
                            </motion.button>
                          </div>
                        </div>
                        <h3 className="text-white font-semibold text-xs sm:text-sm truncate mb-0.5 sm:mb-1">{track.track_name}</h3>
                        <p className="text-[#a0a0a0] text-[10px] sm:text-xs truncate">{track.artist_name}</p>
                      </motion.div>
                    ))
                  : (
                      <div className="col-span-2 sm:col-span-4 text-center py-12">
                        <TrendingUp className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                        <p className="text-[#a0a0a0]">No top tracks yet</p>
                      </div>
                    )}
              </div>
            </div>
            {/* Full grid for desktop */}
            <div className="hidden lg:block">
              <div className="flex items-center gap-3 mb-6">
                <TrendingUp className="w-5 h-5 text-white/80" />
                <h2 className="text-2xl sm:text-3xl font-light text-white">Top Tracks</h2>
                {preferences?.artists && preferences.artists.length > 0 && (
                  <span className="text-sm text-white/60">from your artists</span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {loadingSections.top
                  ? Array.from({ length: 6 }).map((_, i) => <LoadingCard key={i} />)
                  : topTracks.length > 0
                  ? topTracks.map((track, index) => (
                      <motion.div
                        key={track.deezer_id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.05 }}
                        whileHover={{ y: -4 }}
                        className="group cursor-pointer"
                        onClick={() => handlePlayTrack(track)}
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
                                handlePlayTrack(track);
                              }}
                              className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Play className="w-6 h-6 text-black ml-1" fill="black" />
                            </motion.button>
                          </div>
                        </div>
                        <h3 className="text-white font-semibold text-sm truncate mb-1">{track.track_name}</h3>
                        <p className="text-[#a0a0a0] text-xs truncate">{track.artist_name}</p>
                      </motion.div>
                    ))
                  : (
                      <div className="col-span-full text-center py-12">
                        <TrendingUp className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                        <p className="text-[#a0a0a0]">No top tracks yet</p>
                      </div>
                    )}
              </div>
            </div>
          </motion.div>

          {/* Recommended For You Section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mb-8"
          >
            {/* Carousel for phones/tablets: 4 at a time + left/right sliders */}
            <div className="lg:hidden">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <Heart className="w-5 h-5 text-white/80" />
                  <h2 className="text-2xl sm:text-3xl font-light text-white">Recommended For You</h2>
                  {user && preferences?.languages && preferences.languages.length > 0 && (
                    <span className="text-sm text-white/60">based on your preferences</span>
                  )}
                </div>
                {recommended.length > 4 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setRecSlide((p) => Math.max(0, p - 1))}
                      disabled={recSlide === 0}
                      className="p-2 rounded-full hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Previous recommendations"
                    >
                      <ChevronLeft className="w-4 h-4 text-white" />
                    </button>
                    <button
                      onClick={() => setRecSlide((p) => Math.min(Math.ceil(recommended.length / 4) - 1, p + 1))}
                      disabled={recSlide >= Math.ceil(recommended.length / 4) - 1}
                      className="p-2 rounded-full hover:bg-white/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Next recommendations"
                    >
                      <ChevronRight className="w-4 h-4 text-white" />
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                {loadingSections.recommended
                  ? Array.from({ length: 4 }).map((_, i) => <LoadingCard key={i} />)
                  : recommended.length > 0
                  ? recommended.slice(recSlide * 4, recSlide * 4 + 4).map((track, index) => (
                      <motion.div
                        key={track.deezer_id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.05 }}
                        whileHover={{ y: -4 }}
                        className="group cursor-pointer min-w-0"
                        onClick={() => handlePlayTrack(track)}
                      >
                        <div className="relative aspect-square mb-2 sm:mb-3 rounded-xl overflow-hidden">
                          {track.album_art_url ? (
                            <img
                              src={track.album_art_url}
                              alt={track.track_name}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#1a1a1a]">
                              <Music className="w-8 h-8 sm:w-12 sm:h-12 text-[#666666]" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePlayTrack(track);
                              }}
                              className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Play className="w-5 h-5 sm:w-6 sm:h-6 text-black ml-0.5 sm:ml-1" fill="black" />
                            </motion.button>
                          </div>
                        </div>
                        <h3 className="text-white font-semibold text-xs sm:text-sm truncate mb-0.5 sm:mb-1">{track.track_name}</h3>
                        <p className="text-[#a0a0a0] text-[10px] sm:text-xs truncate">{track.artist_name}</p>
                      </motion.div>
                    ))
                  : (
                      <div className="col-span-2 sm:col-span-4">
                        <div
                          className="p-8 rounded-2xl text-center"
                          style={{
                            background: "rgba(255, 255, 255, 0.03)",
                            backdropFilter: "blur(20px) saturate(200%)",
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                          }}
                        >
                          <Heart className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                          <p className="text-[#a0a0a0] mb-2">Discover new music</p>
                          <Link href="/search">
                            <button className="mt-4 px-6 py-2 rounded-xl text-white text-sm font-medium transition-all duration-300"
                              style={{
                                background: "rgba(255, 255, 255, 0.1)",
                                backdropFilter: "blur(20px)",
                                border: "1px solid rgba(255, 255, 255, 0.2)",
                              }}
                            >
                              Explore
                            </button>
                          </Link>
                        </div>
                      </div>
                    )}
              </div>
            </div>
            {/* Full grid for desktop */}
            <div className="hidden lg:block">
              <div className="flex items-center gap-3 mb-6">
                <Heart className="w-5 h-5 text-white/80" />
                <h2 className="text-2xl sm:text-3xl font-light text-white">Recommended For You</h2>
                {user && preferences?.languages && preferences.languages.length > 0 && (
                  <span className="text-sm text-white/60">based on your preferences</span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {loadingSections.recommended
                  ? Array.from({ length: 6 }).map((_, i) => <LoadingCard key={i} />)
                  : recommended.length > 0
                  ? recommended.map((track, index) => (
                      <motion.div
                        key={track.deezer_id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.05 }}
                        whileHover={{ y: -4 }}
                        className="group cursor-pointer"
                        onClick={() => handlePlayTrack(track)}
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
                                handlePlayTrack(track);
                              }}
                              className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Play className="w-6 h-6 text-black ml-1" fill="black" />
                            </motion.button>
                          </div>
                        </div>
                        <h3 className="text-white font-semibold text-sm truncate mb-1">{track.track_name}</h3>
                        <p className="text-[#a0a0a0] text-xs truncate">{track.artist_name}</p>
                      </motion.div>
                    ))
                  : (
                      <div className="col-span-full">
                        <div
                          className="p-8 rounded-2xl text-center"
                          style={{
                            background: "rgba(255, 255, 255, 0.03)",
                            backdropFilter: "blur(20px) saturate(200%)",
                            border: "1px solid rgba(255, 255, 255, 0.08)",
                          }}
                        >
                          <Heart className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                          <p className="text-[#a0a0a0] mb-2">Discover new music</p>
                          <Link href="/search">
                            <button className="mt-4 px-6 py-2 rounded-xl text-white text-sm font-medium transition-all duration-300"
                              style={{
                                background: "rgba(255, 255, 255, 0.1)",
                                backdropFilter: "blur(20px)",
                                border: "1px solid rgba(255, 255, 255, 0.2)",
                              }}
                            >
                              Explore
                            </button>
                          </Link>
                        </div>
                      </div>
                    )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <style jsx>{`
        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
      `}</style>
      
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
        onCreatePlaylist={handleCreatePlaylist}
      />
    </div>
  );
}

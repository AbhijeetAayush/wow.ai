"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Search, Music, Play } from "lucide-react";
import { api, Track } from "@/lib/api";
import Navbar from "@/components/Navbar";
import MusicPlayer from "@/components/MusicPlayer";
import { usePlayer } from "@/contexts/PlayerContext";

export default function SearchPage() {
  const { currentTrack, isPlaying, youtubeVideoId, playTrack, pauseTrack, resumeTrack, nextTrack, previousTrack, addToQueue, toggleLike, isLiked } = usePlayer();
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setTracks([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await api.searchTracks(searchQuery, 20);
      setTracks(response.tracks || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
      setTracks([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(query);
    }, 500);

    return () => clearTimeout(timer);
  }, [query, performSearch]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a0a] via-[#121212] to-[#0d0d0d]">
      <Navbar />
      <div className="px-4 sm:px-6 md:px-8 lg:px-12 pt-24 sm:pt-28 pb-6 sm:pb-8">
        <div className="max-w-7xl mx-auto">
          {/* Search Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-8"
          >
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-white mb-2">
              Search
            </h1>
            <p className="text-[#a0a0a0] text-sm sm:text-base">
              Find any song in the world
            </p>
          </motion.div>

        {/* Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="mb-8"
        >
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#999999] w-5 h-5" />
            <input
              type="text"
              placeholder="What do you want to listen to?"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 bg-[#1a1a1a] border border-[#333333] rounded-xl text-white placeholder:text-[#666666] focus:outline-none focus:border-white/30 focus:bg-[#1f1f1f] transition-all duration-300 text-base sm:text-lg"
            />
            {isLoading && (
              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              </div>
            )}
          </div>
        </motion.div>

        {/* Error Message */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm"
          >
            {error}
          </motion.div>
        )}

        {/* Results */}
        {query && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          >
            {tracks.length > 0 ? (
              <>
                <h2 className="text-xl sm:text-2xl font-semibold text-white mb-6">
                  Results
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-6">
                  {tracks.map((track, index) => (
                    <motion.div
                      key={track.deezer_id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.05 }}
                      className="group cursor-pointer"
                      onClick={() => {
                        addToQueue(tracks);
                        playTrack(track);
                      }}
                    >
                      <div className="relative aspect-square mb-3 rounded-lg overflow-hidden bg-[#1a1a1a]">
                        {track.album_art_url ? (
                          <img
                            src={track.album_art_url}
                            alt={track.track_name}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Music className="w-12 h-12 text-[#666666]" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Play className="w-6 h-6 text-black ml-1" fill="black" />
                          </motion.button>
                        </div>
                      </div>
                      <h3 className="text-white font-semibold text-sm sm:text-base truncate mb-1 group-hover:text-white/80 transition-colors">
                        {track.track_name}
                      </h3>
                      <p className="text-[#a0a0a0] text-xs sm:text-sm truncate">
                        {track.artist_name}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </>
            ) : !isLoading && query.trim() ? (
              <div className="text-center py-12">
                <Music className="w-16 h-16 text-[#666666] mx-auto mb-4" />
                <p className="text-[#a0a0a0] text-lg">No results found</p>
                <p className="text-[#666666] text-sm mt-2">
                  Try searching for a different song or artist
                </p>
              </div>
            ) : null}
          </motion.div>
        )}

        {/* Empty State */}
        {!query && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20"
          >
            <Search className="w-20 h-20 text-[#666666] mx-auto mb-6" />
            <p className="text-[#a0a0a0] text-xl mb-2">Start searching</p>
            <p className="text-[#666666] text-sm">
              Find your favorite songs, artists, and albums
            </p>
          </motion.div>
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
        isLiked={isLiked(currentTrack)}
        onToggleLike={() => currentTrack && toggleLike(currentTrack)}
      />
    </div>
  );
}

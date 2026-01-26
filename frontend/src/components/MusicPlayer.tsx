"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { Track } from "@/lib/api";

interface MusicPlayerProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  youtubeVideoId: string | null;
}

export default function MusicPlayer({
  currentTrack,
  isPlaying,
  onPlay,
  onPause,
  onNext,
  onPrevious,
  youtubeVideoId,
}: MusicPlayerProps) {
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const playerRef = useRef<any>(null);
  const apiReadyRef = useRef(false);

  // Load YouTube IFrame API once
  useEffect(() => {
    if (typeof window === "undefined" || window.YT) {
      apiReadyRef.current = true;
      return;
    }

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScriptTag = document.getElementsByTagName("script")[0];
    firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

      window.onYouTubeIframeAPIReady = () => {
      apiReadyRef.current = true;
      if (youtubeVideoId && !playerRef.current) {
        // Initialize will be called by the useEffect when youtubeVideoId changes
      }
    };
  }, []);

  const initializePlayer = useCallback(() => {
    if (!window.YT || !window.YT.Player || !youtubeVideoId) return;

    // Destroy existing player if any
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch (e) {
        console.error("Error destroying player:", e);
      }
    }

    try {
      playerRef.current = new window.YT.Player("youtube-player", {
        height: "0",
        width: "0",
        videoId: youtubeVideoId,
        playerVars: {
          autoplay: isPlaying ? 1 : 0,
          controls: 0,
          disablekb: 1,
          enablejsapi: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: (event: any) => {
            console.log("YouTube player ready");
            try {
              const dur = event.target.getDuration();
              setDuration(dur);
              if (isPlaying) {
                event.target.playVideo();
              }
            } catch (e) {
              console.error("Error in onReady:", e);
            }
          },
          onStateChange: (event: any) => {
            try {
              if (event.data === window.YT.PlayerState.PLAYING) {
                onPlay();
              } else if (event.data === window.YT.PlayerState.PAUSED) {
                onPause();
              } else if (event.data === window.YT.PlayerState.ENDED) {
                onNext();
              }
            } catch (e) {
              console.error("Error in onStateChange:", e);
            }
          },
          onError: (event: any) => {
            console.error("YouTube player error:", event.data);
          },
        },
      });
    } catch (e) {
      console.error("Error initializing YouTube player:", e);
    }
  }, [youtubeVideoId, isPlaying, onPlay, onPause, onNext]);

  // Initialize or update player when video ID changes
  useEffect(() => {
    if (!youtubeVideoId) {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
          playerRef.current = null;
        } catch (e) {
          console.error("Error destroying player:", e);
        }
      }
      return;
    }

    if (apiReadyRef.current && window.YT && window.YT.Player) {
      if (playerRef.current) {
        // If player exists, load new video
        try {
          playerRef.current.loadVideoById(youtubeVideoId);
          if (isPlaying) {
            setTimeout(() => {
              if (playerRef.current) {
                playerRef.current.playVideo();
              }
            }, 500);
          }
        } catch (e) {
          console.error("Error loading video:", e);
          // If load fails, reinitialize
          initializePlayer();
        }
      } else {
        // Initialize new player
        initializePlayer();
      }
    } else if (apiReadyRef.current) {
      // API ready but player not initialized, wait a bit and try again
      setTimeout(() => {
        if (window.YT && window.YT.Player) {
          initializePlayer();
        }
      }, 100);
    }
  }, [youtubeVideoId, isPlaying, initializePlayer]);

  useEffect(() => {
    if (playerRef.current && youtubeVideoId) {
      try {
        if (isPlaying) {
          playerRef.current.playVideo();
        } else {
          playerRef.current.pauseVideo();
        }
      } catch (e) {
        console.error("Error controlling playback:", e);
      }
    }
  }, [isPlaying, youtubeVideoId]);

  useEffect(() => {
    if (playerRef.current) {
      try {
        playerRef.current.setVolume(isMuted ? 0 : volume);
      } catch (e) {
        console.error("Error setting volume:", e);
      }
    }
  }, [volume, isMuted]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (playerRef.current && isPlaying) {
        try {
          const time = playerRef.current.getCurrentTime();
          if (time && !isNaN(time)) {
            setCurrentTime(time);
          }
        } catch (e) {
          // Player might not be ready yet
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (playerRef.current && duration) {
      try {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const percent = x / rect.width;
        const newTime = percent * duration;
        playerRef.current.seekTo(newTime, true);
        setCurrentTime(newTime);
      } catch (err) {
        console.error("Error seeking:", err);
      }
    }
  };

  if (!currentTrack) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-0 left-0 right-0 z-50"
        style={{
          background: "rgba(10, 10, 10, 0.9)",
          backdropFilter: "blur(20px) saturate(200%)",
          WebkitBackdropFilter: "blur(20px) saturate(200%)",
          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <div className="px-4 sm:px-6 md:px-8 lg:px-12 py-4">
          <div className="max-w-7xl mx-auto flex items-center gap-4 sm:gap-6">
            {/* Track Info */}
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {currentTrack.album_art_url && (
                <img
                  src={currentTrack.album_art_url}
                  alt={currentTrack.track_name}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <h4 className="text-white font-medium text-sm sm:text-base truncate">
                  {currentTrack.track_name}
                </h4>
                <p className="text-[#a0a0a0] text-xs sm:text-sm truncate">
                  {currentTrack.artist_name}
                </p>
              </div>
            </div>

            {/* Player Controls */}
            <div className="flex flex-col items-center gap-2 flex-1">
              <div className="flex items-center gap-2 sm:gap-4">
                <button
                  onClick={onPrevious}
                  className="p-2 rounded-full hover:bg-white/10 transition-colors"
                  aria-label="Previous"
                >
                  <SkipBack className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </button>
                <button
                  onClick={isPlaying ? onPause : onPlay}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white flex items-center justify-center hover:scale-105 transition-transform"
                  aria-label={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? (
                    <Pause className="w-6 h-6 sm:w-7 sm:h-7 text-black ml-0.5" fill="black" />
                  ) : (
                    <Play className="w-6 h-6 sm:w-7 sm:h-7 text-black ml-1" fill="black" />
                  )}
                </button>
                <button
                  onClick={onNext}
                  className="p-2 rounded-full hover:bg-white/10 transition-colors"
                  aria-label="Next"
                >
                  <SkipForward className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </button>
              </div>

              {/* Progress Bar */}
              <div className="w-full max-w-md flex items-center gap-2">
                <span className="text-[#a0a0a0] text-xs w-10 text-right">
                  {formatTime(currentTime)}
                </span>
                <div
                  className="flex-1 h-1 bg-white/20 rounded-full cursor-pointer group"
                  onClick={handleSeek}
                >
                  <div
                    className="h-full bg-white rounded-full transition-all"
                    style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
                  />
                </div>
                <span className="text-[#a0a0a0] text-xs w-10">
                  {formatTime(duration)}
                </span>
              </div>
            </div>

            {/* Volume Control */}
            <div className="hidden sm:flex items-center gap-2 flex-1 justify-end">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="p-2 rounded-full hover:bg-white/10 transition-colors"
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                ) : (
                  <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                )}
              </button>
              <div className="w-24 h-1 bg-white/20 rounded-full cursor-pointer group">
                <div
                  className="h-full bg-white rounded-full transition-all"
                  style={{ width: `${isMuted ? 0 : volume}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Hidden YouTube Player */}
        <div id="youtube-player" className="hidden" />
      </motion.div>
    </AnimatePresence>
  );
}

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

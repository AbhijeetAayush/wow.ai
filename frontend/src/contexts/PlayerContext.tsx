"use client";

import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { Track } from "@/lib/api";
import { api } from "@/lib/api";

interface PlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  youtubeVideoId: string | null;
  queue: Track[];
  likedIds: Set<string>;
  playTrack: (track: Track) => Promise<void>;
  pauseTrack: () => void;
  resumeTrack: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  addToQueue: (tracks: Track[]) => void;
  toggleLike: (track: Track) => Promise<void>;
  isLiked: (track: Track | null) => boolean;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const loadLiked = async () => {
      try {
        const response = await api.getLikedTracks(200, 0);
        const ids = new Set((response.tracks || []).map(t => t.deezer_id));
        setLikedIds(ids);
      } catch (err) {
        // ignore load errors for now
      }
    };
    loadLiked();
  }, []);

  const playTrack = async (track: Track) => {
    try {
      console.log("playTrack called with:", track);
      setCurrentTrack(track);
      setIsPlaying(false);
      setYoutubeVideoId(null); // Clear previous video
      
      // Get YouTube video ID
      console.log("Fetching playback URL for:", track.track_name, "by", track.artist_name);
      const response = await api.getPlaybackUrl(track.track_name, track.artist_name);
      console.log("Playback URL response:", response);
      if (response && response.video_id) {
        console.log("Setting YouTube video ID:", response.video_id);
        setYoutubeVideoId(response.video_id);
        // Save to recent plays without blocking playback
        api.addRecentPlay(track).catch((err) => {
          console.error("Failed to save recent play:", err);
        });
        // Wait a bit for player to initialize before playing
        setTimeout(() => {
          console.log("Setting isPlaying to true");
          setIsPlaying(true);
        }, 1000);
      } else {
        console.error("No video ID returned from API. Response:", response);
        alert("No video found for this track. Please try another song.");
      }
    } catch (error) {
      console.error("Failed to get playback URL:", error);
      alert("Failed to load track. Please try again.");
    }
  };

  const pauseTrack = () => {
    setIsPlaying(false);
  };

  const resumeTrack = () => {
    setIsPlaying(true);
  };

  const nextTrack = () => {
    if (queue.length > 0 && currentIndex < queue.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      playTrack(queue[nextIndex]);
    }
  };

  const previousTrack = () => {
    if (queue.length > 0 && currentIndex > 0) {
      const prevIndex = currentIndex - 1;
      setCurrentIndex(prevIndex);
      playTrack(queue[prevIndex]);
    }
  };

  const addToQueue = (tracks: Track[]) => {
    setQueue(tracks);
    // Find the index of the current track in the new queue
    if (currentTrack && tracks.length > 0) {
      const index = tracks.findIndex(t => t.deezer_id === currentTrack.deezer_id);
      if (index !== -1) {
        setCurrentIndex(index);
      } else if (currentIndex === -1) {
        setCurrentIndex(0);
      }
    } else if (tracks.length > 0 && currentIndex === -1) {
      setCurrentIndex(0);
    }
  };

  const toggleLike = async (track: Track) => {
    if (!track?.deezer_id) return;
    const isAlreadyLiked = likedIds.has(track.deezer_id);
    try {
      if (isAlreadyLiked) {
        await api.removeLikedTrack(track.deezer_id);
        setLikedIds(prev => {
          const next = new Set(prev);
          next.delete(track.deezer_id);
          return next;
        });
      } else {
        await api.addLikedTrack(track);
        setLikedIds(prev => new Set(prev).add(track.deezer_id));
      }
    } catch (err) {
      console.error("Failed to toggle like:", err);
    }
  };

  const isLiked = (track: Track | null) => {
    if (!track?.deezer_id) return false;
    return likedIds.has(track.deezer_id);
  };

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        youtubeVideoId,
        queue,
        likedIds,
        playTrack,
        pauseTrack,
        resumeTrack,
        nextTrack,
        previousTrack,
        addToQueue,
        toggleLike,
        isLiked,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (context === undefined) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return context;
}

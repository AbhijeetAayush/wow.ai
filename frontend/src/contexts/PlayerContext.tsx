"use client";

import { createContext, useContext, useState, ReactNode } from "react";
import { Track } from "@/lib/api";
import { api } from "@/lib/api";

interface PlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  youtubeVideoId: string | null;
  queue: Track[];
  playTrack: (track: Track) => Promise<void>;
  pauseTrack: () => void;
  resumeTrack: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  addToQueue: (tracks: Track[]) => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);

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

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        youtubeVideoId,
        queue,
        playTrack,
        pauseTrack,
        resumeTrack,
        nextTrack,
        previousTrack,
        addToQueue,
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

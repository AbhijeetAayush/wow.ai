"""
Search service implementing multi-API integration.
Uses Deezer for core search, with support for Last.fm, TheAudioDB, and YouTube.
"""

import httpx
from typing import List, Dict, Any, Optional
from core.config import get_config
from core.cache import get_cache
from core.exceptions import DatabaseError


class DeezerService:
    """
    Service for interacting with Deezer API.
    Handles track search and metadata retrieval.
    """
    def __init__(self):
        self.cache = get_cache()
        self.base_url = "https://api.deezer.com"
    
    def search_tracks(self, query: str, limit: int = 20) -> List[Dict[str, Any]]:
        """
        Searches for tracks on Deezer.
        Returns list of track metadata with album covers, BPM, and Track ID.
        """
        if not query or len(query.strip()) == 0:
            return []
        
        cache_key = f"deezer:search:{query.lower()}:{limit}"
        cached_results = self.cache.get(cache_key)
        if cached_results:
            return cached_results
        
        params = {
            "q": query.strip(),
            "limit": min(limit, 50)
        }
        
        try:
            with httpx.Client() as client:
                response = client.get(
                    f"{self.base_url}/search/track",
                    params=params,
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                
                tracks = data.get("data", [])
                
                results = []
                for track in tracks:
                    album = track.get("album", {})
                    artist = track.get("artist", {})
                    
                    album_cover = album.get("cover_xl") or album.get("cover_big") or album.get("cover_medium") or album.get("cover", "")
                    
                    result = {
                        "track_name": track.get("title", ""),
                        "artist_name": artist.get("name", "Unknown Artist"),
                        "album_art_url": album_cover,
                        "deezer_id": str(track.get("id", "")),
                        "duration_ms": track.get("duration", 0) * 1000,
                        "bpm": track.get("bpm", 0),
                        "album_name": album.get("title", ""),
                        "album_id": str(album.get("id", "")),
                        "artist_id": str(artist.get("id", ""))
                    }
                    results.append(result)
                
                if results:
                    self.cache.set(cache_key, results, 300)
                
                return results
        except Exception as e:
            raise DatabaseError(f"Deezer search failed: {str(e)}")


class LastFmService:
    """
    Service for interacting with Last.fm API.
    Handles artist biographies, top tracks, similar artists, and genres.
    """
    def __init__(self):
        self.config = get_config()
        self.cache = get_cache()
        self.base_url = "https://ws.audioscrobbler.com/2.0"
        self.api_key = self.config.lastfm_api_key
    
    def get_artist_info(self, artist_name: str) -> Optional[Dict[str, Any]]:
        """
        Gets artist information from Last.fm.
        Returns biography, top tracks, similar artists, and genres.
        """
        if not self.api_key:
            return None
        
        cache_key = f"lastfm:artist:{artist_name.lower()}"
        cached_result = self.cache.get(cache_key)
        if cached_result:
            return cached_result
        
        params = {
            "method": "artist.getinfo",
            "artist": artist_name,
            "api_key": self.api_key,
            "format": "json"
        }
        
        try:
            with httpx.Client() as client:
                response = client.get(
                    self.base_url,
                    params=params,
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                
                artist_data = data.get("artist", {})
                if not artist_data:
                    return None
                
                result = {
                    "biography": artist_data.get("bio", {}).get("content", ""),
                    "genres": [tag.get("name", "") for tag in artist_data.get("tags", {}).get("tag", [])],
                    "similar_artists": [artist.get("name", "") for artist in artist_data.get("similar", {}).get("artist", [])[:5]]
                }
                
                self.cache.set(cache_key, result, 3600)
                return result
        except Exception:
            return None
    
    def get_artist_top_tracks(self, artist_name: str, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Gets top tracks for an artist from Last.fm.
        """
        if not self.api_key:
            return []
        
        cache_key = f"lastfm:toptracks:{artist_name.lower()}:{limit}"
        cached_result = self.cache.get(cache_key)
        if cached_result:
            return cached_result
        
        params = {
            "method": "artist.gettoptracks",
            "artist": artist_name,
            "api_key": self.api_key,
            "format": "json",
            "limit": limit
        }
        
        try:
            with httpx.Client() as client:
                response = client.get(
                    self.base_url,
                    params=params,
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                
                tracks = data.get("toptracks", {}).get("track", [])
                if not isinstance(tracks, list):
                    tracks = [tracks] if tracks else []
                
                results = []
                for track in tracks[:limit]:
                    results.append({
                        "name": track.get("name", ""),
                        "playcount": int(track.get("playcount", 0))
                    })
                
                if results:
                    self.cache.set(cache_key, results, 3600)
                
                return results
        except Exception:
            return []


class TheAudioDBService:
    """
    Service for interacting with TheAudioDB API.
    Handles high-quality artist banners, music video links, and album descriptions.
    """
    def __init__(self):
        self.cache = get_cache()
        self.base_url = "https://theaudiodb.com/api/v1/json"
        self.api_key = "2"  # Public API key
    
    def get_artist_details(self, artist_name: str) -> Optional[Dict[str, Any]]:
        """
        Gets artist details from TheAudioDB.
        Returns banners, music videos, and album descriptions.
        """
        cache_key = f"audiodb:artist:{artist_name.lower()}"
        cached_result = self.cache.get(cache_key)
        if cached_result:
            return cached_result
        
        params = {
            "s": artist_name
        }
        
        try:
            with httpx.Client() as client:
                response = client.get(
                    f"{self.base_url}/{self.api_key}/search.php",
                    params=params,
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                
                artists = data.get("artists", [])
                if not artists or len(artists) == 0:
                    return None
                
                artist = artists[0]
                result = {
                    "banner": artist.get("strArtistBanner", ""),
                    "logo": artist.get("strArtistLogo", ""),
                    "thumb": artist.get("strArtistThumb", ""),
                    "description": artist.get("strBiographyEN", ""),
                    "website": artist.get("strWebsite", ""),
                    "genre": artist.get("strGenre", ""),
                    "country": artist.get("strCountry", "")
                }
                
                self.cache.set(cache_key, result, 3600)
                return result
        except Exception:
            return None
    
    def get_artist_music_videos(self, artist_name: str) -> List[Dict[str, Any]]:
        """
        Gets music videos for an artist from TheAudioDB.
        """
        cache_key = f"audiodb:videos:{artist_name.lower()}"
        cached_result = self.cache.get(cache_key)
        if cached_result:
            return cached_result
        
        params = {
            "s": artist_name
        }
        
        try:
            with httpx.Client() as client:
                response = client.get(
                    f"{self.base_url}/{self.api_key}/mvid.php",
                    params=params,
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                
                videos = data.get("mvids", [])
                if not videos:
                    return []
                
                results = []
                for video in videos[:10]:
                    results.append({
                        "title": video.get("strTrack", ""),
                        "video_url": video.get("strMusicVid", ""),
                        "thumbnail": video.get("strTrackThumb", "")
                    })
                
                if results:
                    self.cache.set(cache_key, results, 3600)
                
                return results
        except Exception:
            return []


class YouTubeService:
    """
    Service for interacting with YouTube API.
    Handles audio stream retrieval for playback.
    """
    def __init__(self):
        self.config = get_config()
        self.cache = get_cache()
        self.base_url = "https://www.googleapis.com/youtube/v3"
        self.api_key = self.config.youtube_api_key
    
    def search_video(self, track_name: str, artist_name: str) -> Optional[str]:
        """
        Searches YouTube for a video matching the track and artist.
        Returns video ID for audio playback.
        """
        if not self.api_key:
            return None
        
        search_query = f"{artist_name} {track_name}"
        cache_key = f"youtube:search:{search_query.lower()}"
        cached_result = self.cache.get(cache_key)
        if cached_result:
            return cached_result
        
        params = {
            "part": "id",
            "q": search_query,
            "type": "video",
            "maxResults": 1,
            "key": self.api_key
        }
        
        try:
            with httpx.Client() as client:
                response = client.get(
                    f"{self.base_url}/search",
                    params=params,
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                
                items = data.get("items", [])
                if not items:
                    return None
                
                video_id = items[0].get("id", {}).get("videoId", "")
                
                if video_id:
                    self.cache.set(cache_key, video_id, 3600)
                
                return video_id
        except Exception:
            return None


class SearchService:
    """
    Main search service that coordinates multi-API operations.
    Implements the hybrid workflow: Deezer for search, Last.fm/TheAudioDB for details, YouTube for audio.
    """
    def __init__(self):
        self.deezer_service = DeezerService()
        self.lastfm_service = LastFmService()
        self.audiodb_service = TheAudioDBService()
        self.youtube_service = YouTubeService()
        self.cache = get_cache()
    
    def search(self, query: str, limit: int = 20) -> List[Dict[str, Any]]:
        """
        Performs music track search using Deezer API.
        Returns formatted track metadata for search phase.
        """
        return self.deezer_service.search_tracks(query, limit)
    
    def get_track_details(self, track_name: str, artist_name: str, deezer_id: str) -> Dict[str, Any]:
        """
        Gets detailed information for a track.
        Combines data from Last.fm and TheAudioDB for detail phase.
        """
        artist_info = self.lastfm_service.get_artist_info(artist_name)
        artist_details = self.audiodb_service.get_artist_details(artist_name)
        top_tracks = self.lastfm_service.get_artist_top_tracks(artist_name)
        music_videos = self.audiodb_service.get_artist_music_videos(artist_name)
        
        return {
            "deezer_id": deezer_id,
            "track_name": track_name,
            "artist_name": artist_name,
            "artist_info": artist_info or {},
            "artist_details": artist_details or {},
            "top_tracks": top_tracks,
            "music_videos": music_videos
        }
    
    def get_playback_url(self, track_name: str, artist_name: str) -> Optional[str]:
        """
        Gets YouTube video ID for audio playback.
        Used in playback phase.
        """
        return self.youtube_service.search_video(track_name, artist_name)

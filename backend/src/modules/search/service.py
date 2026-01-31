"""
Search service implementing multi-API integration.
Uses Deezer for core search, with support for Last.fm, TheAudioDB, and YouTube.
"""

import httpx
from typing import List, Dict, Any, Optional
from core.config import get_config
from core.cache import get_cache
from core.exceptions import DatabaseError
from modules.search.repository import CachedArtistsRepository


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

    def get_track_by_id(self, deezer_id: str) -> Optional[Dict[str, Any]]:
        """Fetches track by Deezer id. Returns core track metadata."""
        if not deezer_id or not str(deezer_id).strip():
            return None
        cache_key = f"deezer:track:{deezer_id}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        try:
            with httpx.Client() as client:
                response = client.get(
                    f"{self.base_url}/track/{deezer_id.strip()}",
                    timeout=8.0,
                )
                response.raise_for_status()
                data = response.json()
            album = data.get("album") or {}
            artist = data.get("artist") or {}
            genre_id = album.get("genre_id") if isinstance(album, dict) else None
            album_cover = ""
            if isinstance(album, dict):
                album_cover = (
                    album.get("cover_xl")
                    or album.get("cover_big")
                    or album.get("cover_medium")
                    or album.get("cover")
                    or ""
                )
            result = {
                "track_name": data.get("title", ""),
                "artist_name": artist.get("name", "Unknown Artist") if isinstance(artist, dict) else "Unknown Artist",
                "album_art_url": album_cover,
                "deezer_id": str(data.get("id", "")),
                "duration_ms": data.get("duration", 0) * 1000,
                "bpm": data.get("bpm") or 0,
                "album_name": album.get("title", "") if isinstance(album, dict) else "",
                "album_id": str(album.get("id", "")) if isinstance(album, dict) else "",
                "artist_id": str(artist.get("id", "")) if isinstance(artist, dict) else "",
                "genre_id": genre_id,
            }
            self.cache.set(cache_key, result, 3600)
            return result
        except Exception:
            return None

    def get_genre_name(self, genre_id: int) -> str:
        """Fetches genre name by Deezer genre id. Returns '' on failure."""
        if genre_id is None:
            return ""
        cache_key = f"deezer:genre:{genre_id}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return str(cached) if cached else ""
        try:
            with httpx.Client() as client:
                response = client.get(
                    f"{self.base_url}/genre/{genre_id}",
                    timeout=6.0,
                )
                response.raise_for_status()
                data = response.json()
            name = (data.get("name") or "").strip().lower()
            if name:
                self.cache.set(cache_key, name, 86400)
            return name
        except Exception:
            return ""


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

    def get_similar_tracks(self, track_name: str, artist_name: str, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Gets similar tracks for a given track from Last.fm.
        Returns list of {name, artist_name} for resolving via Deezer.
        """
        if not self.api_key or not track_name or not artist_name:
            return []
        cache_key = f"lastfm:similar:{track_name.lower()}:{artist_name.lower()}:{limit}"
        cached = self.cache.get(cache_key)
        if cached:
            return cached
        params = {
            "method": "track.getSimilar",
            "track": track_name,
            "artist": artist_name,
            "api_key": self.api_key,
            "format": "json",
            "limit": limit,
        }
        try:
            with httpx.Client() as client:
                response = client.get(self.base_url, params=params, timeout=10.0)
                response.raise_for_status()
                data = response.json()
            raw = data.get("similartracks", {}).get("track", [])
            if not isinstance(raw, list):
                raw = [raw] if raw else []
            results = []
            for t in raw[:limit]:
                name = t.get("name", "")
                art = t.get("artist", {}) or {}
                aname = art.get("name", "") if isinstance(art, dict) else ""
                if name:
                    results.append({"name": name, "artist_name": aname})
            if results:
                self.cache.set(cache_key, results, 3600)
            return results
        except Exception:
            return []

    def get_track_top_tags(self, track_name: str, artist_name: str, limit: int = 10) -> List[str]:
        """
        Gets top tags for a track from Last.fm (genre/mood).
        Returns list of tag strings (lowercase) for inferring language/genre.
        """
        if not self.api_key or not track_name or not artist_name:
            return []
        cache_key = f"lastfm:toptags:{track_name.lower()}:{artist_name.lower()}:{limit}"
        cached = self.cache.get(cache_key)
        if cached:
            return cached
        params = {
            "method": "track.getTopTags",
            "track": track_name,
            "artist": artist_name,
            "api_key": self.api_key,
            "format": "json",
            "autocorrect": 1,
        }
        try:
            with httpx.Client() as client:
                response = client.get(self.base_url, params=params, timeout=10.0)
                response.raise_for_status()
                data = response.json()
            raw = data.get("toptags", {}).get("tag", [])
            if not isinstance(raw, list):
                raw = [raw] if raw else []
            results = [str(t.get("name", "")).lower().strip() for t in raw[:limit] if t.get("name")]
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

    def get_track_by_id(self, deezer_id: str) -> Optional[Dict[str, Any]]:
        """
        Fetches track metadata from Deezer by id.
        Used for validating mashup track selections.
        """
        return self.deezer_service.get_track_by_id(deezer_id)
    
    def get_playback_url(self, track_name: str, artist_name: str) -> Optional[str]:
        """
        Gets YouTube video ID for audio playback.
        Used in playback phase.
        """
        return self.youtube_service.search_video(track_name, artist_name)
    
    def search_artists(self, query: str, limit: int = 20) -> List[Dict[str, Any]]:
        """
        Searches for artists on Deezer.
        Returns list of artist metadata with images.
        """
        if not query or len(query.strip()) == 0:
            return []
        
        cache_key = f"deezer:artist:{query.lower()}:{limit}"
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
                    f"{self.deezer_service.base_url}/search/artist",
                    params=params,
                    timeout=10.0
                )
                response.raise_for_status()
                data = response.json()
                
                artists = data.get("data", [])
                
                results = []
                for artist in artists:
                    result = {
                        "artist_id": str(artist.get("id", "")),
                        "artist_name": artist.get("name", ""),
                        "picture_url": artist.get("picture_xl") or artist.get("picture_big") or artist.get("picture_medium") or artist.get("picture", ""),
                        "nb_fan": artist.get("nb_fan", 0)
                    }
                    results.append(result)
                
                if results:
                    self.cache.set(cache_key, results, 300)
                
                return results
        except Exception as e:
            return []
    
    def get_artists_by_languages(self, language_codes: List[str], artist_names_by_lang: Dict[str, List[str]]) -> List[Dict[str, Any]]:
        """
        Gets artists for multiple languages with two-layer caching.
        Stores and retrieves by language combination (e.g., "en,hi,ko").
        Popular artists (by nb_fan) are sorted first.
        
        Layer 1: Redis cache (fastest, reduces DB queries) - checks combination
        Layer 2: Database cache (persistent storage) - checks combination, falls back to individual languages
        Layer 3: API fetch (if not in cache) - fetches for all languages, combines, sorts by popularity
        """
        cached_repo = CachedArtistsRepository()
        
        # Create sorted language combination key (e.g., "en,hi,ko")
        sorted_langs = sorted(language_codes)
        lang_combo_key = ",".join(sorted_langs)
        redis_key = f"artists:languages:{lang_combo_key}"
        
        # Layer 1: Check Redis cache first for the language combination (fastest)
        redis_cached = self.cache.get(redis_key)
        if redis_cached:
            return redis_cached
        
        # Layer 2: Check database cache for the language combination
        db_cached = cached_repo.get_by_language(lang_combo_key)
        if db_cached:
            # Populate Redis cache from database for faster future access
            self.cache.set(redis_key, db_cached, 604800)  # 7 days in seconds
            return db_cached
        
        # Layer 2b: Check database for individual languages and combine them
        individual_artists = cached_repo.get_by_languages(language_codes)
        if individual_artists:
            # Remove duplicates and sort by popularity
            seen_ids = set()
            unique_artists = []
            for artist in individual_artists:
                if artist.get("artist_id") not in seen_ids:
                    unique_artists.append(artist)
                    seen_ids.add(artist["artist_id"])
            
            # Sort by popularity (nb_fan) descending
            unique_artists.sort(key=lambda x: x.get("nb_fan", 0), reverse=True)
            
            # Save combined result to DB and Redis
            cached_repo.save_for_language(lang_combo_key, unique_artists)
            self.cache.set(redis_key, unique_artists, 604800)
            return unique_artists
        
        # Layer 3: Fetch from API for all languages (if not in any cache)
        all_artists = []
        seen_ids = set()
        
        for lang_code in language_codes:
            artist_names = artist_names_by_lang.get(lang_code, [])
            for artist_name in artist_names:
                try:
                    artists = self.search_artists(artist_name, 5)
                    for artist in artists:
                        # Find best match
                        if (artist_name.lower() in artist["artist_name"].lower() or 
                            artist["artist_name"].lower() in artist_name.lower()):
                            if artist["artist_id"] not in seen_ids:
                                all_artists.append(artist)
                                seen_ids.add(artist["artist_id"])
                                break
                except Exception as e:
                    continue
        
        # Sort by popularity (nb_fan) descending - popular artists first
        all_artists.sort(key=lambda x: x.get("nb_fan", 0), reverse=True)
        
        # Save to both layers: Database (persistent) and Redis (fast access)
        if all_artists:
            # Save individual languages to DB for future combinations
            for lang_code in language_codes:
                lang_artists = [a for a in all_artists if any(
                    artist_name.lower() in a.get("artist_name", "").lower() or 
                    a.get("artist_name", "").lower() in artist_name.lower()
                    for artist_name in artist_names_by_lang.get(lang_code, [])
                )]
                if lang_artists:
                    cached_repo.save_for_language(lang_code, lang_artists)
            
            # Save combined result for the language combination
            cached_repo.save_for_language(lang_combo_key, all_artists)
            # Save to Redis (fast access layer, 7 days = 604800 seconds)
            self.cache.set(redis_key, all_artists, 604800)
        
        return all_artists
    
    def get_tracks_by_artists(self, artist_names: List[str], limit_per_artist: int = 10) -> List[Dict[str, Any]]:
        """
        Gets top tracks for multiple artists.
        Returns combined list of tracks sorted by popularity.
        Prioritizes tracks from selected artists.
        """
        all_tracks = []
        seen_track_keys = set()
        
        for artist_name in artist_names:
            try:
                # Search for tracks by this specific artist
                tracks = self.deezer_service.search_tracks(f"artist:\"{artist_name}\"", limit_per_artist)
                for track in tracks:
                    # Create unique key to avoid duplicates
                    track_key = f"{track.get('track_name', '').lower()}_{track.get('artist_name', '').lower()}"
                    if track_key not in seen_track_keys:
                        all_tracks.append(track)
                        seen_track_keys.add(track_key)
            except Exception:
                continue
        
        # Sort by popularity (if available) or by duration
        all_tracks.sort(key=lambda x: (
            x.get("nb_fan", 0) if "nb_fan" in x else 0,
            x.get("duration_ms", 0)
        ), reverse=True)
        
        return all_tracks
    
    def get_tracks_by_language(self, language: str, limit: int = 20) -> List[Dict[str, Any]]:
        """
        Gets popular tracks for a specific language/genre.
        Uses Deezer genre search.
        """
        language_genres = {
            "english": "pop",
            "hindi": "indian",
            "spanish": "latin",
            "french": "french pop",
            "german": "german pop",
            "italian": "italian pop",
            "japanese": "j-pop",
            "korean": "k-pop",
            "portuguese": "brazilian",
            "tamil": "tamil",
            "telugu": "telugu",
            "punjabi": "punjabi",
            "bengali": "bengali",
            "marathi": "marathi",
            "gujarati": "gujarati",
        }
        
        genre_query = language_genres.get(language.lower(), language)
        return self.deezer_service.search_tracks(genre_query, limit)

    def get_similar_tracks_resolved(self, track_name: str, artist_name: str, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Gets similar tracks for a track via Last.fm, then resolves each to our
        track format via Deezer search. Returns list of track dicts (track_name,
        artist_name, deezer_id, album_art_url, duration_ms, bpm, etc.).
        """
        similar = self.lastfm_service.get_similar_tracks(track_name, artist_name, limit=limit)
        if not similar:
            return []
        resolved = []
        seen_keys = set()
        for s in similar:
            q = f"{s.get('name', '')} {s.get('artist_name', '')}".strip()
            if not q:
                continue
            try:
                hits = self.deezer_service.search_tracks(q, 1)
                if hits:
                    t = hits[0]
                    key = (t.get("track_name", "").lower(), t.get("artist_name", "").lower())
                    if key not in seen_keys:
                        resolved.append(t)
                        seen_keys.add(key)
            except Exception:
                continue
        return resolved

    def get_track_top_tags(self, track_name: str, artist_name: str, limit: int = 10) -> List[str]:
        """Gets top tags (genre/mood) for a track via Last.fm, for inferring language."""
        return self.lastfm_service.get_track_top_tags(track_name, artist_name, limit=limit)

    def get_track_info(self, deezer_id: str) -> Optional[Dict[str, Any]]:
        """Returns {bpm, genre_name} for a track from Deezer, for recommendation inference."""
        raw = self.deezer_service.get_track_by_id(deezer_id)
        if not raw:
            return None
        genre_name = ""
        gid = raw.get("genre_id")
        if gid is not None:
            genre_name = self.deezer_service.get_genre_name(gid) or ""
        return {"bpm": raw.get("bpm") or 0, "genre_name": genre_name}

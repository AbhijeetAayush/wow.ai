"""
User service implementing user management business logic with caching.
Handles user profile operations and data validation.
"""

from typing import Dict, Any, Optional, List
from modules.user.repository import UserProfileRepository
from modules.user.recent_repository import RecentPlaysRepository
from modules.user.liked_repository import LikedTracksRepository
from modules.user.playlist_repository import PlaylistRepository
from modules.user.playlist_tracks_repository import PlaylistTracksRepository
from modules.mashup.service import MashupService
from modules.auth.repository import UserRepository
from core.cache import get_cache
from core.exceptions import NotFoundError


class UserService:
    """
    Service class for user management operations with caching.
    Coordinates between repositories and business logic.
    """
    def __init__(self):
        self.user_repo = UserRepository()
        self.profile_repo = UserProfileRepository()
        self.recent_repo = RecentPlaysRepository()
        self.liked_repo = LikedTracksRepository()
        self.playlist_repo = PlaylistRepository()
        self.playlist_tracks_repo = PlaylistTracksRepository()
        self.cache = get_cache()
        self.mashup_service = MashupService()

    def _invalidate_user_caches(self, user_id: str) -> None:
        """Invalidate taste and recommendations caches after writes (recent, liked, playlist)."""
        self.cache.delete(f"user:taste:{user_id}")
        self.cache.delete_pattern(f"user:recommendations:{user_id}:*")
        self.cache.delete_pattern(f"user:recent:{user_id}:*")
        self.cache.delete_pattern(f"user:liked:{user_id}:*")
    
    def get_user_profile(self, user_id: str) -> Dict[str, Any]:
        """
        Retrieves complete user profile information with caching.
        Combines user account and profile data.
        """
        cache_key = f"user:profile:complete:{user_id}"
        cached_profile = self.cache.get(cache_key)
        if cached_profile:
            return cached_profile
        
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        profile = self.profile_repo.get_by_user_id(user_id)
        
        result = {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "profile": profile or {}
        }
        
        self.cache.set(cache_key, result, 1800)
        return result

    def save_user_preferences(self, user_id: str, preferences_delta: Dict[str, Any]) -> Dict[str, Any]:
        """
        Merges preferences delta into existing preferences and updates only the preferences field.
        Avoids full profile read-modify-write. Returns full user profile shape for API response.
        """
        current = self.profile_repo.get_preferences(user_id) or {}
        current.update(preferences_delta)
        self.profile_repo.update_preferences(user_id, current)
        cache_key = f"user:profile:complete:{user_id}"
        self.cache.delete(cache_key)
        return self.get_user_profile(user_id)
    
    def update_profile(self, user_id: str, profile_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Updates user profile information and invalidates cache.
        Creates profile if it doesn't exist.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        updated_profile = self.profile_repo.update_profile(user_id, profile_data)
        
        cache_key = f"user:profile:complete:{user_id}"
        self.cache.delete(cache_key)
        
        return updated_profile

    def add_recent_play(self, user_id: str, track_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Stores a recent play for the user with stack-like ordering.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        deezer_id = track_data.get("deezer_id")
        if not deezer_id:
            raise ValueError("deezer_id is required")
        
        rec = self.recent_repo.add_recent_play(user_id, str(deezer_id), track_data)
        self._invalidate_user_caches(user_id)
        try:
            self.mashup_service.enqueue_metadata_only(user_id, [str(deezer_id)])
        except Exception:
            pass
        return rec
    
    def get_recent_plays(self, user_id: str, limit: int = 6, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns recent plays for the user ordered by most recent first.
        Cached with short TTL; invalidated on add_recent_play.
        """
        cache_key = f"user:recent:{user_id}:{limit}:{offset}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        records = self.recent_repo.list_recent(user_id, limit=limit, offset=offset)
        tracks = [record.get("track_data", {}) for record in records]
        self.cache.set(cache_key, tracks, 90)
        return tracks

    def add_liked_track(self, user_id: str, track_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Adds a track to the user's liked list.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        deezer_id = track_data.get("deezer_id")
        if not deezer_id:
            raise ValueError("deezer_id is required")
        
        rec = self.liked_repo.add_like(user_id, str(deezer_id), track_data)
        self._invalidate_user_caches(user_id)
        try:
            self.mashup_service.enqueue_metadata_only(user_id, [str(deezer_id)])
        except Exception:
            pass
        return rec
    
    def remove_liked_track(self, user_id: str, deezer_id: str) -> bool:
        """
        Removes a track from the user's liked list.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        ok = self.liked_repo.remove_like(user_id, deezer_id)
        if ok:
            self._invalidate_user_caches(user_id)
        return ok
    
    def get_liked_tracks(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns liked tracks for the user ordered by most recent first.
        Cached with short TTL; invalidated on add/remove liked.
        """
        cache_key = f"user:liked:{user_id}:{limit}:{offset}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        records = self.liked_repo.list_liked(user_id, limit=limit, offset=offset)
        tracks = [record.get("track_data", {}) for record in records]
        self.cache.set(cache_key, tracks, 90)
        return tracks

    def get_playlists(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns playlists for the user ordered by most recent first.
        Cached with short TTL; invalidated on create/delete playlist.
        """
        cache_key = f"user:playlists:{user_id}:{limit}:{offset}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        playlists = self.playlist_repo.list_playlists(user_id, limit=limit, offset=offset)
        self.cache.set(cache_key, playlists, 90)
        return playlists

    def create_playlist(self, user_id: str, name: str) -> Dict[str, Any]:
        """
        Creates a new playlist for the user.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")

        if not name:
            raise ValueError("name is required")

        existing = self.playlist_repo.get_by_user_and_name(user_id, name)
        if existing:
            return existing
        created = self.playlist_repo.create_playlist(user_id, name)
        self.cache.delete_pattern(f"user:playlists:{user_id}:*")
        return created

    def get_playlist_tracks(self, user_id: str, playlist_id: str, limit: int = 200, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns tracks for a playlist ordered by most recent first.
        Cached with short TTL; invalidated on add_track or delete_playlist.
        """
        cache_key = f"user:playlist_tracks:{playlist_id}:{limit}:{offset}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        playlist = self.playlist_repo.get_by_id(playlist_id)
        if not playlist or playlist.get("user_id") != user_id:
            raise NotFoundError("Playlist not found")
        records = self.playlist_tracks_repo.list_tracks(playlist_id, limit=limit, offset=offset)
        tracks = [record.get("track_data", {}) for record in records]
        self.cache.set(cache_key, tracks, 90)
        return tracks

    def add_track_to_playlist(self, user_id: str, playlist_id: str, track_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Adds a track to a playlist.
        """
        playlist = self.playlist_repo.get_by_id(playlist_id)
        if not playlist or playlist.get("user_id") != user_id:
            raise NotFoundError("Playlist not found")

        deezer_id = track_data.get("deezer_id")
        if not deezer_id:
            raise ValueError("deezer_id is required")

        rec = self.playlist_tracks_repo.add_track(user_id, playlist_id, str(deezer_id), track_data)
        self.cache.delete_pattern(f"user:playlist_tracks:{playlist_id}:*")
        self._invalidate_user_caches(user_id)
        try:
            self.mashup_service.enqueue_metadata_only(user_id, [str(deezer_id)])
        except Exception:
            pass
        return rec

    def delete_playlist(self, user_id: str, playlist_id: str) -> bool:
        """
        Deletes a playlist and its tracks.
        """
        playlist = self.playlist_repo.get_by_id(playlist_id)
        if not playlist or playlist.get("user_id") != user_id:
            raise NotFoundError("Playlist not found")
        ok = self.playlist_repo.delete_playlist(playlist_id)
        if ok:
            self.cache.delete_pattern(f"user:playlist_tracks:{playlist_id}:*")
            self.cache.delete_pattern(f"user:playlists:{user_id}:*")
            self._invalidate_user_caches(user_id)
        return ok

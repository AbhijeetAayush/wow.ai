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
        self.cache.delete(f"user:taste:{user_id}")
        return rec
    
    def get_recent_plays(self, user_id: str, limit: int = 6, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns recent plays for the user ordered by most recent first.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        records = self.recent_repo.list_recent(user_id, limit=limit, offset=offset)
        return [record.get("track_data", {}) for record in records]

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
        self.cache.delete(f"user:taste:{user_id}")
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
            self.cache.delete(f"user:taste:{user_id}")
        return ok
    
    def get_liked_tracks(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns liked tracks for the user ordered by most recent first.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        records = self.liked_repo.list_liked(user_id, limit=limit, offset=offset)
        return [record.get("track_data", {}) for record in records]

    def get_playlists(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns playlists for the user ordered by most recent first.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")

        return self.playlist_repo.list_playlists(user_id, limit=limit, offset=offset)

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

        return self.playlist_repo.create_playlist(user_id, name)

    def get_playlist_tracks(self, user_id: str, playlist_id: str, limit: int = 200, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns tracks for a playlist ordered by most recent first.
        """
        playlist = self.playlist_repo.get_by_id(playlist_id)
        if not playlist or playlist.get("user_id") != user_id:
            raise NotFoundError("Playlist not found")

        records = self.playlist_tracks_repo.list_tracks(playlist_id, limit=limit, offset=offset)
        return [record.get("track_data", {}) for record in records]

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
        self.cache.delete(f"user:taste:{user_id}")
        return rec

    def delete_playlist(self, user_id: str, playlist_id: str) -> bool:
        """
        Deletes a playlist and its tracks.
        """
        playlist = self.playlist_repo.get_by_id(playlist_id)
        if not playlist or playlist.get("user_id") != user_id:
            raise NotFoundError("Playlist not found")

        return self.playlist_repo.delete_playlist(playlist_id)

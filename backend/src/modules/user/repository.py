"""
User profile repository for user management operations with caching.
Extends BaseRepository with profile-specific queries and cache layer.
"""

from typing import Optional, Dict, Any
from core.repository import BaseRepository
from core.cache import get_cache


class UserProfileRepository(BaseRepository):
    """
    Repository for user profile operations with Redis caching.
    Handles user profile data management with cache optimization.
    """
    def __init__(self):
        super().__init__("user_profiles")
        self.cache = get_cache()
        self.cache_ttl = 1800
    
    def _get_cache_key(self, user_id: str) -> str:
        """
        Generates standardized cache key for user profile.
        Returns formatted cache key string.
        """
        return f"profile:user:{user_id}"
    
    def get_by_user_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        """
        Retrieves user profile by user ID with caching.
        Checks cache first, then database if cache miss.
        """
        cache_key = self._get_cache_key(user_id)
        cached_profile = self.cache.get(cache_key)
        if cached_profile:
            return cached_profile
        
        profile = self.get_by_field("user_id", user_id)
        if profile:
            self.cache.set(cache_key, profile, self.cache_ttl)
        return profile
    
    def create_profile(self, user_id: str, profile_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Creates a new user profile and caches it.
        Associates profile with user account.
        """
        profile_data["user_id"] = user_id
        profile = self.create(profile_data)
        
        if profile:
            cache_key = self._get_cache_key(user_id)
            self.cache.set(cache_key, profile, self.cache_ttl)
        
        return profile
    
    def update_profile(self, user_id: str, profile_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Updates user profile information and invalidates cache.
        Returns updated profile data.
        """
        profile = self.get_by_user_id(user_id)
        if not profile:
            return self.create_profile(user_id, profile_data)
        
        updated_profile = self.update(profile["id"], profile_data)
        
        if updated_profile:
            cache_key = self._get_cache_key(user_id)
            self.cache.delete(cache_key)
            self.cache.set(cache_key, updated_profile, self.cache_ttl)
        
        return updated_profile
    
    def invalidate_profile_cache(self, user_id: str):
        """
        Invalidates cached profile for a user.
        Useful when profile is updated externally.
        """
        cache_key = self._get_cache_key(user_id)
        self.cache.delete(cache_key)

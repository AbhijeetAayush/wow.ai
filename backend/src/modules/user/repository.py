"""
User profile repository for user management operations with caching.
Extends BaseRepository with profile-specific queries and cache layer.
"""

from typing import Optional, Dict, Any
from datetime import datetime, timezone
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

    def get_preferences(self, user_id: str) -> Dict[str, Any]:
        """
        Fetches only the preferences field for a user profile (single column read).
        Returns empty dict if no profile exists.
        """
        try:
            result = (
                self.db.table(self.table_name)
                .select("preferences")
                .eq("user_id", user_id)
                .execute()
            )
            if result.data and len(result.data) > 0:
                prefs = result.data[0].get("preferences")
                return prefs if isinstance(prefs, dict) else {}
            return {}
        except Exception:
            return {}

    def update_preferences(self, user_id: str, preferences: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """
        Updates only the preferences field for a user profile (no full read-modify-write).
        Creates profile with preferences if none exists. Invalidates profile cache.
        Returns the updated/created profile row.
        """
        payload = {
            "preferences": preferences,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        try:
            result = (
                self.db.table(self.table_name)
                .update(payload)
                .eq("user_id", user_id)
                .execute()
            )
            if result.data and len(result.data) > 0:
                cache_key = self._get_cache_key(user_id)
                self.cache.delete(cache_key)
                return result.data[0]
            # No row updated: profile may not exist; create one with preferences
            return self.create_profile(user_id, payload)
        except Exception:
            return None

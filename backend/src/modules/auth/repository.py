"""
User repository for authentication operations.
Extends BaseRepository with user-specific queries and caching.
"""

from typing import Optional, Dict, Any
from core.repository import BaseRepository
from core.cache import get_cache


class UserRepository(BaseRepository):
    """
    Repository for user data operations with Redis caching.
    Provides user-specific database queries with cache layer.
    """
    def __init__(self):
        super().__init__("users")
        self.cache = get_cache()
        self.cache_ttl = 1800
    
    def _get_cache_key(self, key_type: str, value: str) -> str:
        """
        Generates standardized cache key for user data.
        Returns formatted cache key string.
        """
        return f"user:{key_type}:{value}"
    
    def get_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        """
        Retrieves user by email address with caching.
        Checks cache first, then database if cache miss.
        """
        cache_key = self._get_cache_key("email", email)
        cached_user = self.cache.get(cache_key)
        if cached_user:
            return cached_user
        
        user = self.get_by_field("email", email)
        if user:
            self.cache.set(cache_key, user, self.cache_ttl)
        return user
    
    def get_by_id(self, record_id: str) -> Optional[Dict[str, Any]]:
        """
        Retrieves user by ID with caching.
        Checks cache first, then database if cache miss.
        """
        cache_key = self._get_cache_key("id", record_id)
        cached_user = self.cache.get(cache_key)
        if cached_user:
            return cached_user
        
        user = super().get_by_id(record_id)
        if user:
            self.cache.set(cache_key, user, self.cache_ttl)
        return user
    
    def create_user(self, email: str, name: str, hashed_password: str) -> Dict[str, Any]:
        """
        Creates a new user record and caches it.
        Returns the created user with generated ID.
        """
        user_data = {
            "email": email,
            "name": name,
            "password_hash": hashed_password or ""
        }
        user = self.create(user_data)
        
        if user:
            email_key = self._get_cache_key("email", email)
            id_key = self._get_cache_key("id", str(user["id"]))
            self.cache.set(email_key, user, self.cache_ttl)
            self.cache.set(id_key, user, self.cache_ttl)
        
        return user

    def create_user_with_id(self, user_id: str, email: str, name: str) -> Dict[str, Any]:
        """
        Creates a new user record with a provided ID.
        Used to align with Supabase auth user IDs.
        """
        user_data = {
            "id": user_id,
            "email": email,
            "name": name,
            "password_hash": ""
        }

        user = self.create(user_data)
        if user:
            email_key = self._get_cache_key("email", email)
            id_key = self._get_cache_key("id", str(user["id"]))
            self.cache.set(email_key, user, self.cache_ttl)
            self.cache.set(id_key, user, self.cache_ttl)

        return user
    
    def update_password(self, user_id: str, new_password_hash: str) -> Dict[str, Any]:
        """
        Updates user password hash and invalidates cache.
        Returns updated user record.
        """
        user = self.update(user_id, {"password_hash": new_password_hash})
        
        if user:
            email_key = self._get_cache_key("email", user["email"])
            id_key = self._get_cache_key("id", user_id)
            self.cache.delete(email_key)
            self.cache.delete(id_key)
            self.cache.set(email_key, user, self.cache_ttl)
            self.cache.set(id_key, user, self.cache_ttl)
        
        return user
    
    def invalidate_user_cache(self, user_id: str, email: Optional[str] = None):
        """
        Invalidates all cache entries for a user.
        Useful when user data is updated externally.
        """
        id_key = self._get_cache_key("id", user_id)
        self.cache.delete(id_key)
        
        if email:
            email_key = self._get_cache_key("email", email)
            self.cache.delete(email_key)

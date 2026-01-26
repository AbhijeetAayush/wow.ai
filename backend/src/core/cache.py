"""
Redis cache management using Upstash Redis.
Implements Strategy pattern for cache operations with fallback support.
"""

import json
from typing import Optional, Any, Dict
from functools import lru_cache
from upstash_redis import Redis
from core.config import get_config
from core.exceptions import DatabaseError


class CacheManager:
    """
    Manages Redis cache operations using Upstash.
    Implements Singleton pattern and provides caching abstraction.
    """
    _instance: Optional['CacheManager'] = None
    _client: Optional[Redis] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialize()
        return cls._instance
    
    def _initialize(self):
        config = get_config()
        if config.redis_url and config.redis_token:
            try:
                self._client = Redis(url=config.redis_url, token=config.redis_token)
            except Exception:
                self._client = None
    
    @property
    def client(self) -> Optional[Redis]:
        """
        Returns Redis client instance if available.
        Returns None if Redis is not configured or unavailable.
        """
        return self._client
    
    def is_available(self) -> bool:
        """
        Checks if Redis cache is available and configured.
        Returns True if cache can be used, False otherwise.
        """
        return self._client is not None
    
    def get(self, key: str) -> Optional[Any]:
        """
        Retrieves value from cache by key.
        Returns deserialized value or None if not found.
        """
        if not self.is_available():
            return None
        
        try:
            value = self._client.get(key)
            if value:
                return json.loads(value) if isinstance(value, str) else value
            return None
        except Exception:
            return None
    
    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> bool:
        """
        Stores value in cache with optional TTL.
        Returns True if successful, False otherwise.
        """
        if not self.is_available():
            return False
        
        try:
            config = get_config()
            ttl = ttl or config.cache_ttl
            serialized = json.dumps(value) if not isinstance(value, str) else value
            self._client.setex(key, ttl, serialized)
            return True
        except Exception:
            return False
    
    def delete(self, key: str) -> bool:
        """
        Deletes key from cache.
        Returns True if successful, False otherwise.
        """
        if not self.is_available():
            return False
        
        try:
            self._client.delete(key)
            return True
        except Exception:
            return False
    
    def exists(self, key: str) -> bool:
        """
        Checks if key exists in cache.
        Returns True if key exists, False otherwise.
        """
        if not self.is_available():
            return False
        
        try:
            return self._client.exists(key) > 0
        except Exception:
            return False
    
    def delete_pattern(self, pattern: str) -> int:
        """
        Deletes all keys matching pattern.
        Returns number of keys deleted.
        """
        if not self.is_available():
            return 0
        
        try:
            keys = self._client.keys(pattern)
            if keys:
                return self._client.delete(*keys)
            return 0
        except Exception:
            return 0


@lru_cache()
def get_cache() -> CacheManager:
    """
    Factory function that returns cached CacheManager instance.
    Provides thread-safe access to cache connection.
    """
    return CacheManager()

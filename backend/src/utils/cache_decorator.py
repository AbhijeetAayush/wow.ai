"""
Cache decorator utilities for function result caching.
Implements Decorator pattern for transparent caching.
"""

from functools import wraps
from typing import Callable, Any, Optional
from core.cache import get_cache


def cached(key_prefix: str, ttl: Optional[int] = None, key_builder: Optional[Callable] = None):
    """
    Decorator that caches function results in Redis.
    Automatically generates cache keys and handles cache misses.
    
    Args:
        key_prefix: Prefix for cache key generation
        ttl: Time to live in seconds (uses default if None)
        key_builder: Optional function to build custom cache key from args
    """
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def async_wrapper(*args, **kwargs):
            cache = get_cache()
            
            if key_builder:
                cache_key = key_builder(*args, **kwargs)
            else:
                key_parts = [key_prefix] + [str(arg) for arg in args] + [f"{k}:{v}" for k, v in sorted(kwargs.items())]
                cache_key = ":".join(key_parts)
            
            cached_value = cache.get(cache_key)
            if cached_value is not None:
                return cached_value
            
            result = await func(*args, **kwargs)
            cache.set(cache_key, result, ttl)
            return result
        
        @wraps(func)
        def sync_wrapper(*args, **kwargs):
            cache = get_cache()
            
            if key_builder:
                cache_key = key_builder(*args, **kwargs)
            else:
                key_parts = [key_prefix] + [str(arg) for arg in args] + [f"{k}:{v}" for k, v in sorted(kwargs.items())]
                cache_key = ":".join(key_parts)
            
            cached_value = cache.get(cache_key)
            if cached_value is not None:
                return cached_value
            
            result = func(*args, **kwargs)
            cache.set(cache_key, result, ttl)
            return result
        
        if func.__code__.co_flags & 0x80:
            return async_wrapper
        return sync_wrapper
    
    return decorator


def invalidate_cache(pattern: str):
    """
    Decorator that invalidates cache keys matching pattern after function execution.
    Useful for cache invalidation on updates or deletes.
    
    Args:
        pattern: Redis key pattern to match for invalidation
    """
    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def async_wrapper(*args, **kwargs):
            result = await func(*args, **kwargs)
            cache = get_cache()
            cache.delete_pattern(pattern)
            return result
        
        @wraps(func)
        def sync_wrapper(*args, **kwargs):
            result = func(*args, **kwargs)
            cache = get_cache()
            cache.delete_pattern(pattern)
            return result
        
        if func.__code__.co_flags & 0x80:
            return async_wrapper
        return sync_wrapper
    
    return decorator

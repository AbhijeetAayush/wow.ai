"""
Application configuration management using environment variables.
Implements Singleton pattern for configuration access.
"""

import os
from typing import Optional
from functools import lru_cache


class Config:
    """
    Singleton configuration class that loads environment variables.
    Provides centralized access to application settings.
    """
    _instance: Optional['Config'] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialize()
        return cls._instance
    
    def _initialize(self):
        self.supabase_url = os.getenv('SUPABASE_URL', '')
        self.supabase_key = os.getenv('SUPABASE_KEY', '')
        self.allowed_origin = os.getenv('ALLOWED_ORIGIN', '*')
        self.environment = os.getenv('ENVIRONMENT', 'development')
        self.jwt_secret = os.getenv('JWT_SECRET', '')
        self.jwt_algorithm = os.getenv('JWT_ALGORITHM', 'HS256')
        self.jwt_expiration = int(os.getenv('JWT_EXPIRATION', '3600'))
        self.redis_url = os.getenv('UPSTASH_REDIS_REST_URL', '')
        self.redis_token = os.getenv('UPSTASH_REDIS_REST_TOKEN', '')
        self.cache_ttl = int(os.getenv('CACHE_TTL', '3600'))
        self.lastfm_api_key = os.getenv('LASTFM_API_KEY', '')
        self.youtube_api_key = os.getenv('YOUTUBE_API_KEY', '')
        self.mashup_queue_key = os.getenv('MASHUP_QUEUE_KEY', 'mashup:queue')
        self.mashup_worker_token = os.getenv('MASHUP_WORKER_TOKEN', '')
        self.mashup_output_bucket = os.getenv('MASHUP_OUTPUT_BUCKET', '')
        self.mashup_output_region = os.getenv('MASHUP_OUTPUT_REGION', '')
        self.mashup_output_prefix = os.getenv('MASHUP_OUTPUT_PREFIX', 'mashups/')
    
    def validate(self) -> bool:
        """
        Validates that required configuration values are present.
        Returns True if all required values are set, False otherwise.
        """
        required = [self.supabase_url, self.supabase_key]
        return all(required)


@lru_cache()
def get_config() -> Config:
    """
    Factory function that returns cached Config instance.
    Uses LRU cache to ensure singleton behavior.
    """
    return Config()

"""
Database connection management using Supabase client.
Implements Repository pattern for database operations.
"""

from typing import Optional
from functools import lru_cache
from supabase import create_client, Client
from core.config import get_config


class DatabaseManager:
    """
    Manages Supabase database connections.
    Implements Singleton pattern to ensure single connection instance.
    """
    _instance: Optional['DatabaseManager'] = None
    _client: Optional[Client] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialize()
        return cls._instance
    
    def _initialize(self):
        config = get_config()
        if config.validate():
            self._client = create_client(config.supabase_url, config.supabase_key)
    
    @property
    def client(self) -> Client:
        """
        Returns the Supabase client instance.
        Raises RuntimeError if client is not initialized.
        """
        if self._client is None:
            raise RuntimeError("Database client not initialized. Check configuration.")
        return self._client


@lru_cache()
def get_database() -> DatabaseManager:
    """
    Factory function that returns cached DatabaseManager instance.
    Provides thread-safe access to database connection.
    """
    return DatabaseManager()

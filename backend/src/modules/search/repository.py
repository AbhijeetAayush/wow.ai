"""
Repository for cached artists by language.
Handles database operations for permanent artist storage.
Redis cache handles expiration, database stores data permanently.
"""

from typing import Optional, List, Dict, Any
from datetime import datetime
from core.repository import BaseRepository


class CachedArtistsRepository(BaseRepository):
    """
    Repository for cached artist data by language.
    Stores artist data in database permanently.
    Redis cache layer handles expiration (7 days).
    """
    def __init__(self):
        super().__init__("cached_artists")
    
    def get_by_language(self, language_code: str) -> Optional[List[Dict[str, Any]]]:
        """
        Retrieves cached artists for a language from database.
        Returns None if not found.
        Data is stored permanently, Redis handles expiration.
        """
        record = self.get_by_field("language_code", language_code)
        if not record:
            return None
        
        return record.get("artist_data", [])
    
    def get_by_languages(self, language_codes: List[str]) -> Optional[List[Dict[str, Any]]]:
        """
        Retrieves cached artists for individual languages from database.
        Returns list of artist lists for each language.
        """
        results = []
        for lang_code in language_codes:
            record = self.get_by_language(lang_code)
            if record:
                results.extend(record)
        return results if results else None
    
    def save_for_language(self, language_code: str, artists: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Saves artists for a language permanently in database.
        Updates existing record or creates new one.
        Redis cache handles expiration separately.
        """
        existing = self.get_by_field("language_code", language_code)
        if existing:
            return self.update(existing["id"], {
                "artist_data": artists,
                "updated_at": datetime.now().isoformat()
            })
        else:
            return self.create({
                "language_code": language_code,
                "artist_data": artists
            })

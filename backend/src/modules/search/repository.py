"""
Repository for cached artists by language.
Handles database operations for artist caching with 7-day expiration.
"""

from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
from core.repository import BaseRepository


class CachedArtistsRepository(BaseRepository):
    """
    Repository for cached artist data by language.
    Stores artist data in database with 7-day expiration.
    """
    def __init__(self):
        super().__init__("cached_artists")
        self.cache_ttl_days = 7
    
    def get_by_language(self, language_code: str) -> Optional[List[Dict[str, Any]]]:
        """
        Retrieves cached artists for a language or language combination from database.
        Returns None if not found or expired.
        """
        record = self.get_by_field("language_code", language_code)
        if not record:
            return None
        
        expires_at = record.get("expires_at")
        if expires_at:
            try:
                if isinstance(expires_at, str):
                    expires_dt = datetime.fromisoformat(expires_at.replace('Z', '+00:00'))
                else:
                    expires_dt = expires_at
                
                if datetime.now(expires_dt.tzinfo) > expires_dt:
                    self.delete(record["id"])
                    return None
            except Exception:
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
        Saves artists for a language or language combination with 7-day expiration.
        Updates existing record or creates new one.
        """
        expires_at = (datetime.now() + timedelta(days=self.cache_ttl_days)).isoformat()
        
        existing = self.get_by_field("language_code", language_code)
        if existing:
            return self.update(existing["id"], {
                "artist_data": artists,
                "expires_at": expires_at,
                "updated_at": datetime.now().isoformat()
            })
        else:
            return self.create({
                "language_code": language_code,
                "artist_data": artists,
                "expires_at": expires_at
            })

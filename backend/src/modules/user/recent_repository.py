"""
Repository for recent plays per user.
Stores track payloads with most recent plays first.
"""

from typing import List, Dict, Any
from datetime import datetime
from core.repository import BaseRepository


class RecentPlaysRepository(BaseRepository):
    """
    Repository for recent plays with ordering and cleanup.
    Ensures newest plays appear first for each user.
    """
    def __init__(self):
        super().__init__("recent_plays")
    
    def list_recent(self, user_id: str, limit: int = 6, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Returns recent plays for a user ordered by played_at desc.
        """
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("user_id", user_id)
            .order("played_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or []
    
    def add_recent_play(self, user_id: str, deezer_id: str, track_data: Dict[str, Any], max_items: int = 50) -> Dict[str, Any]:
        """
        Inserts a recent play, removing existing duplicates and trimming old entries.
        """
        # Remove existing entry for the same track to keep a stack-like order
        self.db.table(self.table_name).delete().eq("user_id", user_id).eq("deezer_id", deezer_id).execute()
        
        record = self.create({
            "user_id": user_id,
            "deezer_id": deezer_id,
            "track_data": track_data,
            "played_at": datetime.now().isoformat()
        })
        
        # Trim older entries beyond max_items
        overflow = (
            self.db.table(self.table_name)
            .select("id")
            .eq("user_id", user_id)
            .order("played_at", desc=True)
            .range(max_items, max_items + 200)
            .execute()
        )
        if overflow.data:
            ids = [item["id"] for item in overflow.data if item.get("id")]
            if ids:
                self.db.table(self.table_name).delete().in_("id", ids).execute()
        
        return record

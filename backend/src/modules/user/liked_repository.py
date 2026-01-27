"""
Repository for liked tracks per user.
Stores track payloads with most recent likes first.
"""

from typing import List, Dict, Any, Optional
from datetime import datetime
from core.repository import BaseRepository


class LikedTracksRepository(BaseRepository):
    """
    Repository for liked tracks with ordering and uniqueness.
    """
    def __init__(self):
        super().__init__("liked_tracks")
    
    def list_liked(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("user_id", user_id)
            .order("liked_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or []
    
    def add_like(self, user_id: str, deezer_id: str, track_data: Dict[str, Any]) -> Dict[str, Any]:
        # Remove existing like to keep most recent like at top
        self.db.table(self.table_name).delete().eq("user_id", user_id).eq("deezer_id", deezer_id).execute()
        return self.create({
            "user_id": user_id,
            "deezer_id": deezer_id,
            "track_data": track_data,
            "liked_at": datetime.now().isoformat()
        })
    
    def remove_like(self, user_id: str, deezer_id: str) -> bool:
        result = self.db.table(self.table_name).delete().eq("user_id", user_id).eq("deezer_id", deezer_id).execute()
        return len(result.data or []) > 0
    
    def is_liked(self, user_id: str, deezer_id: str) -> bool:
        record = self.get_by_field("deezer_id", deezer_id)
        return bool(record and record.get("user_id") == user_id)

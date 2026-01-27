"""
Repository for user playlists.
Stores playlist metadata per user.
"""

from typing import List, Dict, Any, Optional
from datetime import datetime
from core.repository import BaseRepository


class PlaylistRepository(BaseRepository):
    """
    Repository for playlists with ordering and uniqueness.
    """
    def __init__(self):
        super().__init__("playlists")

    def list_playlists(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or []

    def get_by_user_and_name(self, user_id: str, name: str) -> Optional[Dict[str, Any]]:
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("user_id", user_id)
            .eq("name", name)
            .execute()
        )
        return result.data[0] if result.data else None

    def create_playlist(self, user_id: str, name: str) -> Dict[str, Any]:
        return self.create({
            "user_id": user_id,
            "name": name,
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat(),
        })

    def delete_playlist(self, playlist_id: str) -> bool:
        return self.delete(playlist_id)

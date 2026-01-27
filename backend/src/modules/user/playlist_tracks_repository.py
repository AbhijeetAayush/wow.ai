"""
Repository for playlist tracks per user.
Stores track payloads with most recent additions first.
"""

from typing import List, Dict, Any
from datetime import datetime
from core.repository import BaseRepository


class PlaylistTracksRepository(BaseRepository):
    """
    Repository for playlist tracks with ordering and uniqueness.
    """
    def __init__(self):
        super().__init__("playlist_tracks")

    def list_tracks(self, playlist_id: str, limit: int = 200, offset: int = 0) -> List[Dict[str, Any]]:
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("playlist_id", playlist_id)
            .order("added_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or []

    def add_track(self, user_id: str, playlist_id: str, deezer_id: str, track_data: Dict[str, Any]) -> Dict[str, Any]:
        # Remove existing entry to keep most recent addition at top
        self.db.table(self.table_name).delete().eq("playlist_id", playlist_id).eq("deezer_id", deezer_id).execute()
        return self.create({
            "user_id": user_id,
            "playlist_id": playlist_id,
            "deezer_id": deezer_id,
            "track_data": track_data,
            "added_at": datetime.now().isoformat(),
        })

    def list_tracks_by_user_id(self, user_id: str, limit: int = 300, offset: int = 0) -> List[Dict[str, Any]]:
        """Returns all playlist tracks for a user across playlists, ordered by added_at desc."""
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("user_id", user_id)
            .order("added_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or []

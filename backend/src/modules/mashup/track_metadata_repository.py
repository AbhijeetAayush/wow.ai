"""
Repository for track metadata caching used by mashup pipeline.
"""

from typing import Dict, Any, Optional
from datetime import datetime, timezone
from core.repository import BaseRepository


class TrackMetadataRepository(BaseRepository):
    def __init__(self):
        super().__init__("track_metadata")

    def get_by_deezer_id(self, deezer_id: str) -> Optional[Dict[str, Any]]:
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("deezer_id", deezer_id)
            .execute()
        )
        return result.data[0] if result.data else None

    def upsert_metadata(
        self,
        deezer_id: str,
        track_name: str,
        artist_name: str,
        metadata: Dict[str, Any]
    ) -> Dict[str, Any]:
        payload = {
            "deezer_id": deezer_id,
            "track_name": track_name,
            "artist_name": artist_name,
            "metadata": metadata or {},
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        result = (
            self.db.table(self.table_name)
            .upsert(payload, on_conflict="deezer_id")
            .execute()
        )
        return result.data[0] if result.data else payload

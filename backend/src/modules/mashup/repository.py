"""
Mashup repositories for job and metadata storage.
Provides database access for mashup job lifecycle.
"""

from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
from core.repository import BaseRepository
from core.exceptions import NotFoundError


class MashupJobRepository(BaseRepository):
    """
    Repository for mashup generation jobs.
    """
    def __init__(self):
        super().__init__("mashup_jobs")

    def create_job(self, user_id: str, track_ids: List[str], config: Dict[str, Any]) -> Dict[str, Any]:
        payload = {
            "user_id": user_id,
            "track_ids": track_ids,
            "config": config or {},
            "status": "queued",
            "progress": 0,
            "request_hash": (config or {}).get("request_hash"),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        return self.create(payload)

    def list_by_user(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or []

    def get_by_user_and_id(self, user_id: str, job_id: str) -> Optional[Dict[str, Any]]:
        result = (
            self.db.table(self.table_name)
            .select("*")
            .eq("user_id", user_id)
            .eq("id", job_id)
            .execute()
        )
        return result.data[0] if result.data else None

    def update_job(self, job_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        updates = {**updates, "updated_at": datetime.now(timezone.utc).isoformat()}
        updated = self.update(job_id, updates)
        if not updated:
            raise NotFoundError("Mashup job not found")
        return updated

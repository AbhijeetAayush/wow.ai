"""
Mashup service implementing job creation and status retrieval.
Keeps logic isolated from API layer.
"""

from typing import Dict, Any, List, Optional
import hashlib
from core.exceptions import ValidationError, NotFoundError
from modules.mashup.repository import MashupJobRepository
from modules.mashup.queue import MashupQueue
from modules.mashup.template_repository import MashupTemplateRepository
from modules.search.service import SearchService


class MashupService:
    """
    Service for mashup generation lifecycle.
    """
    def __init__(self):
        self.job_repo = MashupJobRepository()
        self.queue = MashupQueue()
        self.search_service = SearchService()
        self.template_repo = MashupTemplateRepository()

    def _hash_request(self, track_ids: List[str], config: Dict[str, Any]) -> str:
        import json

        payload = {"track_ids": track_ids, "config": config or {}}
        raw = hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()
        return raw

    def create_job(
        self,
        user_id: str,
        track_ids: List[str],
        config: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        if not track_ids or not isinstance(track_ids, list):
            raise ValidationError("track_ids must be a non-empty list")
        if len(track_ids) < 3 or len(track_ids) > 5:
            raise ValidationError("track_ids must contain between 3 and 5 items")

        normalized = []
        for t in track_ids:
            if not t or not isinstance(t, str):
                continue
            normalized.append(t.strip())
        normalized = [t for t in normalized if t]
        if len(normalized) < 3:
            raise ValidationError("track_ids must contain at least 3 valid items")

        job_config = config or {}
        request_hash = self._hash_request(normalized, job_config)

        # Reuse completed mashup for identical request when allowed
        if job_config.get("reuse", True):
            existing = (
                self.job_repo.db.table(self.job_repo.table_name)
                .select("*")
                .eq("request_hash", request_hash)
                .eq("status", "completed")
                .limit(1)
                .execute()
            )
            if existing.data:
                return existing.data[0]

        # Validate playback availability before enqueue
        for deezer_id in normalized:
            track = self.search_service.get_track_by_id(deezer_id)
            if not track:
                raise ValidationError(f"Track not found for deezer_id: {deezer_id}")
            track_name = track.get("track_name") or ""
            artist_name = track.get("artist_name") or ""
            video_id = self.search_service.get_playback_url(track_name, artist_name)
            if not video_id:
                raise ValidationError(f"Playback unavailable for deezer_id: {deezer_id}")

        job = self.job_repo.create_job(user_id, normalized, {**job_config, "request_hash": request_hash})
        self.queue.enqueue(str(job.get("id")))
        return job

    def list_jobs(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        return self.job_repo.list_by_user(user_id, limit=limit, offset=offset)

    def get_job(self, user_id: str, job_id: str) -> Dict[str, Any]:
        job = self.job_repo.get_by_user_and_id(user_id, job_id)
        if not job:
            raise NotFoundError("Mashup job not found")
        return job

    def list_templates(self) -> List[Dict[str, Any]]:
        templates = self.template_repo.list_templates()
        if templates:
            return templates
        # Default templates if none are stored
        return [
            {"id": "energy_build", "name": "Energy Build", "description": "Builds energy over time", "config": {"template": "energy_build"}},
            {"id": "vocal_focus", "name": "Vocal Focus", "description": "Prioritizes vocal hooks", "config": {"template": "vocal_focus"}},
            {"id": "instrumental_heavy", "name": "Instrumental Heavy", "description": "More instrumental layers", "config": {"template": "instrumental_heavy"}},
        ]

    def enqueue_metadata_only(self, user_id: str, track_ids: List[str]) -> None:
        normalized = [t.strip() for t in track_ids if isinstance(t, str) and t.strip()]
        if not normalized:
            return
        job = self.job_repo.create_job(user_id, normalized, {"mode": "metadata"})
        self.queue.enqueue(str(job.get("id")))

    def update_job_status(
        self,
        job_id: str,
        updates: Dict[str, Any]
    ) -> Dict[str, Any]:
        allowed = {"status", "progress", "output_url", "error", "stage"}
        sanitized = {k: v for k, v in (updates or {}).items() if k in allowed}
        if not sanitized:
            raise ValidationError("No valid status fields provided")
        if "progress" in sanitized:
            try:
                sanitized["progress"] = max(0, min(100, int(sanitized["progress"])))
            except Exception:
                sanitized["progress"] = 0
        return self.job_repo.update_job(job_id, sanitized)

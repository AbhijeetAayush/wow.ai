"""
Mashup service implementing job creation and status retrieval.
Keeps logic isolated from API layer.
"""

from typing import Dict, Any, List, Optional
from core.exceptions import ValidationError, NotFoundError
from modules.mashup.repository import MashupJobRepository


class MashupService:
    """
    Service for mashup generation lifecycle.
    """
    def __init__(self):
        self.job_repo = MashupJobRepository()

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
        return self.job_repo.create_job(user_id, normalized, job_config)

    def list_jobs(self, user_id: str, limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
        return self.job_repo.list_by_user(user_id, limit=limit, offset=offset)

    def get_job(self, user_id: str, job_id: str) -> Dict[str, Any]:
        job = self.job_repo.get_by_user_and_id(user_id, job_id)
        if not job:
            raise NotFoundError("Mashup job not found")
        return job

"""
Mashup worker stub.
This is a placeholder for the GPU pipeline and can be wired to a job queue.
"""

from typing import Optional
from modules.mashup.repository import MashupJobRepository


def mark_job_completed(job_id: str, output_url: str) -> None:
    """
    Marks a mashup job as completed with a final output URL.
    """
    repo = MashupJobRepository()
    repo.update_job(job_id, {"status": "completed", "progress": 100, "output_url": output_url})


def mark_job_failed(job_id: str, error: str) -> None:
    """
    Marks a mashup job as failed with an error message.
    """
    repo = MashupJobRepository()
    repo.update_job(job_id, {"status": "failed", "progress": 100, "error": error})


def mark_job_running(job_id: str, progress: int = 5) -> None:
    """
    Marks a mashup job as running (useful for background workers).
    """
    repo = MashupJobRepository()
    repo.update_job(job_id, {"status": "running", "progress": max(0, min(progress, 100))})

"""
Mashup queue helper using Upstash Redis when available.
Provides best-effort enqueue without breaking when Redis is unavailable.
"""

from typing import Optional
from core.cache import get_cache
from core.config import get_config


class MashupQueue:
    def __init__(self):
        self.cache = get_cache()
        self.config = get_config()

    def enqueue(self, job_id: str) -> bool:
        client = self.cache.client
        if not client:
            return False
        key = self.config.mashup_queue_key or "mashup:queue"
        for method in ("rpush", "lpush"):
            if hasattr(client, method):
                try:
                    getattr(client, method)(key, job_id)
                    return True
                except Exception:
                    continue
        return False

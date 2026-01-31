"""
Simple Upstash -> Modal queue consumer.
Polls Redis list and triggers Modal function for each job_id.
"""

import os
import sys
import time
from datetime import datetime

import modal
import requests


REDIS_URL = os.getenv("UPSTASH_REDIS_REST_URL", "")
REDIS_TOKEN = os.getenv("UPSTASH_REDIS_REST_TOKEN", "")
QUEUE_KEY = os.getenv("MASHUP_QUEUE_KEY", "mashup:queue")
POLL_INTERVAL = int(os.getenv("MASHUP_QUEUE_POLL_SECONDS", "3"))
IDLE_LOG_EVERY = int(os.getenv("MASHUP_QUEUE_LOG_EVERY", "20"))


def _log(message: str) -> None:
    timestamp = datetime.utcnow().isoformat(timespec="seconds")
    print(f"[{timestamp}] {message}", flush=True)


def pop_job_id() -> str | None:
    url = f"{REDIS_URL}/rpop/{QUEUE_KEY}"
    headers = {"Authorization": f"Bearer {REDIS_TOKEN}"}
    res = requests.get(url, headers=headers, timeout=10)
    if res.status_code != 200:
        _log(f"Upstash rpop failed ({res.status_code}).")
        return None
    try:
        data = res.json()
    except Exception:
        _log("Upstash response was not JSON.")
        return None
    if isinstance(data, dict) and "result" in data and data["result"]:
        return str(data["result"])
    return None


def main() -> None:
    if not REDIS_URL or not REDIS_TOKEN:
        _log("Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN.")
        sys.exit(1)
    _log(f"Queue key: {QUEUE_KEY}. Poll: {POLL_INTERVAL}s.")
    func = modal.Function.from_name("wow-mashup-worker", "process_job")
    idle_ticks = 0
    while True:
        try:
            job_id = pop_job_id()
        except Exception as exc:
            _log(f"Upstash error: {exc}")
            time.sleep(POLL_INTERVAL)
            continue
        if not job_id:
            idle_ticks += 1
            if IDLE_LOG_EVERY and idle_ticks % IDLE_LOG_EVERY == 0:
                _log("No jobs in queue.")
            time.sleep(POLL_INTERVAL)
            continue
        idle_ticks = 0
        _log(f"Dispatching job {job_id}.")
        try:
            func.call(job_id)
        except Exception as exc:
            _log(f"Modal invocation failed: {exc}")


if __name__ == "__main__":
    main()

"""
Mashup API routes.
Defines endpoints for mashup job creation and status.
"""

from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.concurrency import run_in_threadpool
from modules.mashup.service import MashupService
from modules.auth.service import AuthService
from core.config import get_config
from core.exceptions import AuthenticationError
from utils.response import success_response, error_response


router = APIRouter(prefix="/mashups", tags=["mashups"])
security_scheme = HTTPBearer()
mashup_service = MashupService()
auth_service = AuthService()
config = get_config()


async def get_current_user_id(credentials: HTTPAuthorizationCredentials = Depends(security_scheme)) -> str:
    """
    Extract user ID from JWT token (auth dependency).
    """
    try:
        token = credentials.credentials
        if not token:
            raise HTTPException(status_code=401, detail="No token provided")
        payload = await run_in_threadpool(auth_service.verify_token, token)
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token payload")
        return str(user_id)
    except HTTPException:
        raise
    except AuthenticationError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid or expired token: {str(e)}")


@router.post("")
async def create_mashup_job(
    body: Dict[str, Any],
    user_id: str = Depends(get_current_user_id)
):
    """
    Creates a new mashup generation job.
    """
    try:
        track_ids = (body or {}).get("track_ids") or []
        config = (body or {}).get("config") or {}
        job = await run_in_threadpool(mashup_service.create_job, user_id, track_ids, config)
        return success_response(data={"job": job})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("")
async def list_mashup_jobs(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(get_current_user_id)
):
    """
    Lists mashup jobs for the current user.
    """
    try:
        jobs = await run_in_threadpool(mashup_service.list_jobs, user_id, limit, offset)
        return success_response(data={"jobs": jobs, "count": len(jobs)})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("/templates")
async def list_mashup_templates():
    """
    Lists available mashup templates (defaults when DB is empty).
    """
    try:
        templates = await run_in_threadpool(mashup_service.list_templates)
        return success_response(data={"templates": templates})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("/{job_id}")
async def get_mashup_job(
    job_id: str,
    user_id: str = Depends(get_current_user_id)
):
    """
    Retrieves a mashup job status for the current user.
    """
    try:
        job = await run_in_threadpool(mashup_service.get_job, user_id, job_id)
        return success_response(data={"job": job})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.post("/{job_id}/status")
async def update_mashup_job_status(
    job_id: str,
    body: Dict[str, Any],
    x_worker_token: Optional[str] = Header(default=None)
):
    """
    Internal worker callback to update mashup job status.
    Protected by MASHUP_WORKER_TOKEN when configured.
    """
    try:
        if config.mashup_worker_token:
            if not x_worker_token or x_worker_token != config.mashup_worker_token:
                raise HTTPException(status_code=403, detail="Invalid worker token")
        updated = await run_in_threadpool(mashup_service.update_job_status, job_id, body or {})
        return success_response(data={"job": updated})
    except HTTPException:
        raise
    except Exception as e:
        return error_response(str(e), status_code=500)

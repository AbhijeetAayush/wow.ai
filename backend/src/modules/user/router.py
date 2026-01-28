"""
User management API routes.
Defines HTTP endpoints for user profile operations.
"""

from typing import Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.concurrency import run_in_threadpool
from modules.user.service import UserService
from modules.user.recommendation_service import RecommendationService
from modules.auth.service import AuthService
from core.exceptions import AuthenticationError
from utils.response import success_response, error_response

router = APIRouter(prefix="/users", tags=["users"])
security_scheme = HTTPBearer()
user_service = UserService()
recommendation_service = RecommendationService()
auth_service = AuthService()


async def get_current_user_id(credentials: HTTPAuthorizationCredentials = Depends(security_scheme)) -> str:
    """
    Dependency function to extract user ID from JWT token.
    Validates token and returns user ID for authenticated requests.
    Uses run_in_threadpool so blocking auth I/O does not block the event loop.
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


@router.get("/me")
async def get_current_user(user_id: str = Depends(get_current_user_id)):
    """
    Retrieves current user's profile information.
    Requires valid authentication token.
    """
    try:
        profile = await run_in_threadpool(user_service.get_user_profile, user_id)
        return success_response(data=profile)
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.put("/me/profile")
async def update_user_profile(
    profile_data: Dict[str, Any],
    user_id: str = Depends(get_current_user_id)
):
    """
    Updates current user's profile information.
    Requires valid authentication token.
    """
    try:
        updated_profile = await run_in_threadpool(
            user_service.update_profile, user_id, profile_data
        )
        return success_response(data=updated_profile)
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.post("/me/preferences")
async def save_user_preferences(
    preferences: Dict[str, Any],
    user_id: str = Depends(get_current_user_id)
):
    """
    Saves user preferences (languages, artists, etc.).
    Requires valid authentication token.
    Uses direct preference update (no full profile read-modify-write).
    """
    try:
        updated_profile = await run_in_threadpool(
            user_service.save_user_preferences, user_id, preferences or {}
        )
        return success_response(data=updated_profile)
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("/me/recent")
async def get_recent_plays(
    limit: int = Query(6, ge=1, le=50),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(get_current_user_id)
):
    """
    Retrieves recent plays for the current user.
    Returns most recent tracks first.
    """
    try:
        tracks = await run_in_threadpool(
            user_service.get_recent_plays, user_id, limit, offset
        )
        return success_response(data={"tracks": tracks, "count": len(tracks)})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.post("/me/recent")
async def add_recent_play(
    track: Dict[str, Any],
    user_id: str = Depends(get_current_user_id)
):
    """
    Adds a track to the user's recent plays.
    Moves existing track to top if already present.
    """
    try:
        record = await run_in_threadpool(user_service.add_recent_play, user_id, track)
        return success_response(data={"track": record.get("track_data", {})})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("/me/liked")
async def get_liked_tracks(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(get_current_user_id)
):
    """
    Retrieves liked tracks for the current user.
    """
    try:
        tracks = await run_in_threadpool(
            user_service.get_liked_tracks, user_id, limit, offset
        )
        return success_response(data={"tracks": tracks, "count": len(tracks)})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.post("/me/liked")
async def add_liked_track(
    track: Dict[str, Any],
    user_id: str = Depends(get_current_user_id)
):
    """
    Adds a track to the user's liked list.
    """
    try:
        record = await run_in_threadpool(user_service.add_liked_track, user_id, track)
        return success_response(data={"track": record.get("track_data", {})})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.delete("/me/liked/{deezer_id}")
async def remove_liked_track(
    deezer_id: str,
    user_id: str = Depends(get_current_user_id)
):
    """
    Removes a track from the user's liked list.
    """
    try:
        removed = await run_in_threadpool(
            user_service.remove_liked_track, user_id, deezer_id
        )
        return success_response(data={"removed": removed})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("/me/playlists")
async def get_playlists(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(get_current_user_id)
):
    """
    Retrieves playlists for the current user.
    """
    try:
        playlists = await run_in_threadpool(
            user_service.get_playlists, user_id, limit, offset
        )
        return success_response(data={"playlists": playlists, "count": len(playlists)})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.post("/me/playlists")
async def create_playlist(
    body: Dict[str, Any],
    user_id: str = Depends(get_current_user_id)
):
    """
    Creates a playlist for the current user.
    """
    try:
        name = (body or {}).get("name", "").strip()
        playlist = await run_in_threadpool(
            user_service.create_playlist, user_id, name
        )
        return success_response(data={"playlist": playlist})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("/me/playlists/{playlist_id}")
async def get_playlist_tracks(
    playlist_id: str,
    limit: int = Query(200, ge=1, le=500),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(get_current_user_id)
):
    """
    Retrieves tracks for a playlist.
    """
    try:
        tracks = await run_in_threadpool(
            user_service.get_playlist_tracks,
            user_id, playlist_id, limit, offset
        )
        return success_response(data={"tracks": tracks, "count": len(tracks)})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.post("/me/playlists/{playlist_id}/tracks")
async def add_track_to_playlist(
    playlist_id: str,
    track: Dict[str, Any],
    user_id: str = Depends(get_current_user_id)
):
    """
    Adds a track to a playlist.
    """
    try:
        record = await run_in_threadpool(
            user_service.add_track_to_playlist, user_id, playlist_id, track
        )
        return success_response(data={"track": record.get("track_data", {})})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.delete("/me/playlists/{playlist_id}")
async def delete_playlist(
    playlist_id: str,
    user_id: str = Depends(get_current_user_id)
):
    """
    Deletes a playlist for the current user.
    """
    try:
        removed = await run_in_threadpool(
            user_service.delete_playlist, user_id, playlist_id
        )
        return success_response(data={"removed": removed})
    except Exception as e:
        return error_response(str(e), status_code=500)


@router.get("/me/recommendations")
async def get_recommendations(
    limit: int = Query(30, ge=1, le=60),
    user_id: str = Depends(get_current_user_id)
):
    """
    Returns recommended tracks based on listening history (recent, liked, playlist)
    and language preferences. Uses mood/BPM from past tracks; does not use artist preference.
    """
    try:
        tracks = await run_in_threadpool(
            recommendation_service.get_recommendations, user_id, limit
        )
        return success_response(data={"tracks": tracks, "count": len(tracks)})
    except Exception as e:
        return error_response(str(e), status_code=500)

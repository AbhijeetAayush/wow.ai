"""
User management API routes.
Defines HTTP endpoints for user profile operations.
"""

from typing import Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from modules.user.service import UserService
from modules.auth.service import AuthService
from utils.response import success_response, error_response

router = APIRouter(prefix="/users", tags=["users"])
security_scheme = HTTPBearer()
user_service = UserService()
auth_service = AuthService()


def get_current_user_id(credentials: HTTPAuthorizationCredentials = Depends(security_scheme)) -> str:
    """
    Dependency function to extract user ID from JWT token.
    Validates token and returns user ID for authenticated requests.
    """
    try:
        token = credentials.credentials
        if not token:
            raise HTTPException(status_code=401, detail="No token provided")
        
        payload = auth_service.verify_token(token)
        # verify_token returns {"user_id": ..., "email": ...}
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token payload")
        return user_id
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid or expired token: {str(e)}")


@router.get("/me")
async def get_current_user(user_id: str = Depends(get_current_user_id)):
    """
    Retrieves current user's profile information.
    Requires valid authentication token.
    """
    try:
        profile = user_service.get_user_profile(user_id)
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
        updated_profile = user_service.update_profile(user_id, profile_data)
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
    """
    try:
        profile = user_service.get_user_profile(user_id)
        current_prefs = profile.get("profile", {}).get("preferences", {})
        current_prefs.update(preferences)
        
        updated_profile = user_service.update_profile(user_id, {"preferences": current_prefs})
        return success_response(data=updated_profile)
    except Exception as e:
        return error_response(str(e), status_code=500)

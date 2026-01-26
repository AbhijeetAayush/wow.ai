"""
Authentication API routes.
Defines HTTP endpoints for authentication operations.
"""

from fastapi import APIRouter, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi import Query
from core.validators import SignUpRequest, LoginRequest, TokenResponse, OAuthStartRequest, OAuthCallbackRequest
from core.exceptions import AuthenticationError, ValidationError
from modules.auth.service import AuthService
from utils.response import success_response, error_response

router = APIRouter(prefix="/auth", tags=["authentication"])
security_scheme = HTTPBearer()
auth_service = AuthService()


@router.post("/signup", response_model=TokenResponse)
async def signup(request: SignUpRequest):
    """
    User registration endpoint.
    Creates new user account and returns access token.
    """
    try:
        result = auth_service.signup(request)
        return success_response(data=result, status_code=201)
    except ValidationError as e:
        return error_response(str(e), status_code=400)
    except Exception as e:
        return error_response(f"Registration failed: {e}", status_code=500)


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """
    User authentication endpoint.
    Validates credentials and returns access token.
    """
    try:
        result = auth_service.login(request)
        return success_response(data=result)
    except AuthenticationError as e:
        return error_response(str(e), status_code=401)
    except Exception:
        return error_response("Login failed", status_code=500)


@router.get("/verify")
async def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security_scheme)):
    """
    Token verification endpoint.
    Validates JWT token and returns user information.
    """
    try:
        token = credentials.credentials
        payload = auth_service.verify_token(token)
        return success_response(data=payload)
    except AuthenticationError as e:
        return error_response(str(e), status_code=401)


@router.post("/oauth")
async def oauth_start(request: OAuthStartRequest):
    """
    OAuth start endpoint.
    Returns provider redirect URL.
    """
    try:
        result = auth_service.oauth_start(request)
        return success_response(data=result)
    except ValidationError as e:
        return error_response(str(e), status_code=400)
    except Exception:
        return error_response("OAuth start failed", status_code=500)


@router.get("/oauth/callback", response_model=TokenResponse)
async def oauth_callback(token: str = Query(..., min_length=1)):
    """
    OAuth callback endpoint.
    Validates access token and returns user info.
    """
    try:
        result = auth_service.oauth_callback(OAuthCallbackRequest(token=token))
        return success_response(data=result)
    except ValidationError as e:
        return error_response(str(e), status_code=400)
    except Exception as e:
        return error_response(f"OAuth callback failed: {e}", status_code=500)


@router.post("/oauth/callback", response_model=TokenResponse)
async def oauth_callback_post(request: OAuthCallbackRequest):
    """
    OAuth callback endpoint (POST).
    """
    try:
        result = auth_service.oauth_callback(request)
        return success_response(data=result)
    except ValidationError as e:
        return error_response(str(e), status_code=400)
    except Exception as e:
        return error_response(f"OAuth callback failed: {e}", status_code=500)

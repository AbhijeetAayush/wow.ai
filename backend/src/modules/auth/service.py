"""
Authentication service implementing business logic with caching.
Uses Strategy pattern for different authentication methods.
"""

from typing import Dict, Any, Optional
from core.database import get_database
from core.exceptions import AuthenticationError, ValidationError
from modules.auth.repository import UserRepository
from core.validators import SignUpRequest, LoginRequest, OAuthStartRequest, OAuthCallbackRequest


class AuthService:
    """
    Service class for authentication operations with token caching.
    Coordinates between repository and security layers.
    """
    def __init__(self):
        self.user_repo = UserRepository()
        self.db = get_database().client
    
    def _extract_session(self, auth_response: Any) -> Dict[str, Any]:
        session = getattr(auth_response, "session", None)
        if session is None:
            return {}
        if hasattr(session, "model_dump"):
            return session.model_dump()
        if hasattr(session, "dict"):
            return session.dict()
        if isinstance(session, dict):
            return session
        return {
            "access_token": getattr(session, "access_token", None),
            "refresh_token": getattr(session, "refresh_token", None),
            "expires_in": getattr(session, "expires_in", None),
            "token_type": getattr(session, "token_type", "bearer"),
        }

    def _ensure_user_record(self, user_id: str, email: str, name: str) -> Dict[str, Any]:
        existing_user = self.user_repo.get_by_email(email)
        if existing_user:
            return existing_user
        return self.user_repo.create_user_with_id(user_id=user_id, email=email, name=name)

    def signup(self, request: SignUpRequest) -> Dict[str, Any]:
        """
        Handles user registration.
        Creates new user account with hashed password.
        """
        existing_user = self.user_repo.get_by_email(request.email)
        if existing_user:
            raise ValidationError("User with this email already exists")

        auth_response = self.db.auth.sign_up({
            "email": request.email,
            "password": request.password,
        })

        if getattr(auth_response, "user", None) is None:
            raise AuthenticationError("Failed to create user")

        if getattr(auth_response, "session", None) is None:
            auth_response = self.db.auth.sign_in_with_password({
                "email": request.email,
                "password": request.password,
            })

        session_data = self._extract_session(auth_response)
        access_token = session_data.get("access_token")
        if not access_token:
            raise AuthenticationError("Failed to create session")

        user = auth_response.user
        name = request.name or (user.email.split("@")[0] if user and user.email else "User")
        user_record = self._ensure_user_record(user.id, user.email, name)

        return {
            "access_token": access_token,
            "refresh_token": session_data.get("refresh_token"),
            "expires_in": session_data.get("expires_in"),
            "token_type": session_data.get("token_type", "bearer"),
            "user_id": str(user_record["id"]),
            "email": user_record["email"],
            "name": user_record.get("name"),
        }
    
    def login(self, request: LoginRequest) -> Dict[str, Any]:
        """
        Handles user authentication with token caching.
        Validates credentials and returns access token.
        """
        auth_response = self.db.auth.sign_in_with_password({
            "email": request.email,
            "password": request.password,
        })

        if getattr(auth_response, "user", None) is None or getattr(auth_response, "session", None) is None:
            raise AuthenticationError("Invalid email or password")

        session_data = self._extract_session(auth_response)
        access_token = session_data.get("access_token")
        if not access_token:
            raise AuthenticationError("Invalid email or password")

        user = auth_response.user
        name = user.user_metadata.get("full_name") if user and getattr(user, "user_metadata", None) else user.email.split("@")[0]
        user_record = self._ensure_user_record(user.id, user.email, name)

        return {
            "access_token": access_token,
            "refresh_token": session_data.get("refresh_token"),
            "expires_in": session_data.get("expires_in"),
            "token_type": session_data.get("token_type", "bearer"),
            "user_id": str(user_record["id"]),
            "email": user_record["email"],
            "name": user_record.get("name"),
        }
    
    def verify_token(self, token: str) -> Dict[str, Any]:
        """
        Verifies and decodes JWT token with caching.
        Returns token payload if valid.
        """
        try:
            user_response = self.db.auth.get_user(token)
        except Exception:
            raise AuthenticationError("Invalid or expired token")

        user = getattr(user_response, "user", None)
        if user is None:
            raise AuthenticationError("Invalid or expired token")

        return {
            "user_id": user.id,
            "email": user.email,
        }
    
    def oauth_start(self, request: OAuthStartRequest) -> Dict[str, Any]:
        """
        Generates OAuth URL for provider.
        Uses Supabase OAuth flow.
        """
        options = {}
        if request.redirect_url:
            options["redirect_to"] = request.redirect_url

        response = self.db.auth.sign_in_with_oauth({
            "provider": request.provider,
            "options": options,
        })

        return {"auth_url": response.url}

    def oauth_callback(self, request: OAuthCallbackRequest) -> Dict[str, Any]:
        """
        Handles OAuth callback using Supabase access token.
        Ensures user record exists and returns user info.
        """
        try:
            user_response = self.db.auth.get_user(request.token)
        except Exception as e:
            raise AuthenticationError(f"Failed to verify token: {e}")

        user = getattr(user_response, "user", None)
        if user is None:
            raise AuthenticationError("Invalid or expired token")

        name = None
        if getattr(user, "user_metadata", None):
            name = user.user_metadata.get("full_name") or user.user_metadata.get("name")
        if not name and user.email:
            name = user.email.split("@")[0]

        user_record = self._ensure_user_record(user.id, user.email, name or "User")

        return {
            "access_token": request.token,
            "token_type": "bearer",
            "user_id": str(user_record["id"]),
            "email": user_record["email"],
            "name": user_record.get("name"),
        }
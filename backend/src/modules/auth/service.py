"""
Authentication service implementing business logic with caching.
Uses Strategy pattern for different authentication methods.
"""

from typing import Dict, Any, Optional
from core.security import get_security_service
from core.cache import get_cache
from core.exceptions import AuthenticationError, ValidationError
from modules.auth.repository import UserRepository
from core.validators import SignUpRequest, LoginRequest


class AuthService:
    """
    Service class for authentication operations with token caching.
    Coordinates between repository and security layers.
    """
    def __init__(self):
        self.user_repo = UserRepository()
        self.security = get_security_service()
        self.cache = get_cache()
        self.token_cache_ttl = 3600
    
    def signup(self, request: SignUpRequest) -> Dict[str, Any]:
        """
        Handles user registration.
        Creates new user account with hashed password.
        """
        existing_user = self.user_repo.get_by_email(request.email)
        if existing_user:
            raise ValidationError("User with this email already exists")
        
        hashed_password = self.security.hash_password(request.password)
        user = self.user_repo.create_user(
            email=request.email,
            name=request.name,
            hashed_password=hashed_password
        )
        
        access_token = self.security.create_access_token(
            user_id=str(user["id"]),
            email=user["email"]
        )
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user_id": str(user["id"]),
            "email": user["email"],
            "name": user["name"]
        }
    
    def login(self, request: LoginRequest) -> Dict[str, Any]:
        """
        Handles user authentication with token caching.
        Validates credentials and returns access token.
        """
        user = self.user_repo.get_by_email(request.email)
        if not user:
            raise AuthenticationError("Invalid email or password")
        
        if not self.security.verify_password(request.password, user["password_hash"]):
            raise AuthenticationError("Invalid email or password")
        
        user_id = str(user["id"])
        token_cache_key = f"token:user:{user_id}"
        
        cached_token = self.cache.get(token_cache_key)
        if cached_token:
            return cached_token
        
        access_token = self.security.create_access_token(
            user_id=user_id,
            email=user["email"]
        )
        
        result = {
            "access_token": access_token,
            "token_type": "bearer",
            "user_id": user_id,
            "email": user["email"],
            "name": user["name"]
        }
        
        self.cache.set(token_cache_key, result, self.token_cache_ttl)
        return result
    
    def verify_token(self, token: str) -> Dict[str, Any]:
        """
        Verifies and decodes JWT token with caching.
        Returns token payload if valid.
        """
        token_cache_key = f"token:verify:{token[:20]}"
        cached_payload = self.cache.get(token_cache_key)
        if cached_payload:
            return cached_payload
        
        payload = self.security.verify_token(token)
        self.cache.set(token_cache_key, payload, 300)
        return payload
    
    def invalidate_user_tokens(self, user_id: str):
        """
        Invalidates all cached tokens for a user.
        Useful for logout or security events.
        """
        self.cache.delete_pattern(f"token:user:{user_id}*")

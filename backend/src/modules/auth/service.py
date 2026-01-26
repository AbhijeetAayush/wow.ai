"""
Authentication service implementing business logic.
Uses Strategy pattern for different authentication methods.
"""

from typing import Dict, Any, Optional
from core.security import get_security_service
from core.exceptions import AuthenticationError, ValidationError
from modules.auth.repository import UserRepository
from core.validators import SignUpRequest, LoginRequest


class AuthService:
    """
    Service class for authentication operations.
    Coordinates between repository and security layers.
    """
    def __init__(self):
        self.user_repo = UserRepository()
        self.security = get_security_service()
    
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
        Handles user authentication.
        Validates credentials and returns access token.
        """
        user = self.user_repo.get_by_email(request.email)
        if not user:
            raise AuthenticationError("Invalid email or password")
        
        if not self.security.verify_password(request.password, user["password_hash"]):
            raise AuthenticationError("Invalid email or password")
        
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
    
    def verify_token(self, token: str) -> Dict[str, Any]:
        """
        Verifies and decodes JWT token.
        Returns token payload if valid.
        """
        return self.security.verify_token(token)

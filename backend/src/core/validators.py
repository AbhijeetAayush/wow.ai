"""
Input validation utilities using Pydantic models.
Implements validation strategy pattern for different data types.
"""

import re
from typing import Optional
from pydantic import BaseModel, EmailStr, validator, Field
from core.exceptions import ValidationError


class EmailValidator:
    """
    Validates email addresses using regex pattern.
    Provides reusable email validation logic.
    """
    EMAIL_PATTERN = re.compile(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')
    
    @classmethod
    def validate(cls, email: str) -> bool:
        """
        Validates email format using regex pattern.
        Returns True if email is valid, False otherwise.
        """
        return bool(cls.EMAIL_PATTERN.match(email))


class PasswordValidator:
    """
    Validates password strength and requirements.
    Enforces password policy rules.
    """
    MIN_LENGTH = 8
    
    @classmethod
    def validate(cls, password: str):
        """
        Validates password against strength requirements.
        Returns tuple of (is_valid, error_message).
        """
        if len(password) < cls.MIN_LENGTH:
            return False, f"Password must be at least {cls.MIN_LENGTH} characters"
        return True, None


class SignUpRequest(BaseModel):
    """
    Request model for user sign up.
    Validates sign up form data.
    """
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8)
    confirm_password: str
    
    @validator('name')
    def validate_name(cls, v):
        if not v.strip():
            raise ValueError("Name cannot be empty")
        return v.strip()
    
    @validator('password')
    def validate_password(cls, v):
        is_valid, error = PasswordValidator.validate(v)
        if not is_valid:
            raise ValueError(error)
        return v
    
    @validator('confirm_password')
    def validate_confirm_password(cls, v, values):
        if 'password' in values and v != values['password']:
            raise ValueError("Passwords do not match")
        return v


class LoginRequest(BaseModel):
    """
    Request model for user login.
    Validates login credentials.
    """
    email: EmailStr
    password: str = Field(..., min_length=1)


class OAuthStartRequest(BaseModel):
    """
    Request model for OAuth start.
    Validates OAuth provider and redirect URL.
    """
    provider: str = Field(..., pattern="^(google|apple)$")
    redirect_url: Optional[str] = None


class OAuthCallbackRequest(BaseModel):
    """
    Request model for OAuth callback.
    Validates access token.
    """
    token: str


class TokenResponse(BaseModel):
    """
    Response model for authentication tokens.
    Standardizes token response format.
    """
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str
    name: Optional[str] = None
    refresh_token: Optional[str] = None
    expires_in: Optional[int] = None
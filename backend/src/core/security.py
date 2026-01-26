"""
Security utilities for authentication and authorization.
Implements Strategy pattern for different authentication methods.
"""

from datetime import datetime, timedelta
from typing import Optional, Dict, Any
from jose import JWTError, jwt
from passlib.context import CryptContext
from core.config import get_config
from core.exceptions import AuthenticationError


class PasswordHasher:
    """
    Handles password hashing and verification.
    Uses bcrypt for secure password storage.
    """
    def __init__(self):
        self.pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
    
    def hash(self, password: str) -> str:
        """
        Hashes a plain text password using bcrypt.
        Returns the hashed password string.
        """
        return self.pwd_context.hash(password)
    
    def verify(self, plain_password: str, hashed_password: str) -> bool:
        """
        Verifies a plain password against a hashed password.
        Returns True if passwords match, False otherwise.
        """
        return self.pwd_context.verify(plain_password, hashed_password)


class TokenManager:
    """
    Manages JWT token creation and validation.
    Handles token encoding, decoding, and expiration.
    """
    def __init__(self):
        self.config = get_config()
    
    def create_token(self, data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
        """
        Creates a JWT token with provided data.
        Uses configured secret and algorithm for signing.
        """
        to_encode = data.copy()
        expire = datetime.utcnow() + (expires_delta or timedelta(seconds=self.config.jwt_expiration))
        to_encode.update({"exp": expire})
        return jwt.encode(to_encode, self.config.jwt_secret, algorithm=self.config.jwt_algorithm)
    
    def decode_token(self, token: str) -> Dict[str, Any]:
        """
        Decodes and validates a JWT token.
        Raises AuthenticationError if token is invalid or expired.
        """
        try:
            payload = jwt.decode(token, self.config.jwt_secret, algorithms=[self.config.jwt_algorithm])
            return payload
        except JWTError:
            raise AuthenticationError("Invalid or expired token")


class SecurityService:
    """
    Main security service that coordinates authentication operations.
    Provides unified interface for security-related operations.
    """
    def __init__(self):
        self.password_hasher = PasswordHasher()
        self.token_manager = TokenManager()
    
    def hash_password(self, password: str) -> str:
        return self.password_hasher.hash(password)
    
    def verify_password(self, plain_password: str, hashed_password: str) -> bool:
        return self.password_hasher.verify(plain_password, hashed_password)
    
    def create_access_token(self, user_id: str, email: str) -> str:
        """
        Creates an access token for authenticated user.
        Includes user ID and email in token payload.
        """
        data = {"sub": user_id, "email": email}
        return self.token_manager.create_token(data)
    
    def verify_token(self, token: str) -> Dict[str, Any]:
        return self.token_manager.decode_token(token)


def get_security_service() -> SecurityService:
    """
    Factory function that returns SecurityService instance.
    Provides dependency injection for security operations.
    """
    return SecurityService()

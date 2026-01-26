"""
User repository for authentication operations.
Extends BaseRepository with user-specific queries.
"""

from typing import Optional, Dict, Any
from core.repository import BaseRepository
from core.exceptions import NotFoundError


class UserRepository(BaseRepository):
    """
    Repository for user data operations.
    Provides user-specific database queries.
    """
    def __init__(self):
        super().__init__("users")
    
    def get_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        """
        Retrieves user by email address.
        Returns user data if found, None otherwise.
        """
        return self.get_by_field("email", email)
    
    def create_user(self, email: str, name: str, hashed_password: str) -> Dict[str, Any]:
        """
        Creates a new user record.
        Returns the created user with generated ID.
        """
        user_data = {
            "email": email,
            "name": name,
            "password_hash": hashed_password,
            "created_at": "now()"
        }
        return self.create(user_data)
    
    def update_password(self, user_id: str, new_password_hash: str) -> Dict[str, Any]:
        """
        Updates user password hash.
        Returns updated user record.
        """
        return self.update(user_id, {"password_hash": new_password_hash})

"""
User service implementing user management business logic.
Handles user profile operations and data validation.
"""

from typing import Dict, Any, Optional
from modules.user.repository import UserProfileRepository
from modules.auth.repository import UserRepository
from core.exceptions import NotFoundError


class UserService:
    """
    Service class for user management operations.
    Coordinates between repositories and business logic.
    """
    def __init__(self):
        self.user_repo = UserRepository()
        self.profile_repo = UserProfileRepository()
    
    def get_user_profile(self, user_id: str) -> Dict[str, Any]:
        """
        Retrieves complete user profile information.
        Combines user account and profile data.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        profile = self.profile_repo.get_by_user_id(user_id)
        
        return {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "profile": profile or {}
        }
    
    def update_profile(self, user_id: str, profile_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Updates user profile information.
        Creates profile if it doesn't exist.
        """
        user = self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        
        return self.profile_repo.update_profile(user_id, profile_data)

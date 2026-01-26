"""
User profile repository for user management operations.
Extends BaseRepository with profile-specific queries.
"""

from typing import Optional, Dict, Any
from core.repository import BaseRepository


class UserProfileRepository(BaseRepository):
    """
    Repository for user profile operations.
    Handles user profile data management.
    """
    def __init__(self):
        super().__init__("user_profiles")
    
    def get_by_user_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        """
        Retrieves user profile by user ID.
        Returns profile data if found, None otherwise.
        """
        return self.get_by_field("user_id", user_id)
    
    def create_profile(self, user_id: str, profile_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Creates a new user profile.
        Associates profile with user account.
        """
        profile_data["user_id"] = user_id
        return self.create(profile_data)
    
    def update_profile(self, user_id: str, profile_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Updates user profile information.
        Returns updated profile data.
        """
        profile = self.get_by_user_id(user_id)
        if not profile:
            return self.create_profile(user_id, profile_data)
        return self.update(profile["id"], profile_data)

"""
Base repository class implementing Repository pattern.
Provides common database operations for all repositories.
"""

from typing import Generic, TypeVar, Optional, List, Dict, Any
from core.database import get_database
from core.exceptions import DatabaseError, NotFoundError

T = TypeVar('T')


class BaseRepository(Generic[T]):
    """
    Abstract base repository providing common database operations.
    Implements Template Method pattern for CRUD operations.
    """
    def __init__(self, table_name: str):
        self.table_name = table_name
        self.db = get_database().client
    
    def create(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Creates a new record in the database.
        Returns the created record with generated ID.
        """
        try:
            result = self.db.table(self.table_name).insert(data).execute()
            if result.data:
                return result.data[0]
            raise DatabaseError("Failed to create record")
        except Exception as e:
            raise DatabaseError(f"Database error: {str(e)}")
    
    def get_by_id(self, record_id: str) -> Optional[Dict[str, Any]]:
        """
        Retrieves a record by its ID.
        Returns None if record not found.
        """
        try:
            result = self.db.table(self.table_name).select("*").eq("id", record_id).execute()
            return result.data[0] if result.data else None
        except Exception as e:
            raise DatabaseError(f"Database error: {str(e)}")
    
    def get_by_field(self, field: str, value: Any) -> Optional[Dict[str, Any]]:
        """
        Retrieves a record by a specific field value.
        Returns None if record not found.
        """
        try:
            result = self.db.table(self.table_name).select("*").eq(field, value).execute()
            return result.data[0] if result.data else None
        except Exception as e:
            raise DatabaseError(f"Database error: {str(e)}")
    
    def update(self, record_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Updates an existing record by ID.
        Returns the updated record.
        """
        try:
            result = self.db.table(self.table_name).update(data).eq("id", record_id).execute()
            if result.data:
                return result.data[0]
            raise NotFoundError(f"Record with id {record_id} not found")
        except NotFoundError:
            raise
        except Exception as e:
            raise DatabaseError(f"Database error: {str(e)}")
    
    def delete(self, record_id: str) -> bool:
        """
        Deletes a record by ID.
        Returns True if deletion was successful.
        """
        try:
            result = self.db.table(self.table_name).delete().eq("id", record_id).execute()
            return len(result.data) > 0
        except Exception as e:
            raise DatabaseError(f"Database error: {str(e)}")
    
    def list_all(self, limit: int = 100, offset: int = 0) -> List[Dict[str, Any]]:
        """
        Retrieves a list of records with pagination.
        Returns list of records up to the specified limit.
        """
        try:
            result = self.db.table(self.table_name).select("*").range(offset, offset + limit - 1).execute()
            return result.data
        except Exception as e:
            raise DatabaseError(f"Database error: {str(e)}")

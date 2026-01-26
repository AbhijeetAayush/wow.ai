"""
Custom exception classes for application error handling.
Implements exception hierarchy following OOP principles.
"""


class WowException(Exception):
    """
    Base exception class for all application exceptions.
    Provides common structure for error handling.
    """
    def __init__(self, message: str, status_code: int = 500):
        self.message = message
        self.status_code = status_code
        super().__init__(self.message)


class ValidationError(WowException):
    """
    Raised when input validation fails.
    Used for request payload validation errors.
    """
    def __init__(self, message: str):
        super().__init__(message, status_code=400)


class AuthenticationError(WowException):
    """
    Raised when authentication fails.
    Used for invalid credentials or missing tokens.
    """
    def __init__(self, message: str = "Authentication failed"):
        super().__init__(message, status_code=401)


class AuthorizationError(WowException):
    """
    Raised when user lacks required permissions.
    Used for unauthorized access attempts.
    """
    def __init__(self, message: str = "Access denied"):
        super().__init__(message, status_code=403)


class NotFoundError(WowException):
    """
    Raised when requested resource is not found.
    Used for missing records or endpoints.
    """
    def __init__(self, message: str = "Resource not found"):
        super().__init__(message, status_code=404)


class DatabaseError(WowException):
    """
    Raised when database operations fail.
    Used for connection or query execution errors.
    """
    def __init__(self, message: str = "Database operation failed"):
        super().__init__(message, status_code=500)

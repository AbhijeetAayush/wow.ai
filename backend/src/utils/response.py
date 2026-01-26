"""
Response utility functions for standardizing API responses.
Implements consistent response format across all endpoints.
"""

from typing import Any, Optional, Dict
from fastapi.responses import JSONResponse


class ResponseBuilder:
    """
    Builder class for constructing standardized API responses.
    Implements Builder pattern for response creation.
    """
    def __init__(self):
        self.data: Optional[Any] = None
        self.message: Optional[str] = None
        self.status_code: int = 200
    
    def with_data(self, data: Any) -> 'ResponseBuilder':
        self.data = data
        return self
    
    def with_message(self, message: str) -> 'ResponseBuilder':
        self.message = message
        return self
    
    def with_status(self, status_code: int) -> 'ResponseBuilder':
        self.status_code = status_code
        return self
    
    def build(self) -> JSONResponse:
        """
        Constructs the final JSON response.
        Returns standardized response format.
        """
        response: Dict[str, Any] = {"success": True}
        if self.data is not None:
            response["data"] = self.data
        if self.message:
            response["message"] = self.message
        return JSONResponse(content=response, status_code=self.status_code)


def success_response(data: Any = None, message: Optional[str] = None, status_code: int = 200) -> JSONResponse:
    """
    Creates a success response with optional data and message.
    Provides convenient function for success responses.
    """
    builder = ResponseBuilder().with_status(status_code)
    if data is not None:
        builder.with_data(data)
    if message:
        builder.with_message(message)
    return builder.build()


def error_response(message: str, status_code: int = 400) -> JSONResponse:
    """
    Creates an error response with message and status code.
    Provides convenient function for error responses.
    """
    return JSONResponse(
        content={"success": False, "error": message},
        status_code=status_code
    )

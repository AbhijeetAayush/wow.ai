"""
Exception handling middleware for FastAPI application.
Provides centralized error handling across all endpoints.
"""

import traceback
from fastapi import Request
from fastapi.responses import JSONResponse
from core.exceptions import WowException


def exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """
    Global exception handler for FastAPI application.
    Converts exceptions to standardized JSON responses.
    """
    if isinstance(exc, WowException):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": exc.message, "status_code": exc.status_code}
        )
    print(f"Unhandled exception: {exc}")
    print(traceback.format_exc())
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error", "status_code": 500}
    )

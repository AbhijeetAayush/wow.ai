"""
Main FastAPI application entry point.
Configures application, middleware, and routes.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from core.config import get_config
from core.exceptions import WowException
from core.middleware import exception_handler
from modules.auth.router import router as auth_router
from modules.user.router import router as user_router

app = FastAPI(title="WOW Music API", version="1.0.0")
config = get_config()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.allowed_origin] if config.allowed_origin != "*" else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(WowException, exception_handler)
app.add_exception_handler(Exception, exception_handler)

app.include_router(auth_router)
app.include_router(user_router)


@app.get("/health")
async def health_check():
    """
    Health check endpoint for monitoring.
    Returns application status and configuration validation.
    """
    return {
        "status": "healthy",
        "database_configured": config.validate()
    }

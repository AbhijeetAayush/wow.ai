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
from modules.search.router import router as search_router
from modules.mashup.router import router as mashup_router

app = FastAPI(title="WOW Music API", version="1.0.0")
config = get_config()

if config.allowed_origin == "*":
    allow_origin_regex = r".*"
    allow_creds = False
else:
    allow_origin_regex = None
    allowed_origins = [config.allowed_origin]
    allow_creds = True

if allow_origin_regex:
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=allow_origin_regex,
        allow_credentials=allow_creds,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allow_headers=["*"],
        expose_headers=["*"],
        max_age=600,
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=allow_creds,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allow_headers=["*"],
        expose_headers=["*"],
        max_age=600,
    )

app.add_exception_handler(WowException, exception_handler)
app.add_exception_handler(Exception, exception_handler)

app.include_router(auth_router)
app.include_router(user_router)
app.include_router(search_router)
app.include_router(mashup_router)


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

"""
AWS Lambda handler for FastAPI application.
Adapts FastAPI app for serverless execution using Mangum.
"""

from mangum import Mangum
from app import app

handler = Mangum(app, lifespan="off")

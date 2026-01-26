"""
Search API routes.
Defines HTTP endpoints for music track search and metadata operations.
"""

from fastapi import APIRouter, Query
from typing import List, Dict, Any
from modules.search.service import SearchService
from utils.response import success_response, error_response
from core.exceptions import DatabaseError

router = APIRouter(prefix="/api/search", tags=["search"])
search_service = SearchService()


@router.get("")
async def search_tracks(
    q: str = Query(..., description="Search query for tracks", min_length=1),
    limit: int = Query(20, description="Number of results to return", ge=1, le=50)
):
    """
    Search endpoint for finding music tracks using Deezer API.
    Returns track metadata: track_name, artist_name, album_art_url, deezer_id, duration_ms, bpm.
    """
    try:
        results = search_service.search(q, limit)
        return success_response(data={"tracks": results, "query": q, "count": len(results)})
    except DatabaseError as e:
        return error_response(str(e), status_code=500)
    except Exception as e:
        return error_response("Search failed", status_code=500)


@router.get("/track/{deezer_id}")
async def get_track_details(
    deezer_id: str,
    track_name: str = Query(..., description="Track name"),
    artist_name: str = Query(..., description="Artist name")
):
    """
    Gets detailed track information.
    Combines data from Last.fm and TheAudioDB for artist info, top tracks, and visuals.
    """
    try:
        details = search_service.get_track_details(track_name, artist_name, deezer_id)
        return success_response(data=details)
    except Exception as e:
        return error_response("Failed to get track details", status_code=500)


@router.get("/playback")
async def get_playback_url(
    track_name: str = Query(..., description="Track name"),
    artist_name: str = Query(..., description="Artist name")
):
    """
    Gets YouTube video ID for audio playback.
    Returns video ID that can be used for audio streaming.
    """
    try:
        video_id = search_service.get_playback_url(track_name, artist_name)
        if video_id:
            return success_response(data={"video_id": video_id, "youtube_url": f"https://www.youtube.com/watch?v={video_id}"})
        return error_response("No video found", status_code=404)
    except Exception as e:
        return error_response("Failed to get playback URL", status_code=500)

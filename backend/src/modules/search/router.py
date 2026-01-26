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


@router.get("/artists")
async def search_artists(
    q: str = Query(..., description="Search query for artists", min_length=1),
    limit: int = Query(20, description="Number of results to return", ge=1, le=50)
):
    """
    Search endpoint for finding artists using Deezer API.
    Returns artist metadata with images.
    """
    try:
        results = search_service.search_artists(q, limit)
        return success_response(data={"artists": results, "query": q, "count": len(results)})
    except Exception as e:
        return error_response("Artist search failed", status_code=500)


@router.get("/artists/by-language")
async def get_artists_by_language(
    language_codes: str = Query(..., description="Comma-separated language codes (e.g., 'en,hi,ko')"),
    artist_names: str = Query(..., description="Comma-separated list of artist names per language, format: 'lang1:name1,name2|lang2:name3,name4'")
):
    """
    Gets artists for multiple languages with database caching (7 days).
    Stores by language combination, ensures popular artists come first.
    Uses cached data if available, otherwise fetches and caches.
    """
    try:
        lang_list = [code.strip() for code in language_codes.split(",") if code.strip()]
        
        # Parse artist names by language: "en:Ed Sheeran,Taylor Swift|hi:Arijit Singh"
        artist_names_by_lang = {}
        if artist_names:
            for lang_group in artist_names.split("|"):
                if ":" in lang_group:
                    lang, names = lang_group.split(":", 1)
                    lang = lang.strip()
                    artist_names_by_lang[lang] = [name.strip() for name in names.split(",") if name.strip()]
        
        results = search_service.get_artists_by_languages(lang_list, artist_names_by_lang)
        return success_response(data={"artists": results, "language_codes": lang_list, "count": len(results)})
    except Exception as e:
        return error_response(f"Failed to get artists by language: {str(e)}", status_code=500)


@router.get("/personalized")
async def get_personalized_tracks(
    languages: str = Query(..., description="Comma-separated list of languages"),
    artists: str = Query("", description="Comma-separated list of artist names"),
    limit: int = Query(20, description="Number of results to return", ge=1, le=50)
):
    """
    Gets personalized tracks based on user's language and artist preferences.
    Returns combined tracks from selected languages and artists.
    """
    try:
        language_list = [lang.strip() for lang in languages.split(",") if lang.strip()]
        artist_list = [artist.strip() for artist in artists.split(",") if artist.strip()] if artists else []
        
        all_tracks = []
        
        for language in language_list:
            tracks = search_service.get_tracks_by_language(language, limit // len(language_list) if language_list else limit)
            all_tracks.extend(tracks)
        
        if artist_list:
            artist_tracks = search_service.get_tracks_by_artists(artist_list, limit // len(artist_list) if artist_list else 5)
            all_tracks.extend(artist_tracks)
        
        unique_tracks = {}
        for track in all_tracks:
            key = f"{track.get('track_name', '')}_{track.get('artist_name', '')}"
            if key not in unique_tracks:
                unique_tracks[key] = track
        
        final_tracks = list(unique_tracks.values())[:limit]
        
        return success_response(data={"tracks": final_tracks, "count": len(final_tracks)})
    except Exception as e:
        return error_response("Failed to get personalized tracks", status_code=500)

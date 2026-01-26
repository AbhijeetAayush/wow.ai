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
    limit: int = Query(50, description="Number of results to return", ge=1, le=100)
):
    """
    Gets personalized tracks based on user's language and artist preferences.
    Prioritizes tracks from selected artists, then adds tracks from selected languages.
    Returns tracks sorted by popularity.
    """
    try:
        language_list = [lang.strip() for lang in languages.split(",") if lang.strip()]
        artist_list = [artist.strip() for artist in artists.split(",") if artist.strip()] if artists else []
        
        all_tracks = []
        seen_track_keys = set()
        
        # Priority 1: Get tracks from selected artists (these come first)
        if artist_list:
            # Get more tracks per artist to have good selection
            tracks_per_artist = max(10, limit // len(artist_list)) if artist_list else 10
            artist_tracks = search_service.get_tracks_by_artists(artist_list, tracks_per_artist)
            
            for track in artist_tracks:
                track_key = f"{track.get('track_name', '').lower()}_{track.get('artist_name', '').lower()}"
                if track_key not in seen_track_keys:
                    all_tracks.append(track)
                    seen_track_keys.add(track_key)
        
        # Priority 2: Add tracks from selected languages (if we need more tracks)
        remaining_slots = limit - len(all_tracks)
        if remaining_slots > 0 and language_list:
            tracks_per_lang = max(5, remaining_slots // len(language_list)) if language_list else 5
            for language in language_list:
                lang_tracks = search_service.get_tracks_by_language(language, tracks_per_lang)
                for track in lang_tracks:
                    track_key = f"{track.get('track_name', '').lower()}_{track.get('artist_name', '').lower()}"
                    if track_key not in seen_track_keys:
                        all_tracks.append(track)
                        seen_track_keys.add(track_key)
                        if len(all_tracks) >= limit:
                            break
                if len(all_tracks) >= limit:
                    break
        
        # Sort all tracks by popularity (if available) or other metrics
        all_tracks.sort(key=lambda x: (
            x.get("nb_fan", 0) if "nb_fan" in x else 0,
            x.get("duration_ms", 0)
        ), reverse=True)
        
        # Limit to requested amount
        final_tracks = all_tracks[:limit]
        
        return success_response(data={"tracks": final_tracks, "count": len(final_tracks)})
    except Exception as e:
        return error_response(f"Failed to get personalized tracks: {str(e)}", status_code=500)

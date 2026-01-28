"""
Fine-tuned recommendation service: recency-weighted seeds, language inferred from
played tracks (Last.fm tags + Deezer genre), BPM distribution and mood tags,
smarter similar-track usage, rotation (exclude last 2 batches), diversity cap.
Config-style weights at top for tuning.
"""

import random
import math
from typing import Dict, Any, List, Set, Tuple
from collections import Counter
from datetime import datetime, timezone

from modules.user.recent_repository import RecentPlaysRepository
from modules.user.liked_repository import LikedTracksRepository
from modules.user.playlist_repository import PlaylistRepository
from modules.user.playlist_tracks_repository import PlaylistTracksRepository
from modules.user.repository import UserProfileRepository
from modules.search.service import SearchService
from core.cache import get_cache


# ------ Config-style weights (tune here) ------
WEIGHTS = {
    "recent_seed": 1.0,
    "liked_seed": 0.75,
    "playlist_seed": 0.5,
    "similar_score_base": 1.5,
    "lang_score_base": 0.5,
    "bpm_match_bonus": 0.4,
    "mood_tag_bonus": 0.3,
    "time_decay_halflife_hours": 168,  # 1 week
    "anchor_seeds_count": 5,
    "anchor_similar_per_seed": 12,
    "other_similar_per_seed": 7,
    "max_pct_per_artist": 0.35,
    "rotation_exclude_batches": 2,
    "rotation_batch_size": 30,
}

TASTE_CACHE_KEY = "user:taste:{user_id}"
TASTE_TTL = 600
LAST_REC_KEY = "user:rec:last:{user_id}"
LAST_REC_TTL = 600
RECOMMENDATIONS_CACHE_KEY = "user:recommendations:{user_id}:{limit}"
RECOMMENDATIONS_TTL = 120
BPM_SLOW = (0, 99)
BPM_MID = (100, 130)
BPM_FAST = (131, 300)

# Last.fm tags -> our get_tracks_by_language keys
TAG_TO_LANGUAGE: Dict[str, str] = {
    "indian": "hindi", "bollywood": "hindi", "hindi": "hindi", "indi-pop": "hindi",
    "desi": "hindi", "india": "hindi",
    "tamil": "tamil", "kollywood": "tamil",
    "telugu": "telugu", "tollywood": "telugu",
    "punjabi": "punjabi", "bhangra": "punjabi",
    "bengali": "bengali", "marathi": "marathi", "gujarati": "gujarati",
    "k-pop": "korean", "korean": "korean",
    "j-pop": "japanese", "japanese": "japanese",
    "latin": "spanish", "spanish": "spanish", "reggaeton": "spanish",
    "french": "french", "french pop": "french",
    "german": "german", "german pop": "german",
    "italian": "italian", "italian pop": "italian",
    "brazilian": "portuguese", "portuguese": "portuguese",
}

# Deezer genre name (lowercase) -> language
DEEZER_GENRE_TO_LANGUAGE: Dict[str, str] = {
    "indian": "hindi", "bollywood": "hindi", "hindi": "hindi",
    "tamil": "tamil", "telugu": "telugu", "punjabi": "punjabi",
    "bengali": "bengali", "marathi": "marathi", "gujarati": "gujarati",
    "k-pop": "korean", "korean": "korean",
    "j-pop": "japanese", "japanese": "japanese",
    "latin": "spanish", "spanish": "spanish",
    "french": "french", "german": "german", "italian": "italian",
    "brazilian": "portuguese", "portuguese": "portuguese",
}

# Mood-like tags that boost BPM/energy matching (subset of common tags)
MOOD_TAGS: Set[str] = {
    "chill", "energetic", "party", "sad", "happy", "relaxing",
    "upbeat", "calm", "romantic", "workout", "dance", "slow", "fast",
}


def _bpm_bucket(bpm: int) -> str:
    if bpm <= BPM_SLOW[1]:
        return "slow"
    if bpm <= BPM_MID[1]:
        return "mid"
    return "fast"


def _get_bpm(t: Dict[str, Any]) -> int:
    b = t.get("bpm")
    if b is not None and isinstance(b, (int, float)):
        return int(b)
    return 0


def _parse_iso_ts(s: Any) -> float:
    """Return Unix timestamp for iso string or 0."""
    if not s:
        return 0.0
    try:
        if isinstance(s, (int, float)):
            return float(s)
        dt = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return dt.timestamp()
    except Exception:
        pass
    return 0.0


def _time_decay_factor(ts: float, halflife_hours: float) -> float:
    if ts <= 0:
        return 1.0
    now = datetime.now(timezone.utc).timestamp()
    age_hours = (now - ts) / 3600.0
    return math.exp(-0.693 * age_hours / halflife_hours)


class RecommendationService:
    def __init__(self):
        self.recent_repo = RecentPlaysRepository()
        self.liked_repo = LikedTracksRepository()
        self.playlist_repo = PlaylistRepository()
        self.playlist_tracks_repo = PlaylistTracksRepository()
        self.profile_repo = UserProfileRepository()
        self.search_service = SearchService()
        self.cache = get_cache()

    def _infer_languages_from_seeds(
        self,
        seeds: List[Dict[str, Any]],
        top_n: int = 12,
        use_recency_weights: bool = True,
    ) -> List[str]:
        """Infer languages from Last.fm tags + Deezer genre, weighted by recency when requested."""
        lang_scores: Counter = Counter()
        halflife = WEIGHTS["time_decay_halflife_hours"]
        for i, seed in enumerate(seeds[:top_n]):
            w = 1.0
            if use_recency_weights and seed.get("ts"):
                w = _time_decay_factor(seed["ts"], halflife)
            if w <= 0:
                continue
            # Deezer genre
            did = seed.get("deezer_id")
            if did:
                try:
                    info = self.search_service.get_track_info(did)
                    if info and info.get("genre_name"):
                        g = info["genre_name"].strip().lower()
                        lang = DEEZER_GENRE_TO_LANGUAGE.get(g)
                        if lang:
                            lang_scores[lang] += w
                except Exception:
                    pass
            # Last.fm tags
            name = (seed.get("track_name") or "").strip()
            artist = (seed.get("artist_name") or "").strip()
            if name and artist:
                try:
                    tags = self.search_service.get_track_top_tags(name, artist, limit=8)
                    inferred = {TAG_TO_LANGUAGE.get(t) for t in tags if TAG_TO_LANGUAGE.get(t)}
                    for lang in inferred:
                        lang_scores[lang] += w
                except Exception:
                    pass
        if not lang_scores:
            return []
        return [lang for lang, _ in lang_scores.most_common(5)]

    def _build_taste_profile(self, user_id: str) -> Dict[str, Any]:
        """Build profile with recency-weighted seeds, timestamps, inferred languages, BPM distribution, mood tags."""
        recent = self.recent_repo.list_recent(user_id, limit=50, offset=0)
        liked = self.liked_repo.list_liked(user_id, limit=100, offset=0)
        playlists = self.playlist_repo.list_playlists(user_id, limit=100, offset=0)
        playlist_track_records = []
        playlist_names: Dict[str, str] = {pl["id"]: (pl.get("name") or "") for pl in playlists}
        for pl in playlists:
            for rec in self.playlist_tracks_repo.list_tracks(pl["id"], limit=100, offset=0):
                rec["_playlist_name"] = playlist_names.get(pl["id"], "")
                playlist_track_records.append(rec)

        seen_ids: Set[str] = set()
        seed_tracks: List[Dict[str, Any]] = []
        w_recent = WEIGHTS["recent_seed"]
        w_liked = WEIGHTS["liked_seed"]
        w_pl = WEIGHTS["playlist_seed"]

        for rec in recent:
            data = rec.get("track_data") or {}
            did = str(data.get("deezer_id") or "")
            if not did or did in seen_ids:
                continue
            seen_ids.add(did)
            ts = _parse_iso_ts(rec.get("played_at"))
            seed_tracks.append({
                "track_name": data.get("track_name", ""),
                "artist_name": data.get("artist_name", ""),
                "deezer_id": did,
                "bpm": _get_bpm(data),
                "source": "recent",
                "weight": w_recent,
                "ts": ts,
                "playlist_name": "",
            })
        for rec in liked:
            data = rec.get("track_data") or {}
            did = str(data.get("deezer_id") or "")
            if not did or did in seen_ids:
                continue
            seen_ids.add(did)
            ts = _parse_iso_ts(rec.get("liked_at"))
            seed_tracks.append({
                "track_name": data.get("track_name", ""),
                "artist_name": data.get("artist_name", ""),
                "deezer_id": did,
                "bpm": _get_bpm(data),
                "source": "liked",
                "weight": w_liked,
                "ts": ts,
                "playlist_name": "",
            })
        for rec in playlist_track_records:
            data = rec.get("track_data") or {}
            did = str(data.get("deezer_id") or "")
            if not did or did in seen_ids:
                continue
            seen_ids.add(did)
            ts = _parse_iso_ts(rec.get("added_at"))
            seed_tracks.append({
                "track_name": data.get("track_name", ""),
                "artist_name": data.get("artist_name", ""),
                "deezer_id": did,
                "bpm": _get_bpm(data),
                "source": "playlist",
                "weight": w_pl,
                "ts": ts,
                "playlist_name": rec.get("_playlist_name") or "",
            })

        inferred = self._infer_languages_from_seeds(seed_tracks, top_n=12, use_recency_weights=True)
        profile = self.profile_repo.get_by_user_id(user_id)
        prefs = (profile or {}).get("preferences") or {}
        lang_list = prefs.get("languages") or []
        if not isinstance(lang_list, list):
            lang_list = []
        onboarding = [str(x).strip().lower() for x in lang_list if x]
        if inferred:
            languages = inferred + [x for x in onboarding if x not in inferred]
        elif onboarding:
            languages = onboarding
        else:
            languages = ["english"]

        bpm_counts: Counter = Counter()
        for t in seed_tracks:
            b = _get_bpm(t) or t.get("bpm") or 0
            if b > 0:
                bpm_counts[_bpm_bucket(b)] += 1
        bpm_dist = dict(bpm_counts) if bpm_counts else {}
        dominant_bpm = bpm_counts.most_common(1)[0][0] if bpm_counts else None

        mood_tag_counts: Counter = Counter()
        for seed in seed_tracks[:15]:
            name = (seed.get("track_name") or "").strip()
            artist = (seed.get("artist_name") or "").strip()
            if not name or not artist:
                continue
            try:
                tags = self.search_service.get_track_top_tags(name, artist, limit=10)
                for t in tags:
                    if t in MOOD_TAGS:
                        mood_tag_counts[t] += 1
            except Exception:
                continue
        mood_tags = [tag for tag, _ in mood_tag_counts.most_common(8)]

        return {
            "languages": languages[:5],
            "bpm_bucket": dominant_bpm,
            "bpm_dist": bpm_dist,
            "mood_tags": mood_tags,
            "seed_tracks": seed_tracks[:50],
        }

    def get_or_build_profile(self, user_id: str) -> Dict[str, Any]:
        cache_key = TASTE_CACHE_KEY.format(user_id=user_id)
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        profile = self._build_taste_profile(user_id)
        self.cache.set(cache_key, profile, TASTE_TTL)
        return profile

    def invalidate_taste_cache(self, user_id: str) -> None:
        self.cache.delete(TASTE_CACHE_KEY.format(user_id=user_id))

    def _excluded_deezer_ids(self, user_id: str) -> Set[str]:
        out: Set[str] = set()
        for rec in self.recent_repo.list_recent(user_id, limit=500, offset=0):
            data = rec.get("track_data") or {}
            did = data.get("deezer_id")
            if did:
                out.add(str(did))
        for rec in self.liked_repo.list_liked(user_id, limit=500, offset=0):
            data = rec.get("track_data") or {}
            did = data.get("deezer_id")
            if did:
                out.add(str(did))
        for pl in self.playlist_repo.list_playlists(user_id, limit=200, offset=0):
            for rec in self.playlist_tracks_repo.list_tracks(pl["id"], limit=500, offset=0):
                data = rec.get("track_data") or {}
                did = data.get("deezer_id")
                if did:
                    out.add(str(did))
        return out

    def _get_last_recommended_ids(self, user_id: str, num_batches: int = 2) -> Set[str]:
        last_ids: Set[str] = set()
        key = LAST_REC_KEY.format(user_id=user_id)
        try:
            raw = self.cache.get(key)
            if isinstance(raw, list):
                last_ids = {str(x) for x in raw if x}
            history_key = f"user:rec:history:{user_id}"
            hist = self.cache.get(history_key)
            if isinstance(hist, list) and num_batches > 1:
                for batch in hist[1:num_batches]:
                    if isinstance(batch, list):
                        last_ids.update(str(x) for x in batch if x)
        except Exception:
            pass
        return last_ids

    def _save_recommended_batch(self, user_id: str, deezer_ids: List[str]) -> None:
        key = LAST_REC_KEY.format(user_id=user_id)
        history_key = f"user:rec:history:{user_id}"
        self.cache.set(key, deezer_ids, LAST_REC_TTL)
        try:
            hist = self.cache.get(history_key) or []
            if not isinstance(hist, list):
                hist = []
            hist = [deezer_ids] + hist[: WEIGHTS["rotation_exclude_batches"]]
            self.cache.set(history_key, hist, LAST_REC_TTL)
        except Exception:
            pass

    def get_recommendations(self, user_id: str, limit: int = 30) -> List[Dict[str, Any]]:
        """Fine-tuned recommendations with recency weighting, BPM/mood, rotation, diversity cap. Cached with short TTL."""
        rec_cache_key = RECOMMENDATIONS_CACHE_KEY.format(user_id=user_id, limit=limit)
        cached = self.cache.get(rec_cache_key)
        if cached is not None:
            return cached
        profile = self.get_or_build_profile(user_id)
        excluded = self._excluded_deezer_ids(user_id)
        num_batches = WEIGHTS["rotation_exclude_batches"]
        last_ids = self._get_last_recommended_ids(user_id, num_batches=num_batches)
        excluded = excluded | last_ids

        seeds = profile.get("seed_tracks") or []
        has_seeds = len(seeds) >= 3
        languages = profile.get("languages") or ["english"]
        bpm_dist = profile.get("bpm_dist") or {}
        mood_tags = set(profile.get("mood_tags") or [])
        anchor_n = WEIGHTS["anchor_seeds_count"]
        similar_anchor = WEIGHTS["anchor_similar_per_seed"]
        similar_other = WEIGHTS["other_similar_per_seed"]

        candidates: List[Tuple[str, Dict[str, Any], float]] = []
        for idx, seed in enumerate(seeds[:40]):
            per_seed = similar_anchor if idx < anchor_n else similar_other
            try:
                similar = self.search_service.get_similar_tracks_resolved(
                    seed.get("track_name") or "",
                    seed.get("artist_name") or "",
                    limit=per_seed,
                )
                sw = seed.get("weight") or 1.0
                ts = seed.get("ts") or 0.0
                decay = _time_decay_factor(ts, WEIGHTS["time_decay_halflife_hours"]) if ts else 1.0
                for t in similar or []:
                    candidates.append(("similar", t, sw * decay))
            except Exception:
                continue

        lang_per = 10 if has_seeds else 15
        for lang in languages:
            try:
                tracks = self.search_service.get_tracks_by_language(lang, lang_per)
                for t in tracks or []:
                    candidates.append(("lang", t, 1.0))
            except Exception:
                continue

        seen: Set[str] = set()
        deduped: List[Tuple[str, Dict[str, Any], float]] = []
        for src, t, w in candidates:
            did = str((t.get("deezer_id")) or "")
            if not did or did in excluded or did in seen:
                continue
            seen.add(did)
            deduped.append((src, t, w))

        similar_base = WEIGHTS["similar_score_base"]
        lang_base = WEIGHTS["lang_score_base"]
        bpm_bonus = WEIGHTS["bpm_match_bonus"]
        mood_bonus = WEIGHTS["mood_tag_bonus"]
        prof_bucket = profile.get("bpm_bucket")

        def score(item: Tuple[str, Dict[str, Any], float]) -> float:
            src, t, w = item
            s = (similar_base * w) if src == "similar" else lang_base
            bpm = _get_bpm(t)
            t_bucket = _bpm_bucket(bpm) if bpm else None
            if bpm_dist and t_bucket and bpm_dist.get(t_bucket):
                s += bpm_bonus * (bpm_dist[t_bucket] / max(sum(bpm_dist.values()), 1))
            elif t_bucket and prof_bucket and t_bucket == prof_bucket:
                s += bpm_bonus
            return s

        base_scores = [score(item) for item in deduped]
        perm = sorted(range(len(deduped)), key=lambda i: base_scores[i], reverse=True)
        deduped = [deduped[i] for i in perm]
        base_scores = [base_scores[i] for i in perm]
        top_for_mood = min(40, len(deduped))
        if mood_tags and top_for_mood > 0:
            mood_adj: List[Tuple[float, Tuple[str, Dict[str, Any], float]]] = []
            for i, item in enumerate(deduped[:top_for_mood]):
                extra = 0.0
                t = item[1]
                artist = (t.get("artist_name") or "").strip()
                track_name = (t.get("track_name") or "").strip()
                if artist and track_name:
                    try:
                        tags = set(
                            self.search_service.get_track_top_tags(track_name, artist, limit=6)
                        )
                        if tags & mood_tags:
                            extra = mood_bonus
                    except Exception:
                        pass
                mood_adj.append((base_scores[i] + extra, item))
            mood_adj.sort(key=lambda x: x[0], reverse=True)
            deduped = [x[1] for x in mood_adj] + list(deduped[top_for_mood:])
        max_per_artist = max(1, int(limit * WEIGHTS["max_pct_per_artist"]))
        artist_counts: Counter = Counter()
        filtered: List[Dict[str, Any]] = []
        for src, t, _ in deduped:
            artist = (t.get("artist_name") or "").strip() or "_"
            if artist_counts[artist] >= max_per_artist:
                continue
            artist_counts[artist] += 1
            filtered.append(t)
            if len(filtered) >= limit * 2:
                break

        take = min(len(filtered), max(limit * 2, 60))
        top = filtered[:take]
        random.shuffle(top)
        result = top[:limit]
        ids = [str((t.get("deezer_id")) or "") for t in result if t.get("deezer_id")]
        if ids:
            self._save_recommended_batch(user_id, ids)
        self.cache.set(rec_cache_key, result, RECOMMENDATIONS_TTL)
        return result

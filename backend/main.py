import hashlib
import json
import os
import random
import re
import time
from collections import defaultdict
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from google import genai
from google.genai.errors import APIError as GeminiAPIError
from supabase import Client, ClientOptions, create_client


# --------------------------------------------------
# 1. ENVIRONMENT VARIABLES
# --------------------------------------------------

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or "").strip()
GEMINI_MODEL = (os.getenv("GEMINI_MODEL") or "gemini-2.5-flash").strip() or "gemini-2.5-flash"

SUPABASE_URL = (os.getenv("SUPABASE_URL") or "").strip()
SUPABASE_KEY = (
    (os.getenv("SUPABASE_ANON_KEY") or "").strip()
    or (os.getenv("SUPABASE_KEY") or "").strip()
)

EXTRA_CORS_ORIGINS = [
    origin.strip()
    for origin in (os.getenv("CORS_ORIGINS") or "").split(",")
    if origin.strip()
]


# --------------------------------------------------
# 2. FASTAPI APPLICATION & CORS
# --------------------------------------------------

app = FastAPI(
    title="Moodify AI API",
    description="AI Music Assistant and Playlist Generator",
    version="2.2.0",
)

ALLOWED_ORIGINS = list(
    dict.fromkeys(
        [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
            "https://moodify-music-website.vercel.app",
            "https://moodify-music-website-3va6r6i2f-shivadesaboyinas-projects.vercel.app",
            "https://moodify-music-website-rjr04d0zi-shivadesaboyinas-projects.vercel.app",
            *EXTRA_CORS_ORIGINS,
        ]
    )
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# 3. GEMINI & SUPABASE CLIENTS
# --------------------------------------------------

gemini_client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None

if GEMINI_API_KEY and not GEMINI_API_KEY.startswith("AIza"):
    print(
        "WARNING: GEMINI_API_KEY does not start with 'AIza'. "
        "Google AI Studio API keys normally begin with 'AIza'."
    )

supabase: Optional[Client] = None
if SUPABASE_URL and SUPABASE_KEY:
    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)


# --------------------------------------------------
# 4. RATE LIMITING & RESPONSE CACHE
# --------------------------------------------------

RATE_LIMIT_MAX_REQUESTS = 20
RATE_LIMIT_WINDOW_SECONDS = 60
_user_request_timestamps: dict[str, list[float]] = defaultdict(list)

CACHE_TTL_SECONDS = 300  # 5 minutes
CACHE_MAX_ENTRIES = 100
_ai_response_cache: dict[str, tuple[float, dict]] = {}


def enforce_rate_limit(user_id: str) -> None:
    now = time.time()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    recent = [ts for ts in _user_request_timestamps[user_id] if ts > cutoff]

    if len(recent) >= RATE_LIMIT_MAX_REQUESTS:
        raise HTTPException(
            status_code=429,
            detail="Too many AI requests. Please wait a minute and try again.",
        )

    recent.append(now)
    _user_request_timestamps[user_id] = recent


def _build_cache_key(
    message: str,
    requested_language: Optional[str],
    limit: int,
    exclude_ids: list[str],
    catalogue_ids: list[str],
) -> str:
    payload = json.dumps(
        {
            "message": message.strip().lower(),
            "language": (requested_language or "").lower(),
            "limit": limit,
            "exclude": sorted(exclude_ids),
            "catalogue": catalogue_ids,
        },
        sort_keys=True,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _get_cached_response(cache_key: str) -> Optional[dict]:
    entry = _ai_response_cache.get(cache_key)
    if not entry:
        return None
    expires_at, data = entry
    if time.time() > expires_at:
        _ai_response_cache.pop(cache_key, None)
        return None
    return data


def _set_cached_response(cache_key: str, data: dict) -> None:
    if len(_ai_response_cache) >= CACHE_MAX_ENTRIES:
        oldest_key = min(
            _ai_response_cache,
            key=lambda k: _ai_response_cache[k][0],
        )
        _ai_response_cache.pop(oldest_key, None)
    _ai_response_cache[cache_key] = (time.time() + CACHE_TTL_SECONDS, data)


# --------------------------------------------------
# 5. REQUEST MODELS
# --------------------------------------------------

class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1000)


class AssistantRequest(BaseModel):
    message: str = Field(min_length=2, max_length=1000)
    limit: int = Field(default=10, ge=1, le=25)
    history: list[ChatTurn] = Field(default_factory=list, max_length=8)
    exclude_ids: list[str] = Field(default_factory=list, max_length=50)


# --------------------------------------------------
# 6. AUTHENTICATION HELPER
# --------------------------------------------------

def authenticate_request(authorization: Optional[str]) -> tuple[str, str]:
    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured.",
        )

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please sign in to use Moodify AI.",
        )

    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization token.",
        )

    try:
        user_response = supabase.auth.get_user(token)
        user = getattr(user_response, "user", None)
        if not user or not getattr(user, "id", None):
            raise HTTPException(
                status_code=401,
                detail="Invalid or expired session. Please sign in again.",
            )
        return str(user.id), token
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Unable to verify your session. Please sign in again.",
        )


# --------------------------------------------------
# 7. LANGUAGE DETECTION
# --------------------------------------------------

LANGUAGE_KEYWORDS = {
    "Telugu": ["telugu"],
    "Hindi": ["hindi"],
    "English": ["english"],
    "Tamil": ["tamil"],
    "Malayalam": ["malayalam"],
    "Kannada": ["kannada"],
}


def detect_requested_language(
    message: str,
    history: Optional[list[ChatTurn]] = None,
) -> Optional[str]:
    text = message.lower()

    if any(
        phrase in text
        for phrase in ["any language", "all languages", "mixed language", "multi language"]
    ):
        return None

    for language, keywords in LANGUAGE_KEYWORDS.items():
        for keyword in keywords:
            if re.search(r"\b" + re.escape(keyword) + r"\b", text):
                return language

    if history and any(
        hint in text
        for hint in ["different", "another", "more", "other", "change mood", "similar"]
    ):
        for turn in reversed(history):
            if turn.role != "user":
                continue
            turn_text = turn.content.lower()
            for language, keywords in LANGUAGE_KEYWORDS.items():
                for keyword in keywords:
                    if re.search(r"\b" + re.escape(keyword) + r"\b", turn_text):
                        return language

    return None


# --------------------------------------------------
# 8. GEMINI RETRY & ERROR HANDLING
# --------------------------------------------------

GEMINI_MAX_RETRIES = 2
GEMINI_BASE_BACKOFF_SECONDS = 1.0


def _classify_gemini_error(error: Exception) -> HTTPException:
    code = getattr(error, "code", None)
    text = str(error)
    upper = text.upper()

    if (
        code in (401, 403)
        or "UNAUTHENTICATED" in upper
        or "API_KEY_INVALID" in upper
        or "API KEY NOT VALID" in upper
        or "ACCESS_TOKEN_TYPE_UNSUPPORTED" in upper
        or "PERMISSION_DENIED" in upper
    ):
        return HTTPException(
            status_code=503,
            detail=(
                "Gemini API authentication failed. Please verify that GEMINI_API_KEY "
                "on the backend is a valid Google AI Studio key."
            ),
        )

    if code == 404 or "NOT_FOUND" in upper or "IS NOT FOUND" in upper:
        return HTTPException(
            status_code=502,
            detail=(
                f"Configured Gemini model '{GEMINI_MODEL}' is unavailable. "
                "Please update GEMINI_MODEL on the backend (for example, gemini-2.5-flash)."
            ),
        )

    if code == 429 or "RESOURCE_EXHAUSTED" in upper or "QUOTA" in upper:
        return HTTPException(
            status_code=429,
            detail=(
                "Moodify AI is temporarily busy because the Gemini API quota/rate limit "
                "was reached. Please wait a moment and try again."
            ),
        )

    return HTTPException(
        status_code=502,
        detail="Moodify AI could not generate recommendations right now. Please try again.",
    )


def _is_retryable_gemini_error(error: Exception) -> bool:
    code = getattr(error, "code", None)
    upper = str(error).upper()
    return (
        code in (429, 503)
        or "RESOURCE_EXHAUSTED" in upper
        or "UNAVAILABLE" in upper
        or "RATE LIMIT" in upper
    )


def call_gemini_with_retry(prompt: str) -> dict:
    last_error: Optional[Exception] = None

    for attempt in range(GEMINI_MAX_RETRIES + 1):
        try:
            response = gemini_client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config={"response_mime_type": "application/json"},
            )
            response_text = response.text
            if not response_text:
                raise ValueError("Gemini returned an empty response.")
            return json.loads(response_text)

        except Exception as error:
            last_error = error
            print(f"GEMINI ATTEMPT {attempt + 1} ERROR:", repr(error))

            should_retry = (
                attempt < GEMINI_MAX_RETRIES
                and (
                    isinstance(error, GeminiAPIError)
                    or _is_retryable_gemini_error(error)
                )
                and _is_retryable_gemini_error(error)
            )
            if not should_retry:
                break

            delay = GEMINI_BASE_BACKOFF_SECONDS * (2 ** attempt) + random.uniform(0.0, 0.4)
            time.sleep(delay)

    raise _classify_gemini_error(last_error or RuntimeError("Unknown Gemini error"))


# --------------------------------------------------
# 9. HEALTH CHECK
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "status": "success",
        "message": "Welcome to Moodify AI API",
        "ai_provider": "Google Gemini",
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "gemini_configured": bool(gemini_client),
        "gemini_model": GEMINI_MODEL,
        "supabase_configured": supabase is not None,
    }


# --------------------------------------------------
# 10. LOAD SONGS FROM SUPABASE
# --------------------------------------------------

def get_available_songs(user_token: Optional[str] = None):
    if supabase is None or not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured.",
        )

    client: Client = supabase
    if user_token:
        client = create_client(
            SUPABASE_URL,
            SUPABASE_KEY,
            options=ClientOptions(
                headers={"Authorization": f"Bearer {user_token}"}
            ),
        )

    try:
        select_query = (
            "id, title, album_name, release_year, duration_seconds, language, "
            "cover_url, audio_url, external_url, storage_path, source_type, "
            "is_public, is_active, artists(id, name, image_url), moods(id, name)"
            if user_token
            else "*"
        )

        response = (
            client.table("songs")
            .select(select_query)
            .eq("is_active", True)
            .limit(500)
            .execute()
        )

        songs = response.data or []
        available_songs = []

        for song in songs:
            if song.get("is_public") is False:
                continue
            if song.get("is_active") is False:
                continue
            available_songs.append(song)

        return available_songs

    except Exception as error:
        print("SUPABASE ERROR:", repr(error))
        raise HTTPException(
            status_code=500,
            detail="Failed to load songs from Supabase.",
        )


# --------------------------------------------------
# 11. PREPARE SONG CATALOGUE
# --------------------------------------------------

def prepare_song_catalogue(songs):
    catalogue = []

    for song in songs:
        artist_data = (
            song.get("artists")
            or song.get("artist_name")
            or song.get("artist")
            or ""
        )

        mood_data = (
            song.get("moods")
            or song.get("mood_name")
            or song.get("mood")
            or ""
        )

        if isinstance(artist_data, list):
            artist = ", ".join(
                item.get("name", "")
                for item in artist_data
                if isinstance(item, dict) and item.get("name")
            ) or "Unknown artist"
        elif isinstance(artist_data, dict):
            artist = artist_data.get("name") or "Unknown artist"
        else:
            artist = str(artist_data) if artist_data else "Unknown artist"

        if isinstance(mood_data, list):
            mood = ", ".join(
                item.get("name", "")
                for item in mood_data
                if isinstance(item, dict) and item.get("name")
            ) or "Not specified"
        elif isinstance(mood_data, dict):
            mood = mood_data.get("name") or "Not specified"
        else:
            mood = str(mood_data) if mood_data else "Not specified"

        catalogue.append({
            "id": str(song.get("id")),
            "title": song.get("title") or "",
            "artist": artist,
            "album": song.get("album_name") or "",
            "mood": mood,
            "language": song.get("language") or "Unknown",
            "year": song.get("release_year"),
            "duration_seconds": song.get("duration_seconds"),
            "cover_url": song.get("cover_url"),
            "audio_url": song.get("audio_url"),
            "storage_path": song.get("storage_path"),
            "external_url": song.get("external_url"),
            "artists": song.get("artists"),
            "moods": song.get("moods"),
        })

    return catalogue


# --------------------------------------------------
# 12. AI MUSIC ASSISTANT (AUTHENTICATED)
# --------------------------------------------------

@app.post("/api/assistant")
def music_assistant(
    request: AssistantRequest,
    authorization: Optional[str] = Header(default=None),
):
    user_id, user_token = authenticate_request(authorization)
    enforce_rate_limit(user_id)

    if gemini_client is None:
        raise HTTPException(
            status_code=503,
            detail="Moodify AI service is not configured on the backend.",
        )

    requested_language = detect_requested_language(
        request.message,
        request.history,
    )

    songs = get_available_songs(user_token=user_token)
    catalogue = prepare_song_catalogue(songs)

    if requested_language:
        catalogue = [
            song
            for song in catalogue
            if song["language"].lower() == requested_language.lower()
        ]

        if not catalogue:
            return {
                "success": True,
                "requested_language": requested_language,
                "message": (
                    f"Moodify currently has no {requested_language} songs in your "
                    f"Supabase catalogue. Please add {requested_language} tracks or ask "
                    f"for another language."
                ),
                "playlist_name": f"{requested_language} Mix",
                "playlist_description": f"No {requested_language} tracks available yet.",
                "recommendations": [],
            }

    elif not catalogue:
        return {
            "success": True,
            "message": "Your Supabase music catalogue is currently empty.",
            "playlist_name": "Moodify Recommendations",
            "playlist_description": "Add active songs to Supabase to generate AI playlists.",
            "recommendations": [],
        }

    # Check short-TTL cache for stateless/initial prompts to conserve Gemini quota
    cache_key = None
    if not request.history:
        cache_key = _build_cache_key(
            request.message,
            requested_language,
            request.limit,
            request.exclude_ids,
            [song["id"] for song in catalogue],
        )
        cached = _get_cached_response(cache_key)
        if cached is not None:
            return cached

    prompt_catalogue = [
        {
            "id": song["id"],
            "title": song["title"],
            "artist": song["artist"],
            "album": song["album"],
            "mood": song["mood"],
            "language": song["language"],
            "year": song["year"],
        }
        for song in catalogue
    ]

    history_lines = [
        f"{turn.role.upper()}: {turn.content}"
        for turn in request.history[-6:]
    ]
    history_block = "\n".join(history_lines) if history_lines else "None"
    exclude_block = ", ".join(request.exclude_ids) if request.exclude_ids else "None"

    prompt = f"""
You are Moodify AI, an expert music curator and friendly conversational assistant.

CONVERSATION HISTORY:
{history_block}

CURRENT USER REQUEST:
{request.message}

REQUESTED LANGUAGE:
{requested_language or "No specific language requested"}

PREVIOUSLY RECOMMENDED SONG IDS TO AVOID IF USER WANTS DIFFERENT SONGS:
{exclude_block}

AVAILABLE SONG CATALOGUE (ONLY SOURCE OF TRUTH):
{json.dumps(prompt_catalogue, ensure_ascii=False)}

IMPORTANT RULES:
1. Recommend songs ONLY from the supplied AVAILABLE SONG CATALOGUE.
2. NEVER invent song titles, artists, albums, or IDs.
3. Respect the requested language strictly.
4. Understand mood, genre, energy, activity (study, gym, road trip, rainy evening, heartbreak), and conversational follow-ups.
5. Select at most {request.limit} distinct songs using exact existing IDs.
6. Provide a warm conversational "message", a creative "playlist_name", a concise "playlist_description", and a specific "reason" for each song.
7. If no songs in the catalogue fit the request, return an empty "recommendations" array and explain honestly in "message".

Return ONLY valid JSON:
{{
    "message": "Friendly conversational reply",
    "playlist_name": "Creative playlist title",
    "playlist_description": "One-sentence description of the vibe and selection",
    "recommendations": [
        {{
            "id": "existing_song_id",
            "reason": "Short explanation of why this track fits"
        }}
    ]
}}
"""

    ai_result = call_gemini_with_retry(prompt)

    song_lookup = {str(song["id"]): song for song in catalogue}
    recommendations = []
    seen_ids = set()

    for item in ai_result.get("recommendations", []):
        if not isinstance(item, dict):
            continue
        song_id = str(item.get("id", ""))
        if song_id not in song_lookup or song_id in seen_ids:
            continue

        seen_ids.add(song_id)
        song = song_lookup[song_id]
        recommendations.append({
            **song,
            "reason": item.get("reason") or "Recommended by Moodify AI",
        })

        if len(recommendations) >= request.limit:
            break

    result_payload = {
        "success": True,
        "requested_language": requested_language,
        "message": ai_result.get(
            "message",
            "Here is a personalized playlist curated for your mood!",
        ),
        "playlist_name": ai_result.get(
            "playlist_name",
            "My Moodify AI Mix",
        ),
        "playlist_description": ai_result.get(
            "playlist_description",
            "Curated from your Supabase music library.",
        ),
        "recommendations": recommendations,
    }

    if cache_key is not None:
        _set_cached_response(cache_key, result_payload)

    return result_payload


# --------------------------------------------------
# 13. PUBLIC CATALOGUE HEALTH / COUNTS
# --------------------------------------------------

@app.get("/api/test-songs")
def test_songs():
    songs = get_available_songs()
    return {
        "success": True,
        "total_songs": len(songs),
        "sample_song": songs[0] if songs else None,
    }


@app.get("/api/languages")
def get_languages():
    songs = get_available_songs()
    counts = {}

    for song in songs:
        language = song.get("language") or "Unknown"
        counts[language] = counts.get(language, 0) + 1

    return {
        "success": True,
        "languages": counts,
    }

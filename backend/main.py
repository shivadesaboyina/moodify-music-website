
import os
import json
import re
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from google import genai
from supabase import create_client, Client


# --------------------------------------------------
# 1. ENVIRONMENT VARIABLES
# --------------------------------------------------

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = (
    os.getenv("SUPABASE_ANON_KEY")
    or os.getenv("SUPABASE_KEY")
)


# --------------------------------------------------
# 2. FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="Moodify AI API",
    description="AI Music Assistant and Playlist Generator",
    version="2.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "https://moodify-music-website.vercel.app",
        "https://moodify-music-website-3va6r6i2f-shivadesaboyinas-projects.vercel.app",
        "https://moodify-music-website-rjr04d0zi-shivadesaboyinas-projects.vercel.app",
    ],
    # Also allow Vercel preview deployments.
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --------------------------------------------------
# 3. GEMINI CLIENT
# --------------------------------------------------

gemini_client = None

if GEMINI_API_KEY:
    gemini_client = genai.Client(api_key=GEMINI_API_KEY)


# --------------------------------------------------
# 4. SUPABASE CLIENT
# --------------------------------------------------

supabase: Optional[Client] = None

if SUPABASE_URL and SUPABASE_KEY:
    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)


# --------------------------------------------------
# 5. REQUEST MODEL
# --------------------------------------------------

class AssistantRequest(BaseModel):
    message: str = Field(min_length=2, max_length=1000)
    limit: int = Field(default=10, ge=1, le=25)


# --------------------------------------------------
# 6. LANGUAGE DETECTION
# --------------------------------------------------

LANGUAGE_KEYWORDS = {
    "Telugu": ["telugu"],
    "Hindi": ["hindi"],
    "English": ["english"],
    "Tamil": ["tamil"],
    "Malayalam": ["malayalam"],
    "Kannada": ["kannada"],
}


def detect_requested_language(message: str):
    text = message.lower()

    for language, keywords in LANGUAGE_KEYWORDS.items():
        for keyword in keywords:
            if re.search(r"\b" + re.escape(keyword) + r"\b", text):
                return language

    return None


# --------------------------------------------------
# 7. HEALTH CHECK
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "status": "success",
        "message": "Welcome to Moodify AI API",
        "ai_provider": "Google Gemini"
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "gemini_configured": gemini_client is not None,
        "supabase_configured": supabase is not None
    }


# --------------------------------------------------
# 8. LOAD SONGS FROM SUPABASE
# --------------------------------------------------

def get_available_songs():

    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured."
        )

    try:
        response = (
            supabase
            .table("songs")
            .select("*")
            .limit(100)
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
            detail=f"Supabase song-loading failed: {str(error)}"
        )


# --------------------------------------------------
# 9. PREPARE SONG CATALOGUE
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
                if isinstance(item, dict)
            )
        elif isinstance(artist_data, dict):
            artist = artist_data.get("name", "")
        else:
            artist = str(artist_data) if artist_data else "Unknown artist"

        if isinstance(mood_data, list):
            mood = ", ".join(
                item.get("name", "")
                for item in mood_data
                if isinstance(item, dict)
            )
        elif isinstance(mood_data, dict):
            mood = mood_data.get("name", "")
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
            "external_url": song.get("external_url")
        })

    return catalogue


# --------------------------------------------------
# 10. AI MUSIC ASSISTANT
# --------------------------------------------------

@app.post("/api/assistant")
def music_assistant(request: AssistantRequest):

    if gemini_client is None:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is missing."
        )

    # Detect requested language
    requested_language = detect_requested_language(
        request.message
    )

    # Load database songs
    songs = get_available_songs()

    # Prepare catalogue
    catalogue = prepare_song_catalogue(songs)

    # Filter by requested language
    if requested_language:

        catalogue = [
            song for song in catalogue
            if song["language"].lower() == requested_language.lower()
        ]

        # Do not recommend songs in another language
        if not catalogue:
            return {
                "success": True,
                "requested_language": requested_language,
                "message": (
                    f"Sorry! Moodify currently has no "
                    f"{requested_language} songs in its catalogue. "
                    f"Please add some {requested_language} songs "
                    f"to your library."
                ),
                "playlist_name": f"{requested_language} Songs",
                "recommendations": []
            }

    elif not catalogue:

        return {
            "success": True,
            "message": "Your music catalogue is currently empty.",
            "playlist_name": "Moodify Recommendations",
            "recommendations": []
        }

    # Build Gemini prompt
    prompt = f"""
You are Moodify AI, a friendly music recommendation assistant.

USER REQUEST:
{request.message}

REQUESTED LANGUAGE:
{requested_language or "No specific language requested"}

AVAILABLE SONG CATALOGUE:
{json.dumps(catalogue, ensure_ascii=False)}

IMPORTANT RULES:

1. Recommend songs ONLY from the supplied catalogue.
2. Never invent song titles or artists.
3. Never change a song's language.
4. Respect the requested language strictly.
5. Select no more than {request.limit} songs.
6. Use only existing song IDs.
7. Understand the user's mood and music preferences.
8. Give a short explanation for every recommendation.
9. If no songs match, return an empty recommendations array.
10. Create a suitable playlist name.

Return ONLY valid JSON in this format:

{{
    "message": "Friendly response",
    "playlist_name": "Playlist name",
    "recommendations": [
        {{
            "id": "existing_song_id",
            "reason": "Why this song matches"
        }}
    ]
}}
"""

    # Call Gemini
    try:

        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config={
                "response_mime_type": "application/json"
            }
        )

        response_text = response.text

        if not response_text:
            raise ValueError("Gemini returned an empty response.")

        ai_result = json.loads(response_text)

    except Exception as error:

        print("GEMINI ERROR:", repr(error))

        raise HTTPException(
            status_code=502,
            detail=f"Gemini recommendation failed: {str(error)}"
        )

    # Validate recommendations
    song_lookup = {
        str(song["id"]): song
        for song in catalogue
    }

    recommendations = []

    for item in ai_result.get("recommendations", []):

        song_id = str(item.get("id", ""))

        if song_id not in song_lookup:
            continue

        song = song_lookup[song_id]

        recommendations.append({
            **song,
            "reason": item.get(
                "reason",
                "Recommended by Moodify AI"
            )
        })

        if len(recommendations) >= request.limit:
            break

    # Final response
    return {
        "success": True,
        "requested_language": requested_language,
        "message": ai_result.get(
            "message",
            "Here are your music recommendations!"
        ),
        "playlist_name": ai_result.get(
            "playlist_name",
            "My Moodify Playlist"
        ),
        "recommendations": recommendations
    }


# --------------------------------------------------
# 11. DATABASE CONNECTION TEST
# --------------------------------------------------

@app.get("/api/test-songs")
def test_songs():

    songs = get_available_songs()

    return {
        "success": True,
        "total_songs": len(songs),
        "sample_song": songs[0] if songs else None
    }


# --------------------------------------------------
# 12. LANGUAGE COUNTS
# --------------------------------------------------

@app.get("/api/languages")
def get_languages():

    songs = get_available_songs()

    counts = {}

    for song in songs:
        language = song.get("language") or "Unknown"

        counts[language] = counts.get(language, 0) + 1

    return {
        "success": True,
        "languages": counts
    }

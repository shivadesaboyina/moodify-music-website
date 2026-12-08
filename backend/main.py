
import os
import json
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
    version="1.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
    ],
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
# 6. HEALTH CHECK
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
# 7. LOAD SONGS FROM SUPABASE
# --------------------------------------------------

def get_available_songs():

    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured."
        )

    try:
        # Load songs without joining artists or moods.
        # This avoids errors caused by missing relationship names.

        response = (
            supabase
            .table("songs")
            .select("*")
            .limit(100)
            .execute()
        )

        songs = response.data or []

        # Apply visibility filters only when these columns exist.
        # This avoids assuming every database has both columns.

        available_songs = []

        for song in songs:

            if song.get("is_public") is False:
                continue

            if song.get("is_active") is False:
                continue

            available_songs.append(song)

        return available_songs

    except Exception as error:

        print("\n========== SUPABASE ERROR ==========")
        print(repr(error))
        print("====================================\n")

        raise HTTPException(
            status_code=500,
            detail=f"Supabase song-loading failed: {str(error)}"
        )


# --------------------------------------------------
# 8. PREPARE SONG CATALOGUE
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

        # Handle artist relationships if already present.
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

        # Handle mood relationships if already present.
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
            "year": song.get("release_year"),
            "duration_seconds": song.get("duration_seconds"),
            "cover_url": song.get("cover_url"),
            "external_url": song.get("external_url")
        })

    return catalogue


# --------------------------------------------------
# 9. AI MUSIC ASSISTANT
# --------------------------------------------------

@app.post("/api/assistant")
def music_assistant(request: AssistantRequest):

    if gemini_client is None:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is missing."
        )

    # Load songs from Supabase.
    songs = get_available_songs()

    if not songs:
        return {
            "success": True,
            "message": "Your music catalogue is currently empty. Add songs to Supabase first.",
            "playlist_name": "Moodify Recommendations",
            "recommendations": []
        }

    catalogue = prepare_song_catalogue(songs)

    # Build the Gemini prompt.
    prompt = f"""
You are Moodify AI, a friendly music recommendation assistant.

USER REQUEST:
{request.message}

AVAILABLE SONG CATALOGUE:
{json.dumps(catalogue, ensure_ascii=False)}

RULES:

1. Recommend songs ONLY from the supplied catalogue.
2. Understand the user's mood, language and music preferences.
3. Select no more than {request.limit} songs.
4. Never invent song titles, artists or IDs.
5. Use only existing song IDs.
6. If no songs match, return an empty recommendations array.
7. Give a short explanation for each recommendation.
8. Create a suitable playlist name.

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

    # Call Gemini.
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

        print("\n========== GEMINI ERROR ==========")
        print(repr(error))
        print("==================================\n")

        raise HTTPException(
            status_code=502,
            detail=f"Gemini recommendation failed: {str(error)}"
        )

    # --------------------------------------------------
    # 10. VALIDATE RECOMMENDATIONS
    # --------------------------------------------------

    song_lookup = {
        str(song["id"]): song
        for song in catalogue
    }

    recommendations = []

    for item in ai_result.get("recommendations", []):

        song_id = str(item.get("id", ""))

        # Reject songs that aren't in our database.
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

    # --------------------------------------------------
    # 11. RESPONSE
    # --------------------------------------------------

    return {
        "success": True,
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
# 12. DATABASE CONNECTION TEST
# --------------------------------------------------

@app.get("/api/test-songs")
def test_songs():

    songs = get_available_songs()

    return {
        "success": True,
        "total_songs": len(songs),
        "sample_song": songs[0] if songs else None
    }

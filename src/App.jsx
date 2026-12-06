
import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import Login from "./components/Login";
import "./App.css";

function App() {
  // AUTH
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // SONGS
  const [songs, setSongs] = useState([]);
  const [loadingSongs, setLoadingSongs] = useState(true);
  const [selectedMood, setSelectedMood] = useState("Happy");
  const [localSongs, setLocalSongs] = useState([]);

  // PLAYER
  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);

  const audioRef = useRef(null);

  // FAVORITES
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("moodify_favorites")) || [];
    } catch {
      return [];
    }
  });

  // MOODS
  const moods = [
    { name: "Happy", emoji: "😊", subtitle: "Feel good vibes" },
    { name: "Sad", emoji: "😢", subtitle: "Let it out" },
    { name: "Relaxed", emoji: "😌", subtitle: "Peaceful sounds" },
    { name: "Energetic", emoji: "⚡", subtitle: "Power up" },
    { name: "Romantic", emoji: "❤️", subtitle: "Love songs" },
  ];

  // CHECK AUTHENTICATION
  useEffect(() => {
    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      setUser(user);
      setCheckingAuth(false);
    };

    getUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // LOAD SONGS
  useEffect(() => {
    if (user) {
      loadSongs();
    }
  }, [user]);

  const loadSongs = async () => {
    setLoadingSongs(true);

    const { data, error } = await supabase
      .from("songs")
      .select(`
        id,
        title,
        album_name,
        release_year,
        duration_seconds,
        cover_url,
        audio_url,
        external_url,
        storage_path,
        source_type,
        uploaded_by,
        is_public,
        is_active,
        artists (
          id,
          name,
          image_url
        ),
        moods (
          id,
          name
        )
      `)
      .eq("is_active", true)
      .order("title", { ascending: true });

    if (error) {
      console.error("Song loading error:", error);
      setSongs([]);
    } else {
      setSongs(data || []);
    }

    setLoadingSongs(false);
  };

  // FILTER SONGS BY MOOD
  const filteredSongs = songs.filter(
    (song) =>
      song.moods?.name?.toLowerCase() === selectedMood.toLowerCase()
  );

  // FORMAT TIME
  const formatTime = (seconds) => {
    if (!seconds || Number.isNaN(seconds)) return "0:00";

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  };

  // GET LOCAL AUDIO URL
  const getAudioUrl = (song) => {
    if (song.audio_url) return song.audio_url;

    if (song.storage_path) {
      const { data } = supabase.storage
        .from("songs")
        .getPublicUrl(song.storage_path);

      return data?.publicUrl || null;
    }

    return null;
  };

  // OPEN OFFICIAL SPOTIFY OR JIOSAAVN PAGE
  const openExternalSong = (song) => {
    if (!song.external_url) {
      alert("No Spotify or JioSaavn link is available for this song.");
      return;
    }

    try {
      const url = new URL(song.external_url);
      const allowedHosts = [
        "open.spotify.com",
        "spotify.link",
        "jiosaavn.com",
        "www.jiosaavn.com",
      ];

      const isAllowed = allowedHosts.some(
        (host) => url.hostname === host || url.hostname.endsWith("." + host)
      );

      if (url.protocol !== "https:" || !isAllowed) {
        alert("This is not a valid Spotify or JioSaavn link.");
        return;
      }

      window.open(url.href, "_blank", "noopener,noreferrer");

      setCurrentSong(song);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(song.duration_seconds || 0);
    } catch {
      alert("The song link is invalid. Please check the URL.");
    }
  };

  // PLAY LOCAL SONG
  const playSong = async (song) => {
    // Songs with external links open on their official platform.
    if (song.external_url && !song.isLocal) {
      openExternalSong(song);
      return;
    }

    const audioUrl = song.audioUrl || getAudioUrl(song);

    if (!audioUrl) {
      alert(`"${song.title}" does not have an audio file.`);
      return;
    }

    setCurrentSong({ ...song, audioUrl });

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = audioUrl;
      audioRef.current.volume = volume;

      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (error) {
        console.error("Playback error:", error);
        setIsPlaying(false);
      }
    }
  };

  // PLAY / PAUSE LOCAL AUDIO
  const togglePlay = async () => {
    if (!currentSong) {
      if (filteredSongs.length > 0) {
        playSong(filteredSongs[0]);
      }
      return;
    }

    // External songs are played on Spotify or JioSaavn.
    if (currentSong.external_url && !currentSong.isLocal) {
      openExternalSong(currentSong);
      return;
    }

    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (error) {
        console.error(error);
      }
    }
  };

  // NEXT SONG
  const playNext = () => {
    if (!currentSong || filteredSongs.length === 0) return;

    const currentIndex = filteredSongs.findIndex(
      (song) => song.id === currentSong.id
    );

    const nextIndex =
      currentIndex === -1
        ? 0
        : (currentIndex + 1) % filteredSongs.length;

    playSong(filteredSongs[nextIndex]);
  };

  // PREVIOUS SONG
  const playPrevious = () => {
    if (!currentSong || filteredSongs.length === 0) return;

    const currentIndex = filteredSongs.findIndex(
      (song) => song.id === currentSong.id
    );

    const previousIndex =
      currentIndex <= 0
        ? filteredSongs.length - 1
        : currentIndex - 1;

    playSong(filteredSongs[previousIndex]);
  };

  // AUDIO EVENTS
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration || 0);
    const handleEnded = () => playNext();

    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", updateDuration);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", updateTime);
      audio.removeEventListener("loadedmetadata", updateDuration);
      audio.removeEventListener("ended", handleEnded);
    };
  });

  // SEEK
  const handleSeek = (event) => {
    if (!audioRef.current || !duration) return;

    const newTime = Number(event.target.value);
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  // VOLUME
  const handleVolume = (event) => {
    const newVolume = Number(event.target.value);
    setVolume(newVolume);

    if (audioRef.current) {
      audioRef.current.volume = newVolume;
    }
  };

  // FAVORITES
  const toggleFavorite = (songId) => {
    setFavorites((previousFavorites) => {
      const updatedFavorites = previousFavorites.includes(songId)
        ? previousFavorites.filter((id) => id !== songId)
        : [...previousFavorites, songId];

      localStorage.setItem(
        "moodify_favorites",
        JSON.stringify(updatedFavorites)
      );

      return updatedFavorites;
    });
  };

  const isFavorite = (songId) => favorites.includes(songId);

  // LOCAL MP3 UPLOAD
  const handleLocalSongUpload = (event) => {
    const files = Array.from(event.target.files || []);

    const newSongs = files
      .filter((file) => file.type.startsWith("audio/"))
      .map((file, index) => ({
        id: `local-${Date.now()}-${index}`,
        title: file.name.replace(/\.[^/.]+$/, ""),
        artistName: "Local Song",
        cover_url: null,
        audioUrl: URL.createObjectURL(file),
        isLocal: true,
      }));

    setLocalSongs((previous) => [...previous, ...newSongs]);

    if (newSongs.length > 0) {
      playSong(newSongs[0]);
    }

    event.target.value = "";
  };

  // LOGOUT
  const handleLogout = async () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }

    await supabase.auth.signOut();
  };

  // LOADING
  if (checkingAuth) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p>Loading Moodify...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // DASHBOARD
  return (
    <div className="app">
      <audio ref={audioRef} />

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon">♪</div>
          <span>Moodify</span>
        </div>

        <div className="menu-title">MENU</div>

        <nav>
          <button className="nav-item active">
            🏠 <span>Home</span>
          </button>

          <button className="nav-item">
            🔍 <span>Search</span>
          </button>

          <button className="nav-item">
            ♡ <span>Favorites</span>
            <span className="nav-count">{favorites.length}</span>
          </button>

          <button className="nav-item">
            📚 <span>My Playlists</span>
          </button>
        </nav>

        <div className="library-title">
          YOUR LIBRARY

          <label className="upload-button">
            +
            <input
              type="file"
              accept="audio/*"
              multiple
              hidden
              onChange={handleLocalSongUpload}
            />
          </label>
        </div>

        <div className="library-item">
          <div className="library-icon">♡</div>
          <div>
            <strong>My Favorites</strong>
            <span>{favorites.length} songs</span>
          </div>
        </div>

        <div className="library-item">
          <div className="library-icon">♪</div>
          <div>
            <strong>Local Songs</strong>
            <span>{localSongs.length} songs</span>
          </div>
        </div>

        <div className="sidebar-bottom">
          <button className="nav-item">
            ⚙️ <span>Settings</span>
          </button>

          <button className="nav-item" onClick={handleLogout}>
            ↪ <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">
        <header className="header">
          <div>
            <p className="welcome">Welcome back 👋</p>
            <h1>Find music for your mood</h1>
            <p className="subtitle">
              Discover songs that match how you feel.
            </p>
          </div>

          <div className="profile">
            <div className="avatar">
              {(user.email?.charAt(0) || "S").toUpperCase()}
            </div>

            <div className="profile-info">
              <strong>
                {user.user_metadata?.full_name ||
                  user.email?.split("@")[0] ||
                  "User"}
              </strong>
              <span>Music lover</span>
            </div>

            <button
              className="logout-icon"
              onClick={handleLogout}
              title="Logout"
            >
              ↪
            </button>
          </div>
        </header>

        {/* MOOD SELECTOR */}
        <section className="mood-section">
          <div className="section-label">YOUR MOOD</div>
          <h2>How are you feeling?</h2>

          <div className="mood-grid">
            {moods.map((mood) => (
              <button
                key={mood.name}
                className={`mood-card ${
                  selectedMood === mood.name ? "selected" : ""
                }`}
                onClick={() => setSelectedMood(mood.name)}
              >
                <div className="mood-icon">{mood.emoji}</div>

                <div className="mood-text">
                  <strong>{mood.name}</strong>
                  <span>{mood.subtitle}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* RECOMMENDED SONGS */}
        <section className="songs-section">
          <div className="section-header">
            <div>
              <div className="section-label">RECOMMENDED FOR YOU</div>
              <h2>{selectedMood} Music</h2>
            </div>

            <button className="see-all">See all →</button>
          </div>

          {loadingSongs ? (
            <div className="empty-state">Loading songs...</div>
          ) : filteredSongs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🎵</div>
              <h3>No {selectedMood.toLowerCase()} songs yet</h3>
              <p>
                Add songs with the <strong>+</strong> button in your library.
              </p>
            </div>
          ) : (
            <div className="song-grid">
              {filteredSongs.map((song) => (
                <div className="song-card" key={song.id}>
                  <div
                    className="album-art"
                    style={
                      song.cover_url
                        ? { backgroundImage: `url(${song.cover_url})` }
                        : {}
                    }
                  >
                    {!song.cover_url && <span>🎵</span>}

                    <button
                      className="card-play"
                      title="Open song on Spotify or JioSaavn"
                      onClick={() => playSong(song)}
                    >
                      ▶
                    </button>
                  </div>

                  <div className="song-info">
                    <div>
                      <h3>{song.title}</h3>
                      <p>{song.artists?.name || "Unknown Artist"}</p>
                    </div>

                    <button
                      className={`favorite-button ${
                        isFavorite(song.id) ? "favorite-active" : ""
                      }`}
                      onClick={() => toggleFavorite(song.id)}
                    >
                      {isFavorite(song.id) ? "♥" : "♡"}
                    </button>
                  </div>

                  {song.external_url && (
                    <button
                      className="listen-link"
                      onClick={() => openExternalSong(song)}
                    >
                      Listen on Spotify / JioSaavn ↗
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* LOCAL SONGS */}
        {localSongs.length > 0 && (
          <section className="songs-section">
            <div className="section-header">
              <div>
                <div className="section-label">YOUR MUSIC</div>
                <h2>Local Songs</h2>
              </div>
            </div>

            <div className="song-grid">
              {localSongs.map((song) => (
                <div className="song-card" key={song.id}>
                  <div className="album-art">
                    <span>🎧</span>

                    <button
                      className="card-play"
                      onClick={() => playSong(song)}
                    >
                      ▶
                    </button>
                  </div>

                  <div className="song-info">
                    <div>
                      <h3>{song.title}</h3>
                      <p>{song.artistName}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* BOTTOM PLAYER */}
      <div className="player">
        <div className="now-playing">
          <div className="mini-art">
            {currentSong?.cover_url ? (
              <img src={currentSong.cover_url} alt="" />
            ) : (
              <span>🎵</span>
            )}
          </div>

          <div className="now-playing-info">
            <strong>{currentSong?.title || "Choose a song"}</strong>
            <span>
              {currentSong?.artists?.name ||
                currentSong?.artistName ||
                "Moodify"}
            </span>
          </div>

          {currentSong && !currentSong.isLocal && (
            <button
              className="player-heart"
              onClick={() => toggleFavorite(currentSong.id)}
            >
              {isFavorite(currentSong.id) ? "♥" : "♡"}
            </button>
          )}
        </div>

        <div className="player-center">
          <div className="player-controls">
            <button onClick={playPrevious}>⏮</button>

            <button className="main-play" onClick={togglePlay}>
              {isPlaying ? "Ⅱ" : "▶"}
            </button>

            <button onClick={playNext}>⏭</button>
          </div>

          <div className="progress-container">
            <span>{formatTime(currentTime)}</span>

            <input
              type="range"
              min="0"
              max={duration || 0}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
              disabled={!currentSong?.isLocal}
            />

            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="volume">
          <span>{volume === 0 ? "🔇" : "🔊"}</span>

          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={handleVolume}
          />
        </div>
      </div>
    </div>
  );
}

export default App;

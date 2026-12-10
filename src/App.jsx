import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Clock,
  CloudRain,
  Coffee,
  FileAudio,
  Heart,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Smile,
  Sparkles,
  TrendingUp,
  User as UserIcon,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { supabase } from "./supabaseClient";
import Login from "./components/Login";
import Sidebar from "./components/Sidebar";
import TopNav from "./components/TopNav";
import MoodCard from "./components/MoodCard";
import SongCard from "./components/SongCard";
import SearchPage from "./components/SearchPage";
import LibraryPage from "./components/LibraryPage";
import SongDetailsModal from "./components/SongDetailsModal";
import AIAssistantPage from "./components/AIAssistantPage";
import "./App.css";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://backend-gamma-blond-61.vercel.app"
).replace(/\/+$/, "");

const MOOD_DEFINITIONS = [
  { key: "happy", name: "Happy", subtitle: "Feel good vibes", icon: Smile },
  { key: "sad", name: "Sad", subtitle: "Let it out", icon: CloudRain },
  { key: "relax", name: "Relax", subtitle: "Peaceful sounds", icon: Coffee },
  { key: "workout", name: "Workout", subtitle: "Power up", icon: Zap },
  { key: "study", name: "Study", subtitle: "Focus music", icon: BookOpen },
];

const SUPPORTED_LANGUAGES = [
  "Telugu",
  "Hindi",
  "English",
  "Tamil",
  "Malayalam",
  "Kannada",
];

const getRelation = (relation) =>
  Array.isArray(relation) ? relation[0] || null : relation || null;

const getArtistName = (song) =>
  getRelation(song?.artists)?.name ||
  song?.artist ||
  song?.artistName ||
  "Unknown Artist";

const getMoodName = (song) =>
  getRelation(song?.moods)?.name || song?.mood || "";

const formatTime = (seconds) => {
  if (!seconds || !Number.isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
};

function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [activeSection, setActiveSection] = useState("home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [songs, setSongs] = useState([]);
  const [loadingSongs, setLoadingSongs] = useState(false);
  const [songsError, setSongsError] = useState("");
  const [selectedMood, setSelectedMood] = useState("Happy");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("All");
  const [selectedMoodFilter, setSelectedMoodFilter] = useState("All");
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [inspectedSong, setInspectedSong] = useState(null);
  const [localSongs, setLocalSongs] = useState([]);

  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);

  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("moodify_favorites")) || [];
    } catch {
      return [];
    }
  });

  const [recentHistory, setRecentHistory] = useState({
    userId: null,
    items: [],
  });

  // AI MUSIC ASSISTANT (CHAT HISTORY & SAVED AI PLAYLISTS)
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiChatState, setAiChatState] = useState({ userId: null, messages: [] });
  const [savedPlaylistsState, setSavedPlaylistsState] = useState({
    userId: null,
    items: [],
  });

  const audioRef = useRef(null);
  const playNextRef = useRef(() => {});

  // AUTHENTICATION (uses getSession first to avoid noisy AuthSessionMissingError when logged out)
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) console.error("Session check error:", error);
        if (mounted) {
          setUser(data?.session?.user || null);
        }
      } catch (err) {
        console.error("Authentication initialization error:", err);
      } finally {
        if (mounted) setCheckingAuth(false);
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user || null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const recentlyPlayed = useMemo(() => {
    if (!user) return [];
    if (recentHistory.userId === user.id) return recentHistory.items;
    try {
      const saved = localStorage.getItem(`moodify_recent_${user.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }, [user, recentHistory]);

  const aiMessages = useMemo(() => {
    if (!user) return [];
    if (aiChatState.userId === user.id) return aiChatState.messages;
    try {
      const saved = localStorage.getItem(`moodify_ai_chat_${user.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }, [user, aiChatState]);

  const savedAiPlaylists = useMemo(() => {
    if (!user) return [];
    if (savedPlaylistsState.userId === user.id) return savedPlaylistsState.items;
    try {
      const saved = localStorage.getItem(`moodify_saved_ai_playlists_${user.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }, [user, savedPlaylistsState]);

  // LOAD SONGS FROM SUPABASE AFTER LOGIN
  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const fetchSongs = async () => {
      setLoadingSongs(true);
      setSongsError("");

      const { data, error } = await supabase
        .from("songs")
        .select(`
          id,
          title,
          album_name,
          release_year,
          duration_seconds,
          language,
          created_at,
          cover_url,
          audio_url,
          external_url,
          storage_path,
          source_type,
          uploaded_by,
          is_public,
          is_active,
          artists (id, name, image_url),
          moods (id, name)
        `)
        .eq("is_active", true)
        .order("title", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.error("Song loading error:", error);
        setSongsError("Unable to load songs from Supabase right now.");
        setSongs([]);
      } else {
        const normalizedSongs = (data || []).map((song) => ({
          ...song,
          artists: getRelation(song.artists),
          moods: getRelation(song.moods),
        }));
        setSongs(normalizedSongs);
      }

      setLoadingSongs(false);
    };

    fetchSongs();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const activeSongs = useMemo(() => (user ? songs : []), [user, songs]);

  const moodCounts = useMemo(() => {
    const counts = {};
    for (const song of activeSongs) {
      const moodName = getMoodName(song).toLowerCase();
      if (moodName) counts[moodName] = (counts[moodName] || 0) + 1;
    }
    return counts;
  }, [activeSongs]);

  const filteredMoodSongs = useMemo(
    () =>
      activeSongs.filter(
        (song) => getMoodName(song).toLowerCase() === selectedMood.toLowerCase()
      ),
    [activeSongs, selectedMood]
  );

  const trendingSongs = useMemo(() => activeSongs.slice(0, 8), [activeSongs]);

  const popularArtists = useMemo(() => {
    const artistMap = new Map();

    for (const song of activeSongs) {
      const artistObj = getRelation(song.artists);
      const name = artistObj?.name || song.artist || song.artistName;
      if (!name || name === "Unknown Artist") continue;

      const key = artistObj?.id || name.toLowerCase();
      if (!artistMap.has(key)) {
        artistMap.set(key, {
          id: key,
          name,
          image_url: artistObj?.image_url || null,
          trackCount: 1,
        });
      } else {
        const existing = artistMap.get(key);
        existing.trackCount += 1;
        if (!existing.image_url && artistObj?.image_url) {
          existing.image_url = artistObj.image_url;
        }
      }
    }

    return Array.from(artistMap.values()).slice(0, 12);
  }, [activeSongs]);

  const languageCounts = useMemo(() => {
    const counts = {};
    for (const song of activeSongs) {
      const lang = (song.language || "").trim().toLowerCase();
      if (lang) counts[lang] = (counts[lang] || 0) + 1;
    }
    return counts;
  }, [activeSongs]);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return activeSongs.filter((song) => {
      if (selectedLanguage !== "All") {
        const songLang = (song.language || "").trim().toLowerCase();
        if (songLang !== selectedLanguage.toLowerCase()) return false;
      }

      if (selectedMoodFilter !== "All") {
        const songMood = getMoodName(song).toLowerCase();
        if (songMood !== selectedMoodFilter.toLowerCase()) return false;
      }

      if (selectedArtist) {
        const artistObj = getRelation(song.artists);
        const songArtistKey =
          artistObj?.id || (getArtistName(song) || "").toLowerCase();
        if (
          songArtistKey !== selectedArtist.id &&
          getArtistName(song).toLowerCase() !==
            selectedArtist.name.toLowerCase()
        ) {
          return false;
        }
      }

      if (!query) return true;

      const title = (song.title || "").toLowerCase();
      const artist = getArtistName(song).toLowerCase();
      const album = (song.album_name || "").toLowerCase();
      const language = (song.language || "").toLowerCase();
      const mood = getMoodName(song).toLowerCase();

      return (
        title.includes(query) ||
        artist.includes(query) ||
        album.includes(query) ||
        language.includes(query) ||
        mood.includes(query)
      );
    });
  }, [
    activeSongs,
    searchQuery,
    selectedArtist,
    selectedLanguage,
    selectedMoodFilter,
  ]);

  const favoriteSongs = useMemo(
    () => activeSongs.filter((song) => favorites.includes(song.id)),
    [activeSongs, favorites]
  );

  const activeQueue = useMemo(() => {
    if (currentSong?.isLocal) return localSongs;
    if (activeSection === "favorites" && favoriteSongs.length > 0) {
      return favoriteSongs;
    }
    if (activeSection === "search" && searchResults.length > 0) {
      return searchResults;
    }
    if (filteredMoodSongs.length > 0) return filteredMoodSongs;
    return activeSongs;
  }, [
    activeSection,
    activeSongs,
    currentSong,
    favoriteSongs,
    filteredMoodSongs,
    localSongs,
    searchResults,
  ]);

  const recordRecentlyPlayed = useCallback(
    (song) => {
      if (!user || !song || song.isLocal) return;

      const next = [
        song,
        ...recentlyPlayed.filter((item) => item.id !== song.id),
      ].slice(0, 8);

      setRecentHistory({ userId: user.id, items: next });
      try {
        localStorage.setItem(`moodify_recent_${user.id}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    },
    [recentlyPlayed, user]
  );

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

  // OPEN SPOTIFY OR JIOSAAVN LINK
  const openExternalSong = useCallback(
    (song) => {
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

        const validHost = allowedHosts.some(
          (host) => url.hostname === host || url.hostname.endsWith("." + host)
        );

        if (url.protocol !== "https:" || !validHost) {
          alert("This is not a valid Spotify or JioSaavn link.");
          return;
        }

        const newWindow = window.open(
          url.href,
          "_blank",
          "noopener,noreferrer"
        );

        if (!newWindow) {
          alert("Your browser blocked the new tab. Please allow pop-ups.");
          return;
        }

        setCurrentSong(song);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(song.duration_seconds || 0);
        recordRecentlyPlayed(song);
      } catch {
        alert("The song link is invalid. Please check the URL.");
      }
    },
    [recordRecentlyPlayed]
  );

  // PLAY AUDIO OR OPEN EXTERNAL SONG
  const playSong = useCallback(
    async (song) => {
      if (!song) return;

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
      setCurrentTime(0);
      recordRecentlyPlayed(song);

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = audioUrl;
        audioRef.current.volume = volume;

        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch (error) {
          console.error("Audio playback error:", error);
          setIsPlaying(false);
        }
      }
    },
    [openExternalSong, recordRecentlyPlayed, volume]
  );

  const togglePlay = async () => {
    if (!currentSong) {
      if (activeQueue.length > 0) playSong(activeQueue[0]);
      return;
    }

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
        console.error("Playback error:", error);
        setIsPlaying(false);
      }
    }
  };

  const playNext = useCallback(() => {
    if (activeQueue.length === 0) return;
    if (!currentSong) {
      playSong(activeQueue[0]);
      return;
    }

    const currentIndex = activeQueue.findIndex(
      (song) => song.id === currentSong.id
    );
    const nextIndex =
      currentIndex === -1 ? 0 : (currentIndex + 1) % activeQueue.length;

    playSong(activeQueue[nextIndex]);
  }, [activeQueue, currentSong, playSong]);

  const playPrevious = useCallback(() => {
    if (activeQueue.length === 0) return;
    if (!currentSong) {
      playSong(activeQueue[0]);
      return;
    }

    const currentIndex = activeQueue.findIndex(
      (song) => song.id === currentSong.id
    );
    const previousIndex =
      currentIndex <= 0 ? activeQueue.length - 1 : currentIndex - 1;

    playSong(activeQueue[previousIndex]);
  }, [activeQueue, currentSong, playSong]);

  useEffect(() => {
    playNextRef.current = playNext;
  }, [playNext]);

  // AUDIO EVENTS
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration || 0);
    const handleEnded = () => {
      setIsPlaying(false);
      playNextRef.current();
    };

    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", updateDuration);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", updateTime);
      audio.removeEventListener("loadedmetadata", updateDuration);
      audio.removeEventListener("ended", handleEnded);
    };
  }, []);

  const handleSeek = (event) => {
    if (!audioRef.current || !duration) return;
    const newTime = Number(event.target.value);
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolume = (event) => {
    const newVolume = Number(event.target.value);
    setVolume(newVolume);
    if (audioRef.current) audioRef.current.volume = newVolume;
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

  const openSpotifySearch = useCallback((song) => {
    const searchText = `${song.title || ""} ${song.artist || ""}`.trim();
    if (!searchText) return;
    const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(
      searchText
    )}`;
    window.open(spotifyUrl, "_blank", "noopener,noreferrer");
  }, []);

  const handlePlayRecommendedSong = useCallback(
    (song) => {
      if (!song) return;
      if (song.external_url || song.audio_url || song.storage_path) {
        playSong(song);
      } else {
        openSpotifySearch(song);
      }
    },
    [openSpotifySearch, playSong]
  );

  // AI MUSIC ASSISTANT CONVERSATION
  const updateAiMessages = useCallback(
    (nextMessages) => {
      if (!user) return;
      setAiChatState({ userId: user.id, messages: nextMessages });
      try {
        localStorage.setItem(
          `moodify_ai_chat_${user.id}`,
          JSON.stringify(nextMessages.slice(-20))
        );
      } catch {
        // Ignore storage quota errors
      }
    },
    [user]
  );

  const sendAiPrompt = async (rawMessage) => {
    if (aiLoading) return;

    const message = (rawMessage ?? aiPrompt).trim();

    if (message.length < 2) {
      setAiError("Please enter at least 2 characters for Moodify AI.");
      return;
    }

    const userMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: message,
    };

    const updatedHistory = [...aiMessages, userMessage];
    updateAiMessages(updatedHistory);
    setAiPrompt("");
    setAiLoading(true);
    setAiError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const accessToken = session?.access_token;
      if (!accessToken) {
        throw new Error("Your session expired. Please sign in again.");
      }

      const historyPayload = aiMessages.slice(-6).map((turn) => ({
        role: turn.role,
        content: turn.content,
      }));

      const previousIds = aiMessages
        .flatMap((turn) => turn.playlist?.recommendations || [])
        .map((song) => String(song.id))
        .slice(-30);

      const response = await fetch(`${API_BASE_URL}/api/assistant`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          message,
          limit: 10,
          history: historyPayload,
          exclude_ids: previousIds,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || `Request failed (${response.status})`
        );
      }

      if (!data.success) {
        throw new Error(data.message || "The AI search could not be completed.");
      }

      const playlistKey = `ai-pl-${Date.now()}`;
      const assistantMessage = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content:
          data.message || "Here is a personalized playlist for your mood.",
        playlist: {
          key: playlistKey,
          name: data.playlist_name || "Moodify AI Mix",
          description:
            data.playlist_description ||
            "Curated from your Supabase music library.",
          recommendations: data.recommendations || [],
          createdAt: new Date().toISOString(),
        },
      };

      updateAiMessages([...updatedHistory, assistantMessage]);
    } catch (error) {
      console.error("AI search error:", error);
      setAiError(
        error.message || "Unable to connect to Moodify AI. Please try again."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleClearAiChat = () => {
    if (!user) return;
    setAiError("");
    updateAiMessages([]);
  };

  const handleSaveAiPlaylist = (playlist) => {
    if (!user || !playlist) return;
    if (savedAiPlaylists.some((item) => item.key === playlist.key)) return;

    const next = [playlist, ...savedAiPlaylists];
    setSavedPlaylistsState({ userId: user.id, items: next });
    try {
      localStorage.setItem(
        `moodify_saved_ai_playlists_${user.id}`,
        JSON.stringify(next)
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  // LOCAL MP3 UPLOAD
  const handleLocalSongUpload = (event) => {
    const files = Array.from(event.target.files || []);
    const newSongs = files
      .filter((file) => file.type.startsWith("audio/"))
      .map((file, index) => ({
        id: `local-${Date.now()}-${index}`,
        title: file.name.replace(/\.[^/.]+$/, ""),
        artistName: "Local Audio",
        cover_url: null,
        audioUrl: URL.createObjectURL(file),
        isLocal: true,
      }));

    if (newSongs.length > 0) {
      setLocalSongs((previous) => [...previous, ...newSongs]);
      setActiveSection("local");
      playSong(newSongs[0]);
    }

    event.target.value = "";
  };

  const handlePlayMood = (moodName) => {
    const matching = activeSongs.filter(
      (song) => getMoodName(song).toLowerCase() === moodName.toLowerCase()
    );
    if (matching.length > 0) {
      playSong(matching[0]);
    }
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    if (value.trim() && activeSection !== "search") {
      setActiveSection("search");
    }
  };

  const handleSelectArtist = (artist) => {
    setSelectedArtist(artist);
    setSearchQuery("");
    setSelectedLanguage("All");
    setSelectedMoodFilter("All");
    setActiveSection("search");
  };

  const handleResetSearchFilters = () => {
    setSearchQuery("");
    setSelectedLanguage("All");
    setSelectedMoodFilter("All");
    setSelectedArtist(null);
  };

  const handleLogout = async () => {
    if (audioRef.current) audioRef.current.pause();
    setIsPlaying(false);
    setSongs([]);
    setRecentHistory({ userId: null, items: [] });
    setAiChatState({ userId: null, messages: [] });
    setSavedPlaylistsState({ userId: null, items: [] });
    setCurrentSong(null);
    setActiveSection("home");
    try {
      await supabase.auth.signOut();
    } finally {
      setUser(null);
    }
  };

  const savedPlaylistKeys = useMemo(
    () => savedAiPlaylists.map((pl) => pl.key),
    [savedAiPlaylists]
  );

  if (checkingAuth) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Loading Moodify...</p>
      </div>
    );
  }

  if (!user) return <Login />;

  const renderAIAssistantSection = (compact = false) => (
    <AIAssistantPage
      messages={aiMessages}
      prompt={aiPrompt}
      onPromptChange={setAiPrompt}
      onSendPrompt={sendAiPrompt}
      onClearChat={handleClearAiChat}
      loading={aiLoading}
      error={aiError}
      selectedMood={selectedMood}
      currentSongId={currentSong?.id}
      savedPlaylistKeys={savedPlaylistKeys}
      onSavePlaylist={handleSaveAiPlaylist}
      isFavorite={isFavorite}
      getArtistName={getArtistName}
      getMoodName={getMoodName}
      onPlaySong={handlePlayRecommendedSong}
      onToggleFavorite={toggleFavorite}
      onOpenExternal={openExternalSong}
      onInspectSong={setInspectedSong}
      compact={compact}
      onOpenFullAssistant={() => setActiveSection("ai")}
    />
  );

  const canSeek = Boolean(currentSong && !currentSong.external_url && duration > 0);

  return (
    <div className="app-shell">
      <audio ref={audioRef} />

      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        songsCount={activeSongs.length}
        favoritesCount={favorites.length}
        localSongsCount={localSongs.length}
        onLocalSongUpload={handleLocalSongUpload}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="workspace-area">
        <TopNav
          user={user}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          onSearchSubmit={() => setActiveSection("search")}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActiveSection}
          onLogout={handleLogout}
          songCount={activeSongs.length}
        />

        <main className="main-content">
          {songsError && (
            <div className="ai-error" role="alert">
              {songsError}
            </div>
          )}

          {/* HOME DASHBOARD */}
          {activeSection === "home" && (
            <>
              {/* WELCOME HERO */}
              <section className="welcome-hero">
                <div className="welcome-hero-content">
                  <span className="moodify-badge">
                    <Sparkles size={12} />
                    AI-Powered Streaming
                  </span>
                  <h1>Good evening, Welcome to Moodify</h1>
                  <p className="welcome-subtitle">
                    Your music. Your mood. Your moment.
                  </p>
                  <div className="welcome-actions">
                    <button
                      type="button"
                      className="moodify-btn moodify-btn-primary"
                      onClick={() => setActiveSection("ai")}
                    >
                      <Sparkles size={16} />
                      <span>Ask Moodify AI</span>
                    </button>

                    <button
                      type="button"
                      className="moodify-btn moodify-btn-secondary"
                      onClick={() => {
                        if (filteredMoodSongs.length > 0) {
                          playSong(filteredMoodSongs[0]);
                        }
                      }}
                      disabled={filteredMoodSongs.length === 0}
                    >
                      <Play size={16} fill="currentColor" />
                      <span>Play {selectedMood} Mix</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* RECENTLY PLAYED (ACTUAL PLAYBACK HISTORY ONLY) */}
              <section className="dashboard-section">
                <div className="section-header">
                  <div>
                    <div className="section-label">
                      <Clock size={12} /> RECENTLY PLAYED
                    </div>
                    <h2>Jump Back In</h2>
                  </div>
                </div>

                {recentlyPlayed.length > 0 ? (
                  <div className="song-grid">
                    {recentlyPlayed.slice(0, 4).map((song) => (
                      <SongCard
                        key={song.id}
                        song={song}
                        artistName={getArtistName(song)}
                        moodName={getMoodName(song)}
                        language={song.language}
                        isFavorite={isFavorite(song.id)}
                        isCurrent={currentSong?.id === song.id}
                        onPlay={playSong}
                        onToggleFavorite={toggleFavorite}
                        onOpenExternal={openExternalSong}
                        onInspect={setInspectedSong}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-state empty-state-compact">
                    <div className="empty-icon">
                      <Clock size={24} />
                    </div>
                    <h3>No recent playback history yet</h3>
                    <p>
                      Play any track below to build your browser playback history.
                      Cross-device history is not implemented yet because a
                      Supabase <code>listening_history</code> table is not
                      configured.
                    </p>
                  </div>
                )}
              </section>

              {/* MOOD DISCOVERY */}
              <section className="dashboard-section">
                <div className="section-header">
                  <div>
                    <div className="section-label">MOOD DISCOVERY</div>
                    <h2>Choose Your Vibe</h2>
                  </div>
                </div>

                <div className="mood-grid">
                  {MOOD_DEFINITIONS.map((mood) => (
                    <MoodCard
                      key={mood.name}
                      mood={mood}
                      isSelected={selectedMood === mood.name}
                      songCount={moodCounts[mood.name.toLowerCase()] || 0}
                      onSelect={setSelectedMood}
                      onPlayMood={handlePlayMood}
                    />
                  ))}
                </div>
              </section>

              {/* SELECTED MOOD SONGS FROM SUPABASE */}
              <section className="dashboard-section">
                <div className="section-header">
                  <div>
                    <div className="section-label">CURATED FOR YOUR MOOD</div>
                    <h2>{selectedMood} Songs</h2>
                  </div>
                  <span className="section-count">
                    {filteredMoodSongs.length} tracks
                  </span>
                </div>

                {loadingSongs ? (
                  <div className="song-grid">
                    {[1, 2, 3, 4].map((item) => (
                      <div key={item} className="song-skeleton-card">
                        <div className="moodify-skeleton song-skeleton-art" />
                        <div className="moodify-skeleton song-skeleton-line" />
                        <div className="moodify-skeleton song-skeleton-line short" />
                      </div>
                    ))}
                  </div>
                ) : filteredMoodSongs.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">
                      <Music size={28} />
                    </div>
                    <h3>No {selectedMood.toLowerCase()} songs yet</h3>
                    <p>
                      There are no active songs assigned to {selectedMood} in
                      Supabase yet.
                    </p>
                  </div>
                ) : (
                  <div className="song-grid">
                    {filteredMoodSongs.map((song) => (
                      <SongCard
                        key={song.id}
                        song={song}
                        artistName={getArtistName(song)}
                        moodName={getMoodName(song)}
                        language={song.language}
                        isFavorite={isFavorite(song.id)}
                        isCurrent={currentSong?.id === song.id}
                        onPlay={playSong}
                        onToggleFavorite={toggleFavorite}
                        onOpenExternal={openExternalSong}
                        onInspect={setInspectedSong}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* TRENDING MUSIC (ACTUAL SUPABASE TRACKS) */}
              <section className="dashboard-section">
                <div className="section-header">
                  <div>
                    <div className="section-label">
                      <TrendingUp size={12} /> TRENDING MUSIC
                    </div>
                    <h2>Featured Tracks in Library</h2>
                  </div>
                  {activeSongs.length > 8 && (
                    <button
                      type="button"
                      className="see-all"
                      onClick={() => setActiveSection("library")}
                    >
                      Open Music Library ({activeSongs.length}) →
                    </button>
                  )}
                </div>

                {loadingSongs ? (
                  <div className="empty-state">Loading trending music...</div>
                ) : trendingSongs.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">
                      <TrendingUp size={28} />
                    </div>
                    <h3>Your Supabase catalogue is empty</h3>
                    <p>Add active songs in Supabase to populate Trending Music.</p>
                  </div>
                ) : (
                  <div className="song-grid">
                    {trendingSongs.map((song) => (
                      <SongCard
                        key={song.id}
                        song={song}
                        artistName={getArtistName(song)}
                        moodName={getMoodName(song)}
                        language={song.language}
                        isFavorite={isFavorite(song.id)}
                        isCurrent={currentSong?.id === song.id}
                        onPlay={playSong}
                        onToggleFavorite={toggleFavorite}
                        onOpenExternal={openExternalSong}
                        onInspect={setInspectedSong}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* POPULAR ARTISTS (ACTUAL SUPABASE ARTISTS) */}
              <section className="dashboard-section">
                <div className="section-header">
                  <div>
                    <div className="section-label">POPULAR ARTISTS</div>
                    <h2>Artists in Your Catalogue</h2>
                  </div>
                </div>

                {popularArtists.length === 0 ? (
                  <div className="empty-state empty-state-compact">
                    <div className="empty-icon">
                      <UserIcon size={24} />
                    </div>
                    <h3>No artist profiles available yet</h3>
                    <p>
                      Artist circles will appear here automatically once songs
                      have linked records in the Supabase <code>artists</code>{" "}
                      table.
                    </p>
                  </div>
                ) : (
                  <div className="artist-row">
                    {popularArtists.map((artist) => (
                      <button
                        type="button"
                        key={artist.id}
                        className="artist-card"
                        onClick={() => handleSelectArtist(artist)}
                      >
                        <div className="artist-avatar-wrap">
                          {artist.image_url ? (
                            <img src={artist.image_url} alt={artist.name} />
                          ) : (
                            <span className="artist-initial">
                              {artist.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <strong title={artist.name}>{artist.name}</strong>
                        <span>
                          {artist.trackCount}{" "}
                          {artist.trackCount === 1 ? "song" : "songs"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* AI MUSIC ASSISTANT ON HOME */}
              {renderAIAssistantSection(true)}
            </>
          )}

          {/* SEARCH VIEW */}
          {activeSection === "search" && (
            <SearchPage
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedLanguage={selectedLanguage}
              onSelectLanguage={setSelectedLanguage}
              selectedMoodFilter={selectedMoodFilter}
              onSelectMoodFilter={setSelectedMoodFilter}
              selectedArtist={selectedArtist}
              onClearArtist={() => setSelectedArtist(null)}
              onSelectArtist={handleSelectArtist}
              languages={SUPPORTED_LANGUAGES}
              languageCounts={languageCounts}
              moodOptions={MOOD_DEFINITIONS.map((m) => m.name)}
              artists={popularArtists}
              results={searchResults}
              currentSongId={currentSong?.id}
              isFavorite={isFavorite}
              getArtistName={getArtistName}
              getMoodName={getMoodName}
              onPlay={playSong}
              onToggleFavorite={toggleFavorite}
              onOpenExternal={openExternalSong}
              onInspectSong={setInspectedSong}
              onResetFilters={handleResetSearchFilters}
            />
          )}

          {/* MUSIC LIBRARY VIEW */}
          {activeSection === "library" && (
            <LibraryPage
              songs={activeSongs}
              recentlyPlayed={recentlyPlayed}
              recommendedSongs={filteredMoodSongs}
              selectedMood={selectedMood}
              artists={popularArtists}
              languages={SUPPORTED_LANGUAGES}
              languageCounts={languageCounts}
              currentSongId={currentSong?.id}
              isFavorite={isFavorite}
              getArtistName={getArtistName}
              getMoodName={getMoodName}
              onPlay={playSong}
              onToggleFavorite={toggleFavorite}
              onOpenExternal={openExternalSong}
              onInspectSong={setInspectedSong}
              onSelectArtist={handleSelectArtist}
            />
          )}

          {/* AI MUSIC ASSISTANT VIEW */}
          {activeSection === "ai" && renderAIAssistantSection(false)}

          {/* MY PLAYLISTS VIEW */}
          {activeSection === "playlists" && (
            <section className="dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-label">
                    <ListMusic size={12} /> MY PLAYLISTS
                  </div>
                  <h2>Your Saved AI Playlists</h2>
                </div>
                <span className="section-count">
                  {savedAiPlaylists.length}{" "}
                  {savedAiPlaylists.length === 1 ? "playlist" : "playlists"}
                </span>
              </div>

              {savedAiPlaylists.length > 0 ? (
                <div className="saved-playlists-stack">
                  {savedAiPlaylists.map((pl) => (
                    <div key={pl.key} className="saved-playlist-block">
                      <div className="section-header">
                        <div>
                          <div className="section-label">SAVED AI MIX</div>
                          <h3>{pl.name}</h3>
                          {pl.description && (
                            <p className="ai-playlist-desc">{pl.description}</p>
                          )}
                        </div>
                        <span className="section-count">
                          {pl.recommendations.length} songs
                        </span>
                      </div>

                      <div className="song-grid">
                        {pl.recommendations.map((song) => (
                          <SongCard
                            key={`${pl.key}-${song.id}`}
                            song={song}
                            artistName={song.artist || getArtistName(song)}
                            moodName={song.mood || getMoodName(song)}
                            language={song.language}
                            isFavorite={isFavorite(song.id)}
                            isCurrent={currentSong?.id === song.id}
                            onPlay={handlePlayRecommendedSong}
                            onToggleFavorite={toggleFavorite}
                            onOpenExternal={openExternalSong}
                            onInspect={setInspectedSong}
                            reason={song.reason}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">
                    <ListMusic size={28} />
                  </div>
                  <h3>No saved playlists yet</h3>
                  <p>
                    Generate a playlist in Moodify AI and click{" "}
                    <strong>Save Playlist</strong> to store it here. Full
                    Supabase database persistence for custom playlists will be
                    wired in Phase 7.
                  </p>
                  <button
                    type="button"
                    className="moodify-btn moodify-btn-primary empty-cta"
                    onClick={() => setActiveSection("ai")}
                  >
                    <Sparkles size={16} />
                    <span>Open AI Music Assistant</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* FAVORITES VIEW */}
          {activeSection === "favorites" && (
            <section className="dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-label">
                    <Heart size={12} /> FAVORITES
                  </div>
                  <h2>Liked Songs</h2>
                </div>
                <span className="section-count">
                  {favoriteSongs.length} tracks
                </span>
              </div>

              {favoriteSongs.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <Heart size={28} />
                  </div>
                  <h3>No favorite songs yet</h3>
                  <p>
                    Tap the heart icon on any track to save it to your Favorites.
                  </p>
                </div>
              ) : (
                <div className="song-grid">
                  {favoriteSongs.map((song) => (
                    <SongCard
                      key={song.id}
                      song={song}
                      artistName={getArtistName(song)}
                      moodName={getMoodName(song)}
                      language={song.language}
                      isFavorite={true}
                      isCurrent={currentSong?.id === song.id}
                      onPlay={playSong}
                      onToggleFavorite={toggleFavorite}
                      onOpenExternal={openExternalSong}
                      onInspect={setInspectedSong}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* LOCAL SONGS VIEW */}
          {activeSection === "local" && (
            <section className="dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-label">
                    <FileAudio size={12} /> DEVICE LIBRARY
                  </div>
                  <h2>Local Songs</h2>
                </div>

                <label className="moodify-btn moodify-btn-primary">
                  <Plus size={16} />
                  <span>Add Audio Files</span>
                  <input
                    type="file"
                    accept="audio/*"
                    multiple
                    hidden
                    onChange={handleLocalSongUpload}
                  />
                </label>
              </div>

              {localSongs.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <FileAudio size={28} />
                  </div>
                  <h3>No local audio uploaded</h3>
                  <p>
                    Upload MP3, WAV, or audio files from your device to play them
                    directly in Moodify.
                  </p>
                </div>
              ) : (
                <div className="song-grid">
                  {localSongs.map((song) => (
                    <SongCard
                      key={song.id}
                      song={song}
                      artistName={song.artistName}
                      moodName="Local"
                      isFavorite={false}
                      isCurrent={currentSong?.id === song.id}
                      onPlay={playSong}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* SETTINGS VIEW */}
          {activeSection === "settings" && (
            <section className="dashboard-section">
              <div className="section-header">
                <div>
                  <div className="section-label">ACCOUNT &amp; PREFERENCES</div>
                  <h2>Settings</h2>
                </div>
              </div>

              <div className="settings-grid">
                <div className="moodify-card settings-card">
                  <h3>Account Profile</h3>
                  <div className="settings-row">
                    <span>Full Name</span>
                    <strong>
                      {user.user_metadata?.full_name || "Not set"}
                    </strong>
                  </div>
                  <div className="settings-row">
                    <span>Email</span>
                    <strong>{user.email}</strong>
                  </div>
                  <div className="settings-row">
                    <span>Catalogue Tracks</span>
                    <strong>{activeSongs.length} active songs</strong>
                  </div>
                  <button
                    type="button"
                    className="moodify-btn moodify-btn-secondary settings-logout"
                    onClick={handleLogout}
                  >
                    Sign Out
                  </button>
                </div>

                <div className="moodify-card settings-card">
                  <h3>Audio &amp; Playback</h3>
                  <div className="settings-row">
                    <span>Master Volume</span>
                    <strong>{Math.round(volume * 100)}%</strong>
                  </div>
                  <div className="settings-row">
                    <span>Favorites Saved</span>
                    <strong>{favorites.length} songs (browser storage)</strong>
                  </div>
                  <div className="settings-row">
                    <span>AI Assistant Backend</span>
                    <strong>FastAPI + Google Gemini</strong>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* SONG DETAILS MODAL */}
      <SongDetailsModal
        song={inspectedSong}
        artistName={
          inspectedSong
            ? getArtistName(inspectedSong) === "Unknown Artist"
              ? inspectedSong.artistName || "Unknown Artist"
              : getArtistName(inspectedSong)
            : ""
        }
        moodName={inspectedSong ? getMoodName(inspectedSong) : ""}
        isFavorite={inspectedSong ? isFavorite(inspectedSong.id) : false}
        formatTime={formatTime}
        onClose={() => setInspectedSong(null)}
        onPlay={playSong}
        onToggleFavorite={toggleFavorite}
        onOpenExternal={openExternalSong}
      />

      {/* FIXED BOTTOM MUSIC PLAYER */}
      <footer className="player" aria-label="Music player">
        <div className="now-playing">
          <div className="mini-art">
            {currentSong?.cover_url ? (
              <img src={currentSong.cover_url} alt={currentSong.title} />
            ) : (
              <Music size={20} />
            )}
          </div>

          <div className="now-playing-info">
            <strong>{currentSong?.title || "Choose a track to play"}</strong>
            <span>
              {currentSong
                ? getArtistName(currentSong) === "Unknown Artist"
                  ? currentSong.artistName || "Unknown Artist"
                  : getArtistName(currentSong)
                : "Moodify Studio"}
            </span>
          </div>

          {currentSong && !currentSong.isLocal && (
            <button
              type="button"
              className={`player-heart ${
                isFavorite(currentSong.id) ? "favorite-active" : ""
              }`}
              onClick={() => toggleFavorite(currentSong.id)}
              title="Toggle favorite"
              aria-label="Toggle favorite"
            >
              <Heart
                size={18}
                fill={isFavorite(currentSong.id) ? "currentColor" : "none"}
              />
            </button>
          )}
        </div>

        <div className="player-center">
          <div className="player-controls">
            <button
              type="button"
              onClick={playPrevious}
              title="Previous song"
              aria-label="Previous song"
            >
              <SkipBack size={18} />
            </button>

            <button
              type="button"
              className="main-play"
              onClick={togglePlay}
              title={isPlaying ? "Pause" : "Play"}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <Pause size={18} fill="currentColor" />
              ) : (
                <Play size={18} fill="currentColor" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              title="Next song"
              aria-label="Next song"
            >
              <SkipForward size={18} />
            </button>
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
              disabled={!canSeek}
              aria-label="Playback progress"
            />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="volume">
          <button
            type="button"
            className="volume-toggle"
            onClick={() => {
              const nextVol = volume === 0 ? 1 : 0;
              setVolume(nextVol);
              if (audioRef.current) audioRef.current.volume = nextVol;
            }}
            aria-label={volume === 0 ? "Unmute" : "Mute"}
          >
            {volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={handleVolume}
            aria-label="Volume"
          />
        </div>
      </footer>
    </div>
  );
}

export default App;

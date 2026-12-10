import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BookOpen,
  Clock,
  CloudRain,
  Coffee,
  FileAudio,
  Heart,
  Music,
  Play,
  Plus,
  Smile,
  Sparkles,
  TrendingUp,
  User as UserIcon,
  Zap,
} from "lucide-react";
import { supabase } from "./supabaseClient";
import Sidebar from "./components/Sidebar";
import TopNav from "./components/TopNav";
import MoodCard from "./components/MoodCard";
import SongCard from "./components/SongCard";
import AIAssistantPage from "./components/AIAssistantPage";
import MusicPlayer from "./components/MusicPlayer";
import "./App.css";

const Login = lazy(() => import("./components/Login"));
const SearchPage = lazy(() => import("./components/SearchPage"));
const LibraryPage = lazy(() => import("./components/LibraryPage"));
const PlaylistsPage = lazy(() => import("./components/PlaylistsPage"));
const ProfilePage = lazy(() => import("./components/ProfilePage"));
const SongDetailsModal = lazy(() => import("./components/SongDetailsModal"));
const PlaylistPickerModal = lazy(() =>
  import("./components/PlaylistPickerModal")
);

const SECTION_TITLES = {
  home: "Home",
  search: "Smart Search",
  library: "Music Library",
  ai: "AI Music Assistant",
  playlists: "My Playlists",
  favorites: "Favorites",
  local: "Local Songs",
  settings: "Profile & Settings",
};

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
  const [audioLoading, setAudioLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);

  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState("off"); // "off" | "all" | "one"
  const [queueOpen, setQueueOpen] = useState(false);
  const [playbackQueue, setPlaybackQueue] = useState([]);
  const [queueLabel, setQueueLabel] = useState("");
  const [playHistoryStack, setPlayHistoryStack] = useState([]);

  const [favorites, setFavorites] = useState([]);
  const [recentSongIds, setRecentSongIds] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [profile, setProfile] = useState(null);
  const [moodOptions, setMoodOptions] = useState([]);
  const [playlistModalState, setPlaylistModalState] = useState({
    mode: null,
    song: null,
    targetPlaylist: null,
  });
  const [toastMessage, setToastMessage] = useState("");

  // AI MUSIC ASSISTANT (CHAT HISTORY)
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiChatState, setAiChatState] = useState({ userId: null, messages: [] });
  const [savedAiKeys, setSavedAiKeys] = useState([]);

  const audioRef = useRef(null);
  const playNextRef = useRef(() => {});
  const repeatModeRef = useRef("off");
  const currentSongRef = useRef(null);
  const localBlobUrlsRef = useRef(new Set());
  const toastTimerRef = useRef(null);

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

  const showToast = useCallback((message) => {
    if (!message) return;
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage("");
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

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

  // LOAD SONGS + USER DATA (FAVORITES, PLAYLISTS, HISTORY, PROFILE) FROM SUPABASE
  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const loadUserWorkspace = async () => {
      setLoadingSongs(true);
      setLoadingPlaylists(true);
      setSongsError("");

      const [
        songsRes,
        favoritesRes,
        historyRes,
        playlistsRes,
        profileRes,
        moodsRes,
      ] = await Promise.all([
        supabase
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
          .order("title", { ascending: true }),
        supabase
          .from("user_favorites")
          .select("song_id, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("listening_history")
          .select("song_id, played_at")
          .eq("user_id", user.id)
          .order("played_at", { ascending: false })
          .limit(12),
        supabase
          .from("playlists")
          .select(
            "id, user_id, name, description, cover_url, is_public, created_at, playlist_songs (id, song_id, position, added_at)"
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("id, full_name, username, avatar_url, favorite_mood_id")
          .eq("id", user.id)
          .maybeSingle(),
        supabase.from("moods").select("id, name").order("name", { ascending: true }),
      ]);

      if (cancelled) return;

      let loadedSongs = [];
      if (songsRes.error) {
        console.error("Song loading error:", songsRes.error);
        setSongsError("Unable to load songs from Supabase right now.");
        setSongs([]);
      } else {
        loadedSongs = (songsRes.data || []).map((song) => ({
          ...song,
          artists: getRelation(song.artists),
          moods: getRelation(song.moods),
        }));
        setSongs(loadedSongs);
      }
      setLoadingSongs(false);

      // Favorites from Supabase (one-time migration from localStorage if DB empty)
      if (favoritesRes.error) {
        console.error("Favorites loading error:", favoritesRes.error);
      } else {
        const dbFavIds = (favoritesRes.data || []).map((row) => row.song_id);
        if (dbFavIds.length === 0 && loadedSongs.length > 0) {
          try {
            const legacyFavs = JSON.parse(
              localStorage.getItem("moodify_favorites") || "[]"
            );
            const validIds = new Set(loadedSongs.map((s) => s.id));
            const toMigrate = legacyFavs.filter((id) => validIds.has(id));
            if (toMigrate.length > 0) {
              const { error: migrateErr } = await supabase
                .from("user_favorites")
                .insert(
                  toMigrate.map((song_id) => ({ user_id: user.id, song_id }))
                );
              if (!migrateErr || migrateErr.code === "23505") {
                setFavorites(toMigrate);
                localStorage.removeItem("moodify_favorites");
              } else {
                setFavorites(dbFavIds);
              }
            } else {
              setFavorites(dbFavIds);
            }
          } catch {
            setFavorites(dbFavIds);
          }
        } else {
          setFavorites(dbFavIds);
        }
      }

      // Listening history from Supabase
      if (historyRes.error) {
        console.error("Listening history loading error:", historyRes.error);
      } else {
        setRecentSongIds((historyRes.data || []).map((row) => row.song_id));
      }

      // Playlists from Supabase
      if (playlistsRes.error) {
        console.error("Playlists loading error:", playlistsRes.error);
        setPlaylists([]);
      } else {
        setPlaylists(playlistsRes.data || []);
      }
      setLoadingPlaylists(false);

      // Profile & moods
      if (!profileRes.error) {
        setProfile(profileRes.data || null);
      }
      if (!moodsRes.error) {
        setMoodOptions(moodsRes.data || []);
      }
    };

    loadUserWorkspace();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const activeSongs = useMemo(() => (user ? songs : []), [user, songs]);

  const songsById = useMemo(
    () => new Map(activeSongs.map((song) => [song.id, song])),
    [activeSongs]
  );

  const recentlyPlayed = useMemo(
    () => recentSongIds.map((id) => songsById.get(id)).filter(Boolean),
    [recentSongIds, songsById]
  );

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

  const effectiveQueue = useMemo(() => {
    if (playbackQueue.length > 0) return playbackQueue;
    return activeQueue;
  }, [activeQueue, playbackQueue]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);

  useEffect(() => {
    currentSongRef.current = currentSong;
  }, [currentSong]);

  // Revoke any created local blob URLs when unmounting
  useEffect(() => {
    const blobSet = localBlobUrlsRef.current;
    return () => {
      blobSet.forEach((url) => URL.revokeObjectURL(url));
      blobSet.clear();
    };
  }, []);

  const recordRecentlyPlayed = useCallback(
    async (song) => {
      if (!user || !song || song.isLocal) return;

      setRecentSongIds((prev) => [
        song.id,
        ...prev.filter((id) => id !== song.id),
      ].slice(0, 12));

      const { error } = await supabase.from("listening_history").upsert(
        {
          user_id: user.id,
          song_id: song.id,
          played_at: new Date().toISOString(),
        },
        { onConflict: "user_id,song_id" }
      );

      if (error) {
        console.error("Listening history upsert error:", error);
      }
    },
    [user]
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
    (song, queueSongs = null, label = "") => {
      setPlaybackError("");

      if (!song.external_url) {
        setPlaybackError(
          `"${song.title}" does not have a Spotify or JioSaavn link.`
        );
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
          setPlaybackError("This is not a valid Spotify or JioSaavn link.");
          return;
        }

        if (Array.isArray(queueSongs) && queueSongs.length > 0) {
          setPlaybackQueue(queueSongs);
          if (label) setQueueLabel(label);
        }

        window.open(url.href, "_blank", "noopener,noreferrer");

        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.removeAttribute("src");
          audioRef.current.load();
        }
        setAudioLoading(false);
        setCurrentSong(song);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(song.duration_seconds || 0);
        recordRecentlyPlayed(song);
      } catch {
        setPlaybackError("The song link is invalid. Please check the URL.");
      }
    },
    [recordRecentlyPlayed]
  );

  // PLAY AUDIO OR OPEN EXTERNAL SONG
  const playSong = useCallback(
    async (
      song,
      queueSongs = null,
      label = "",
      { pushHistory = true } = {}
    ) => {
      if (!song) return;
      setPlaybackError("");

      const previousSong = currentSongRef.current;
      if (pushHistory && previousSong && previousSong.id !== song.id) {
        setPlayHistoryStack((prev) => [...prev.slice(-49), previousSong]);
      }

      if (Array.isArray(queueSongs) && queueSongs.length > 0) {
        setPlaybackQueue(queueSongs);
        if (label) setQueueLabel(label);
      }

      if (song.external_url && !song.isLocal) {
        openExternalSong(song, queueSongs, label);
        return;
      }

      const audioUrl = song.audioUrl || getAudioUrl(song);

      if (!audioUrl) {
        setAudioLoading(false);
        setIsPlaying(false);
        setPlaybackError(
          `"${song.title}" does not have a playable audio file or external link.`
        );
        return;
      }

      setCurrentSong({ ...song, audioUrl });
      setCurrentTime(0);
      setDuration(song.duration_seconds || 0);
      recordRecentlyPlayed(song);

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = audioUrl;
        audioRef.current.volume = volume;
        setAudioLoading(true);

        try {
          await audioRef.current.play();
          setIsPlaying(true);
          setAudioLoading(false);
          if (
            Number.isFinite(audioRef.current.duration) &&
            audioRef.current.duration > 0
          ) {
            setDuration(audioRef.current.duration);
          }
        } catch (error) {
          setAudioLoading(false);
          setIsPlaying(false);
          if (error?.name !== "AbortError") {
            console.error("Audio playback error:", error);
            setPlaybackError(
              `Unable to play "${song.title}". The audio stream may be unavailable or blocked by your browser.`
            );
          }
        }
      }
    },
    [openExternalSong, recordRecentlyPlayed, volume]
  );

  const togglePlay = async () => {
    setPlaybackError("");

    if (!currentSong) {
      if (effectiveQueue.length > 0) {
        playSong(effectiveQueue[0], effectiveQueue, queueLabel || "Up Next");
      } else {
        setPlaybackError("No playable tracks in your current view yet.");
      }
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
        setAudioLoading(true);
        await audioRef.current.play();
        setIsPlaying(true);
        setAudioLoading(false);
      } catch (error) {
        setAudioLoading(false);
        setIsPlaying(false);
        if (error?.name !== "AbortError") {
          console.error("Playback error:", error);
          setPlaybackError("Playback could not start. Please try again.");
        }
      }
    }
  };

  const playNext = useCallback(
    (fromEnded = false) => {
      if (effectiveQueue.length === 0) return;

      if (!currentSong) {
        playSong(effectiveQueue[0], effectiveQueue, queueLabel);
        return;
      }

      if (isShuffled) {
        if (effectiveQueue.length === 1) {
          if (fromEnded && repeatMode === "off") {
            setIsPlaying(false);
            return;
          }
          playSong(effectiveQueue[0], null, "", { pushHistory: false });
          return;
        }

        const candidates = effectiveQueue.filter(
          (song) => song.id !== currentSong.id
        );
        const randomSong =
          candidates[Math.floor(Math.random() * candidates.length)];
        playSong(randomSong, null, "", { pushHistory: true });
        return;
      }

      const currentIndex = effectiveQueue.findIndex(
        (song) => song.id === currentSong.id
      );

      if (currentIndex === effectiveQueue.length - 1) {
        if (fromEnded && repeatMode === "off") {
          setIsPlaying(false);
          return;
        }
        playSong(effectiveQueue[0], null, "", { pushHistory: true });
        return;
      }

      const nextIndex = currentIndex === -1 ? 0 : currentIndex + 1;
      playSong(effectiveQueue[nextIndex], null, "", { pushHistory: true });
    },
    [currentSong, effectiveQueue, isShuffled, playSong, queueLabel, repeatMode]
  );

  const playPrevious = useCallback(() => {
    if (effectiveQueue.length === 0 && playHistoryStack.length === 0) return;

    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    if (playHistoryStack.length > 0) {
      const previousSong = playHistoryStack[playHistoryStack.length - 1];
      setPlayHistoryStack((prev) => prev.slice(0, -1));
      playSong(previousSong, null, "", { pushHistory: false });
      return;
    }

    if (!currentSong) {
      playSong(effectiveQueue[0], effectiveQueue, queueLabel);
      return;
    }

    const currentIndex = effectiveQueue.findIndex(
      (song) => song.id === currentSong.id
    );
    const previousIndex =
      currentIndex <= 0 ? effectiveQueue.length - 1 : currentIndex - 1;

    playSong(effectiveQueue[previousIndex], null, "", { pushHistory: false });
  }, [currentSong, effectiveQueue, playHistoryStack, playSong, queueLabel]);

  useEffect(() => {
    playNextRef.current = () => playNext(true);
  }, [playNext]);

  const hasAuthenticatedUser = Boolean(user);

  // AUDIO EVENTS (TIME, DURATION, LOADING, ERROR, REPEAT ONE / NEXT)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handleLoadStart = () => setAudioLoading(true);
    const handleWaiting = () => setAudioLoading(true);
    const handleCanPlay = () => {
      setAudioLoading(false);
      setPlaybackError("");
      updateDuration();
    };
    const handlePlayEvent = () => {
      setAudioLoading(false);
      setIsPlaying(true);
      updateDuration();
    };
    const handlePauseEvent = () => setIsPlaying(false);
    const handleError = () => {
      setAudioLoading(false);
      setIsPlaying(false);
      setPlaybackError(
        "Unable to load or play this audio track. Please try another song."
      );
    };
    const handleEnded = () => {
      if (repeatModeRef.current === "one") {
        audio.currentTime = 0;
        setCurrentTime(0);
        audio.play().catch(() => {
          setIsPlaying(false);
          setPlaybackError("Unable to repeat track.");
        });
        return;
      }
      setIsPlaying(false);
      playNextRef.current();
    };

    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", updateDuration);
    audio.addEventListener("durationchange", updateDuration);
    audio.addEventListener("loadstart", handleLoadStart);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("playing", handlePlayEvent);
    audio.addEventListener("pause", handlePauseEvent);
    audio.addEventListener("error", handleError);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", updateTime);
      audio.removeEventListener("loadedmetadata", updateDuration);
      audio.removeEventListener("durationchange", updateDuration);
      audio.removeEventListener("loadstart", handleLoadStart);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("playing", handlePlayEvent);
      audio.removeEventListener("pause", handlePauseEvent);
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [checkingAuth, hasAuthenticatedUser]);

  const cycleRepeatMode = () => {
    setRepeatMode((prev) =>
      prev === "off" ? "all" : prev === "all" ? "one" : "off"
    );
  };

  const handleRemoveFromQueue = (songId) => {
    setPlaybackQueue((prev) => prev.filter((item) => item.id !== songId));
  };

  const handleClearQueue = () => {
    setPlaybackQueue([]);
    setQueueLabel("");
  };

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

  // FAVORITES (SUPABASE USER_FAVORITES WITH RLS)
  const toggleFavorite = async (songId) => {
    if (!user || !songId || String(songId).startsWith("local-")) return;

    const alreadyFav = favorites.includes(songId);
    const previousFavorites = favorites;
    const nextFavorites = alreadyFav
      ? favorites.filter((id) => id !== songId)
      : [songId, ...favorites];

    setFavorites(nextFavorites);

    if (alreadyFav) {
      const { error } = await supabase
        .from("user_favorites")
        .delete()
        .eq("user_id", user.id)
        .eq("song_id", songId);

      if (error) {
        console.error("Remove favorite error:", error);
        setFavorites(previousFavorites);
        showToast("Could not remove favorite. Please try again.");
      } else {
        showToast("Removed from Favorites");
      }
    } else {
      const { error } = await supabase
        .from("user_favorites")
        .insert({ user_id: user.id, song_id: songId });

      if (error && error.code !== "23505") {
        console.error("Add favorite error:", error.message || error);
        setFavorites(previousFavorites);
        showToast("Could not save favorite. Please try again.");
      } else {
        showToast("Saved to Favorites");
      }
    }
  };

  const isFavorite = (songId) => favorites.includes(songId);

  // PLAYLIST CRUD (SUPABASE PLAYLISTS & PLAYLIST_SONGS WITH RLS)
  const handleCreatePlaylist = async ({ name, description = "", cover_url = null }) => {
    if (!user || !name?.trim()) return null;

    const { data, error } = await supabase
      .from("playlists")
      .insert({
        user_id: user.id,
        name: name.trim(),
        description: description?.trim() || null,
        cover_url,
        is_public: false,
      })
      .select("id, user_id, name, description, cover_url, is_public, created_at")
      .single();

    if (error) {
      console.error("Create playlist error:", error);
      showToast("Unable to create playlist.");
      return null;
    }

    const createdPlaylist = { ...data, playlist_songs: [] };
    setPlaylists((prev) => [createdPlaylist, ...prev]);
    showToast(`Created playlist "${data.name}"`);
    return createdPlaylist;
  };

  const handleRenamePlaylist = async (playlistId, { name, description }) => {
    if (!user || !playlistId || !name?.trim()) return false;

    const { data, error } = await supabase
      .from("playlists")
      .update({
        name: name.trim(),
        description: description?.trim() || null,
      })
      .eq("id", playlistId)
      .eq("user_id", user.id)
      .select("id, name, description")
      .single();

    if (error) {
      console.error("Rename playlist error:", error);
      showToast("Unable to update playlist.");
      return false;
    }

    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? { ...pl, name: data.name, description: data.description }
          : pl
      )
    );
    showToast(`Updated playlist "${data.name}"`);
    return true;
  };

  const handleDeletePlaylist = async (playlistId) => {
    if (!user || !playlistId) return false;

    const { error: songsErr } = await supabase
      .from("playlist_songs")
      .delete()
      .eq("playlist_id", playlistId);

    if (songsErr) {
      console.error("Delete playlist songs error:", songsErr);
      showToast("Unable to delete playlist tracks.");
      return false;
    }

    const { error } = await supabase
      .from("playlists")
      .delete()
      .eq("id", playlistId)
      .eq("user_id", user.id);

    if (error) {
      console.error("Delete playlist error:", error);
      showToast("Unable to delete playlist.");
      return false;
    }

    setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
    showToast("Playlist deleted");
    return true;
  };

  const handleAddSongToPlaylist = async (playlistId, song) => {
    if (!user || !playlistId || !song || song.isLocal) return false;

    const target = playlists.find((pl) => pl.id === playlistId);
    const existingEntries = target?.playlist_songs || [];
    if (existingEntries.some((entry) => entry.song_id === song.id)) {
      showToast(`"${song.title}" is already in this playlist.`);
      return false;
    }

    const nextPosition =
      existingEntries.reduce(
        (maxPos, entry) => Math.max(maxPos, entry.position ?? 0),
        -1
      ) + 1;

    const { data, error } = await supabase
      .from("playlist_songs")
      .insert({
        playlist_id: playlistId,
        song_id: song.id,
        position: nextPosition,
      })
      .select("id, song_id, position, added_at")
      .single();

    if (error) {
      console.error("Add song to playlist error:", error);
      showToast("Could not add song to playlist.");
      return false;
    }

    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              cover_url: pl.cover_url || song.cover_url || null,
              playlist_songs: [...(pl.playlist_songs || []), data],
            }
          : pl
      )
    );
    showToast(`Added "${song.title}" to playlist`);
    return true;
  };

  const handleCreateAndAddSong = async (playlistName, song) => {
    const created = await handleCreatePlaylist({
      name: playlistName,
      cover_url: song?.cover_url || null,
    });
    if (created && song) {
      await handleAddSongToPlaylist(created.id, song);
    }
  };

  const handleRemoveSongFromPlaylist = async (playlistId, entryId) => {
    if (!user || !playlistId || !entryId) return false;

    const { error } = await supabase
      .from("playlist_songs")
      .delete()
      .eq("id", entryId)
      .eq("playlist_id", playlistId);

    if (error) {
      console.error("Remove song from playlist error:", error);
      showToast("Could not remove song from playlist.");
      return false;
    }

    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              playlist_songs: (pl.playlist_songs || []).filter(
                (entry) => entry.id !== entryId
              ),
            }
          : pl
      )
    );
    showToast("Song removed from playlist");
    return true;
  };

  const handleSaveProfile = async (updates) => {
    if (!user) return { error: "Please sign in again." };

    const { data, error } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          full_name: updates.full_name,
          username: updates.username,
          avatar_url: updates.avatar_url,
          favorite_mood_id: updates.favorite_mood_id,
        },
        { onConflict: "id" }
      )
      .select("id, full_name, username, avatar_url, favorite_mood_id")
      .single();

    if (error) {
      console.error("Profile save error:", error);
      return { error: error.message || "Unable to save profile." };
    }

    const { error: authErr } = await supabase.auth.updateUser({
      data: { full_name: updates.full_name },
    });
    if (authErr) {
      console.warn("Auth metadata update warning:", authErr);
    }

    setProfile(data);
    showToast("Profile updated");
    return { data };
  };

  const openSpotifySearch = useCallback((song) => {
    const searchText = `${song.title || ""} ${song.artist || ""}`.trim();
    if (!searchText) return;
    const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(
      searchText
    )}`;
    window.open(spotifyUrl, "_blank", "noopener,noreferrer");
  }, []);

  const handlePlayRecommendedSong = useCallback(
    (song, queueSongs = null, label = "Moodify AI") => {
      if (!song) return;
      if (song.external_url || song.audio_url || song.storage_path) {
        playSong(song, queueSongs, label);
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

  const handleSaveAiPlaylist = async (playlist) => {
    if (!user || !playlist || savedAiKeys.includes(playlist.key)) return;

    const created = await handleCreatePlaylist({
      name: playlist.name || "Moodify AI Mix",
      description:
        playlist.description || "Curated with Moodify AI",
      cover_url: playlist.recommendations?.[0]?.cover_url || null,
    });

    if (!created) return;

    const validRecs = (playlist.recommendations || []).filter(
      (song) => song?.id && !String(song.id).startsWith("local-")
    );

    if (validRecs.length > 0) {
      const rows = validRecs.map((song, index) => ({
        playlist_id: created.id,
        song_id: song.id,
        position: index,
      }));

      const { data: insertedSongs, error: insertErr } = await supabase
        .from("playlist_songs")
        .insert(rows)
        .select("id, song_id, position, added_at");

      if (insertErr) {
        console.error("Save AI playlist songs error:", insertErr);
        showToast("Playlist created, but some songs could not be saved.");
      } else {
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === created.id
              ? { ...pl, playlist_songs: insertedSongs || [] }
              : pl
          )
        );
      }
    }

    setSavedAiKeys((prev) => [...prev, playlist.key]);
    showToast(`Saved "${created.name}" to My Playlists`);
  };

  // LOCAL MP3 UPLOAD (WITH BLOB TRACKING & VALIDATION)
  const handleLocalSongUpload = (event) => {
    const files = Array.from(event.target.files || []);
    const audioFiles = files.filter((file) => file.type.startsWith("audio/"));
    const hasInvalid = audioFiles.length < files.length;

    if (audioFiles.length === 0) {
      if (hasInvalid) {
        setPlaybackError("Please select valid audio files (MP3, WAV, OGG, M4A).");
      }
      event.target.value = "";
      return;
    }

    if (hasInvalid) {
      setPlaybackError("Some non-audio files were skipped.");
    } else {
      setPlaybackError("");
    }

    const newSongs = audioFiles.map((file, index) => {
      const blobUrl = URL.createObjectURL(file);
      localBlobUrlsRef.current.add(blobUrl);
      return {
        id: `local-${Date.now()}-${index}`,
        title: file.name.replace(/\.[^/.]+$/, ""),
        artistName: "Local Audio",
        cover_url: null,
        audioUrl: blobUrl,
        isLocal: true,
      };
    });

    const updatedLocalSongs = [...localSongs, ...newSongs];
    setLocalSongs(updatedLocalSongs);
    setActiveSection("local");
    playSong(newSongs[0], updatedLocalSongs, "Local Songs");

    event.target.value = "";
  };

  const handleRemoveLocalSong = (song) => {
    if (!song) return;
    if (song.audioUrl && song.audioUrl.startsWith("blob:")) {
      URL.revokeObjectURL(song.audioUrl);
      localBlobUrlsRef.current.delete(song.audioUrl);
    }

    setLocalSongs((prev) => prev.filter((item) => item.id !== song.id));
    setPlaybackQueue((prev) => prev.filter((item) => item.id !== song.id));

    if (currentSong?.id === song.id) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
      }
      setCurrentSong(null);
      setIsPlaying(false);
      setAudioLoading(false);
      setCurrentTime(0);
      setDuration(0);
    }
  };

  const handlePlayMood = (moodName) => {
    const matching = activeSongs.filter(
      (song) => getMoodName(song).toLowerCase() === moodName.toLowerCase()
    );
    if (matching.length > 0) {
      playSong(matching[0], matching, `${moodName} Mix`);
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
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
    }
    localBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    localBlobUrlsRef.current.clear();

    setIsPlaying(false);
    setAudioLoading(false);
    setPlaybackError("");
    setSongs([]);
    setFavorites([]);
    setRecentSongIds([]);
    setPlaylists([]);
    setProfile(null);
    setMoodOptions([]);
    setPlaylistModalState({ mode: null, song: null, targetPlaylist: null });
    setLocalSongs([]);
    setPlaybackQueue([]);
    setQueueLabel("");
    setPlayHistoryStack([]);
    setQueueOpen(false);
    setAiChatState({ userId: null, messages: [] });
    setSavedAiKeys([]);
    setCurrentSong(null);
    setActiveSection("home");
    try {
      await supabase.auth.signOut();
    } finally {
      setUser(null);
    }
  };

  // Dynamic browser tab title for branding & now-playing UX
  useEffect(() => {
    if (!user) {
      document.title = "Sign In — Moodify";
      return;
    }

    if (currentSong && isPlaying) {
      const artist =
        getArtistName(currentSong) === "Unknown Artist"
          ? currentSong.artistName || "Moodify"
          : getArtistName(currentSong);
      document.title = `${currentSong.title} · ${artist} — Moodify`;
      return;
    }

    const sectionTitle = SECTION_TITLES[activeSection] || "Music";
    document.title = `Moodify — ${sectionTitle}`;
  }, [activeSection, currentSong, isPlaying, user]);

  if (checkingAuth) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Loading Moodify...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense
        fallback={
          <div className="loading-screen">
            <div className="loading-spinner" />
            <p>Loading Moodify...</p>
          </div>
        }
      >
        <Login />
      </Suspense>
    );
  }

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
      savedPlaylistKeys={savedAiKeys}
      onSavePlaylist={handleSaveAiPlaylist}
      isFavorite={isFavorite}
      getArtistName={getArtistName}
      getMoodName={getMoodName}
      onPlaySong={handlePlayRecommendedSong}
      onToggleFavorite={toggleFavorite}
      onOpenExternal={openExternalSong}
      onInspectSong={setInspectedSong}
      onAddToPlaylist={(song) =>
        setPlaylistModalState({ mode: "pick-playlist", song, targetPlaylist: null })
      }
      compact={compact}
      onOpenFullAssistant={() => setActiveSection("ai")}
    />
  );

  return (
    <div className="app-shell">
      <audio ref={audioRef} />

      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        songsCount={activeSongs.length}
        playlistsCount={playlists.length}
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
          profile={profile}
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
                          playSong(
                            filteredMoodSongs[0],
                            filteredMoodSongs,
                            `${selectedMood} Mix`
                          );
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
                        onPlay={(selected) =>
                          playSong(
                            selected,
                            recentlyPlayed.slice(0, 4),
                            "Recently Played"
                          )
                        }
                        onToggleFavorite={toggleFavorite}
                        onOpenExternal={(selected) =>
                          openExternalSong(
                            selected,
                            recentlyPlayed.slice(0, 4),
                            "Recently Played"
                          )
                        }
                        onInspect={setInspectedSong}
                        onAddToPlaylist={(selected) =>
                          setPlaylistModalState({
                            mode: "pick-playlist",
                            song: selected,
                            targetPlaylist: null,
                          })
                        }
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
                      Play any track below to record your playback history in
                      Supabase so you can jump back in across devices.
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
                        onPlay={(selected) =>
                          playSong(
                            selected,
                            filteredMoodSongs,
                            `${selectedMood} Mix`
                          )
                        }
                        onToggleFavorite={toggleFavorite}
                        onOpenExternal={(selected) =>
                          openExternalSong(
                            selected,
                            filteredMoodSongs,
                            `${selectedMood} Mix`
                          )
                        }
                        onInspect={setInspectedSong}
                        onAddToPlaylist={(selected) =>
                          setPlaylistModalState({
                            mode: "pick-playlist",
                            song: selected,
                            targetPlaylist: null,
                          })
                        }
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
                        onPlay={(selected) =>
                          playSong(selected, trendingSongs, "Trending Music")
                        }
                        onToggleFavorite={toggleFavorite}
                        onOpenExternal={(selected) =>
                          openExternalSong(
                            selected,
                            trendingSongs,
                            "Trending Music"
                          )
                        }
                        onInspect={setInspectedSong}
                        onAddToPlaylist={(selected) =>
                          setPlaylistModalState({
                            mode: "pick-playlist",
                            song: selected,
                            targetPlaylist: null,
                          })
                        }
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
                            <img
                              src={artist.image_url}
                              alt={artist.name}
                              loading="lazy"
                              decoding="async"
                            />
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
            <Suspense fallback={<div className="empty-state">Loading Search...</div>}>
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
                onAddToPlaylist={(song) =>
                  setPlaylistModalState({
                    mode: "pick-playlist",
                    song,
                    targetPlaylist: null,
                  })
                }
                onResetFilters={handleResetSearchFilters}
              />
            </Suspense>
          )}

          {/* MUSIC LIBRARY VIEW */}
          {activeSection === "library" && (
            <Suspense fallback={<div className="empty-state">Loading Music Library...</div>}>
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
                onAddToPlaylist={(song) =>
                  setPlaylistModalState({
                    mode: "pick-playlist",
                    song,
                    targetPlaylist: null,
                  })
                }
                onSelectArtist={handleSelectArtist}
              />
            </Suspense>
          )}

          {/* AI MUSIC ASSISTANT VIEW */}
          {activeSection === "ai" && renderAIAssistantSection(false)}

          {/* MY PLAYLISTS VIEW */}
          {activeSection === "playlists" && (
            <Suspense fallback={<div className="empty-state">Loading Playlists...</div>}>
              <PlaylistsPage
                playlists={playlists}
                loadingPlaylists={loadingPlaylists}
                songsById={songsById}
                currentSongId={currentSong?.id}
                isFavorite={isFavorite}
                getArtistName={getArtistName}
                getMoodName={getMoodName}
                onCreatePlaylist={handleCreatePlaylist}
                onRenamePlaylist={handleRenamePlaylist}
                onDeletePlaylist={handleDeletePlaylist}
                onRemoveSongFromPlaylist={handleRemoveSongFromPlaylist}
                onOpenAddSongsModal={(playlist) =>
                  setPlaylistModalState({
                    mode: "add-songs",
                    song: null,
                    targetPlaylist: playlist,
                  })
                }
                onPlaySong={playSong}
                onToggleFavorite={toggleFavorite}
                onInspectSong={setInspectedSong}
                onGoToAI={() => setActiveSection("ai")}
              />
            </Suspense>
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
                      onPlay={(selected) =>
                        playSong(selected, favoriteSongs, "Favorites")
                      }
                      onToggleFavorite={toggleFavorite}
                      onOpenExternal={(selected) =>
                        openExternalSong(selected, favoriteSongs, "Favorites")
                      }
                      onInspect={setInspectedSong}
                      onAddToPlaylist={(selected) =>
                        setPlaylistModalState({
                          mode: "pick-playlist",
                          song: selected,
                          targetPlaylist: null,
                        })
                      }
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
                      onPlay={(selected) =>
                        playSong(selected, localSongs, "Local Songs")
                      }
                      onRemove={handleRemoveLocalSong}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* PROFILE & SETTINGS VIEW */}
          {activeSection === "settings" && (
            <Suspense fallback={<div className="empty-state">Loading Profile...</div>}>
              <ProfilePage
                key={`${user.id}-${profile ? "ready" : "empty"}`}
                user={user}
                profile={profile}
                moodOptions={moodOptions}
                songsCount={activeSongs.length}
                favoritesCount={favorites.length}
                playlistsCount={playlists.length}
                volume={volume}
                onSaveProfile={handleSaveProfile}
                onLogout={handleLogout}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="moodify-toast" role="status" aria-live="polite">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* PLAYLIST PICKER / ADD SONGS MODAL */}
      <Suspense fallback={null}>
        <PlaylistPickerModal
          mode={playlistModalState.mode}
          song={playlistModalState.song}
          targetPlaylist={
            playlistModalState.targetPlaylist
              ? playlists.find(
                  (pl) => pl.id === playlistModalState.targetPlaylist.id
                ) || playlistModalState.targetPlaylist
              : null
          }
          playlists={playlists}
          allSongs={activeSongs}
          getArtistName={getArtistName}
          onClose={() =>
            setPlaylistModalState({ mode: null, song: null, targetPlaylist: null })
          }
          onAddSongToPlaylist={handleAddSongToPlaylist}
          onCreateAndAddSong={handleCreateAndAddSong}
        />
      </Suspense>

      {/* SONG DETAILS MODAL */}
      <Suspense fallback={null}>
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
          onAddToPlaylist={(song) =>
            setPlaylistModalState({
              mode: "pick-playlist",
              song,
              targetPlaylist: null,
            })
          }
        />
      </Suspense>

      {/* FIXED BOTTOM MUSIC PLAYER & ACTIVE QUEUE */}
      <MusicPlayer
        currentSong={currentSong}
        isPlaying={isPlaying}
        audioLoading={audioLoading}
        playbackError={playbackError}
        onDismissError={() => setPlaybackError("")}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isShuffled={isShuffled}
        repeatMode={repeatMode}
        queue={effectiveQueue}
        queueLabel={queueLabel || "Up Next"}
        queueOpen={queueOpen}
        onToggleQueue={() => setQueueOpen((prev) => !prev)}
        onCloseQueue={() => setQueueOpen(false)}
        onTogglePlay={togglePlay}
        onPrevious={playPrevious}
        onNext={() => playNext(false)}
        onToggleShuffle={() => setIsShuffled((prev) => !prev)}
        onCycleRepeat={cycleRepeatMode}
        onSeek={handleSeek}
        onVolumeChange={handleVolume}
        onToggleMute={() => {
          const nextVol = volume === 0 ? 1 : 0;
          setVolume(nextVol);
          if (audioRef.current) audioRef.current.volume = nextVol;
        }}
        onPlayFromQueue={(song) => playSong(song)}
        onRemoveFromQueue={handleRemoveFromQueue}
        onClearQueue={handleClearQueue}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        onOpenExternal={openExternalSong}
        getArtistName={getArtistName}
        formatTime={formatTime}
      />
    </div>
  );
}

export default App;

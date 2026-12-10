import { useMemo, useState } from "react";
import {
  Clock,
  Disc3,
  Flame,
  Info,
  Sparkles,
  User,
} from "lucide-react";
import SongCard from "./SongCard";

function LibraryPage({
  songs,
  recentlyPlayed,
  recommendedSongs,
  selectedMood,
  artists,
  languages,
  languageCounts,
  currentSongId,
  isFavorite,
  getArtistName,
  getMoodName,
  onPlay,
  onToggleFavorite,
  onOpenExternal,
  onInspectSong,
  onAddToPlaylist,
  onSelectArtist,
}) {
  const [activeTab, setActiveTab] = useState("all");
  const [libraryLanguage, setLibraryLanguage] = useState("All");

  const tabs = [
    { id: "all", label: "All Songs", count: songs.length },
    { id: "recent-added", label: "Recently Added", count: songs.length },
    {
      id: "recommended",
      label: `Recommended (${selectedMood})`,
      count: recommendedSongs.length,
    },
    { id: "popular", label: "Popular Songs" },
    {
      id: "recently-played",
      label: "Recently Played",
      count: recentlyPlayed.length,
    },
  ];

  const recentlyAddedSongs = useMemo(() => {
    return [...songs].sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });
  }, [songs]);

  const displayedSongs = useMemo(() => {
    const applyLanguageFilter = (list) => {
      if (libraryLanguage === "All") return list;
      return list.filter(
        (song) =>
          (song.language || "").toLowerCase() === libraryLanguage.toLowerCase()
      );
    };

    if (activeTab === "all") return applyLanguageFilter(songs);
    if (activeTab === "recent-added")
      return applyLanguageFilter(recentlyAddedSongs);
    if (activeTab === "recommended")
      return applyLanguageFilter(recommendedSongs);
    if (activeTab === "recently-played")
      return applyLanguageFilter(recentlyPlayed);
    return [];
  }, [
    activeTab,
    libraryLanguage,
    recentlyAddedSongs,
    recentlyPlayed,
    recommendedSongs,
    songs,
  ]);

  return (
    <div className="library-page">
      <section className="dashboard-section">
        <div className="section-header">
          <div>
            <div className="section-label">
              <Disc3 size={12} /> MUSIC LIBRARY
            </div>
            <h2>Explore Your Supabase Catalogue</h2>
          </div>
          <span className="section-count">{songs.length} total songs</span>
        </div>

        {/* Library Category Tabs */}
        <div className="library-tabs" role="tablist" aria-label="Library sections">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`library-tab ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span className="library-tab-count">{tab.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Language Filter Chips for song lists */}
        {activeTab !== "popular" && (
          <div className="filter-chips library-lang-chips">
            {["All", ...languages].map((lang) => (
              <button
                key={lang}
                type="button"
                className={`filter-chip ${
                  libraryLanguage === lang ? "active" : ""
                }`}
                onClick={() => setLibraryLanguage(lang)}
              >
                <span>{lang}</span>
                {lang !== "All" && (
                  <span className="chip-count">
                    {languageCounts[lang.toLowerCase()] || 0}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Popular Songs Honest Limitation Notice (no play_count column in Supabase) */}
        {activeTab === "popular" ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Flame size={28} />
            </div>
            <h3>Popularity tracking is not enabled in Supabase yet</h3>
            <p>
              Your Supabase <code>songs</code> table currently stores track
              metadata without a <code>play_count</code> or{" "}
              <code>popularity</code> column, so Moodify does not invent fake
              popular rankings. Once a play-count column is approved and added,
              top-played songs will appear here automatically.
            </p>
          </div>
        ) : displayedSongs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              {activeTab === "recently-played" ? (
                <Clock size={28} />
              ) : activeTab === "recommended" ? (
                <Sparkles size={28} />
              ) : (
                <Info size={28} />
              )}
            </div>
            <h3>
              {activeTab === "recently-played"
                ? "No playback history yet"
                : "No songs found in this view"}
            </h3>
            <p>
              {activeTab === "recently-played"
                ? "Play any track to record your browser playback history here."
                : "Try switching language filters or selecting another library tab."}
            </p>
          </div>
        ) : (
          <div className="song-grid">
            {displayedSongs.map((song) => (
              <SongCard
                key={song.id}
                song={song}
                artistName={getArtistName(song)}
                moodName={getMoodName(song)}
                language={song.language}
                isFavorite={isFavorite(song.id)}
                isCurrent={currentSongId === song.id}
                onPlay={(selected) =>
                  onPlay(selected, displayedSongs, "Music Library")
                }
                onToggleFavorite={onToggleFavorite}
                onOpenExternal={(selected) =>
                  onOpenExternal(selected, displayedSongs, "Music Library")
                }
                onInspect={onInspectSong}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        )}
      </section>

      {/* Artist Discovery Section */}
      {artists.length > 0 && (
        <section className="dashboard-section">
          <div className="section-header">
            <div>
              <div className="section-label">
                <User size={12} /> ARTISTS IN LIBRARY
              </div>
              <h2>Browse Artists</h2>
            </div>
          </div>

          <div className="artist-row">
            {artists.map((artist) => (
              <button
                type="button"
                key={artist.id}
                className="artist-card"
                onClick={() => onSelectArtist(artist)}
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
        </section>
      )}
    </div>
  );
}

export default LibraryPage;

import { Search, Sparkles, User, X } from "lucide-react";
import SongCard from "./SongCard";

function SearchPage({
  searchQuery,
  onSearchChange,
  selectedLanguage,
  onSelectLanguage,
  selectedMoodFilter,
  onSelectMoodFilter,
  selectedArtist,
  onClearArtist,
  onSelectArtist,
  languages,
  languageCounts,
  moodOptions,
  artists,
  results,
  currentSongId,
  isFavorite,
  getArtistName,
  getMoodName,
  onPlay,
  onToggleFavorite,
  onOpenExternal,
  onInspectSong,
  onAddToPlaylist,
  onResetFilters,
}) {
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedLanguage !== "All" ||
    selectedMoodFilter !== "All" ||
    Boolean(selectedArtist);

  return (
    <div className="search-page">
      <section className="dashboard-section">
        <div className="section-header">
          <div>
            <div className="section-label">
              <Search size={12} /> SMART MUSIC SEARCH
            </div>
            <h2>Find Tracks, Artists, Albums &amp; Languages</h2>
          </div>
          <span className="section-count">
            {results.length} {results.length === 1 ? "result" : "results"}
          </span>
        </div>

        {/* Dedicated Inline Search Input */}
        <div className="smart-search-bar">
          <Search size={18} className="smart-search-icon" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by song title, artist, album, or language..."
            aria-label="Search by song title, artist, album, or language"
          />
          {hasActiveFilters && (
            <button
              type="button"
              className="clear-filters-btn"
              onClick={onResetFilters}
            >
              <X size={15} />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Language Filter Chips */}
        <div className="filter-group">
          <span className="filter-group-label">Language</span>
          <div className="filter-chips" role="group" aria-label="Filter by language">
            {["All", ...languages].map((lang) => {
              const count =
                lang === "All"
                  ? null
                  : languageCounts[lang.toLowerCase()] || 0;
              const isActive = selectedLanguage === lang;

              return (
                <button
                  key={lang}
                  type="button"
                  className={`filter-chip ${isActive ? "active" : ""}`}
                  onClick={() => onSelectLanguage(lang)}
                >
                  <span>{lang}</span>
                  {count !== null && <span className="chip-count">{count}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mood Filter Chips */}
        <div className="filter-group">
          <span className="filter-group-label">Mood</span>
          <div className="filter-chips" role="group" aria-label="Filter by mood">
            {["All", ...moodOptions].map((mood) => (
              <button
                key={mood}
                type="button"
                className={`filter-chip ${
                  selectedMoodFilter === mood ? "active" : ""
                }`}
                onClick={() => onSelectMoodFilter(mood)}
              >
                <Sparkles size={12} aria-hidden="true" />
                <span>{mood === "All" ? "All Moods" : mood}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Artist Filter Pill */}
        {selectedArtist && (
          <div className="selected-artist-banner">
            <div className="selected-artist-info">
              <div className="selected-artist-avatar">
                {selectedArtist.image_url ? (
                  <img src={selectedArtist.image_url} alt={selectedArtist.name} />
                ) : (
                  <span>{selectedArtist.name.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div>
                <span className="section-label">ARTIST FILTER</span>
                <h3>Songs by {selectedArtist.name}</h3>
              </div>
            </div>
            <button
              type="button"
              className="moodify-btn moodify-btn-secondary"
              onClick={onClearArtist}
            >
              <X size={15} />
              <span>Show all artists</span>
            </button>
          </div>
        )}

        {/* Results Grid */}
        {results.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Search size={28} />
            </div>
            <h3>No songs match your search</h3>
            <p>
              Try a different song title, artist name, album, or reset your
              active language and mood filters.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="moodify-btn moodify-btn-primary empty-cta"
                onClick={onResetFilters}
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="song-grid">
            {results.map((song) => (
              <SongCard
                key={song.id}
                song={song}
                artistName={getArtistName(song)}
                moodName={getMoodName(song)}
                language={song.language}
                isFavorite={isFavorite(song.id)}
                isCurrent={currentSongId === song.id}
                onPlay={(selected) =>
                  onPlay(selected, results, "Search Results")
                }
                onToggleFavorite={onToggleFavorite}
                onOpenExternal={(selected) =>
                  onOpenExternal(selected, results, "Search Results")
                }
                onInspect={onInspectSong}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        )}
      </section>

      {/* Artist Discovery Row */}
      {artists.length > 0 && (
        <section className="dashboard-section">
          <div className="section-header">
            <div>
              <div className="section-label">
                <User size={12} /> ARTIST DISCOVERY
              </div>
              <h2>Browse by Artist</h2>
            </div>
          </div>

          <div className="artist-row">
            {artists.map((artist) => (
              <button
                type="button"
                key={artist.id}
                className={`artist-card ${
                  selectedArtist?.id === artist.id ? "is-selected" : ""
                }`}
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

export default SearchPage;

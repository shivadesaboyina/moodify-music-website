import { ExternalLink, Heart, Info, Music, Play } from "lucide-react";

function SongCard({
  song,
  artistName,
  moodName,
  language,
  isFavorite,
  isCurrent,
  onPlay,
  onToggleFavorite,
  onOpenExternal,
  onInspect,
  reason,
}) {
  return (
    <article className={`song-card ${isCurrent ? "is-current" : ""}`}>
      <div
        className="album-art"
        style={
          song.cover_url
            ? { backgroundImage: `url("${song.cover_url}")` }
            : undefined
        }
      >
        {!song.cover_url && (
          <div className="album-art-placeholder" aria-hidden="true">
            <Music size={34} strokeWidth={1.8} />
          </div>
        )}

        <div className="album-art-overlay">
          <button
            type="button"
            className="card-play"
            title={`Play ${song.title}`}
            aria-label={`Play ${song.title}`}
            onClick={() => onPlay(song)}
          >
            <Play size={18} fill="currentColor" />
          </button>
        </div>

        <div className="song-card-badges">
          {moodName && <span className="song-mood-chip">{moodName}</span>}
          {language && <span className="song-lang-chip">{language}</span>}
        </div>
      </div>

      <div className="song-info">
        <div className="song-meta">
          {onInspect ? (
            <button
              type="button"
              className="song-title-link"
              onClick={() => onInspect(song)}
              title={`View details for ${song.title}`}
            >
              {song.title}
            </button>
          ) : (
            <h3 title={song.title}>{song.title}</h3>
          )}
          <p title={artistName}>{artistName}</p>
        </div>

        <div className="song-card-actions">
          {onInspect && (
            <button
              type="button"
              className="song-info-btn"
              onClick={() => onInspect(song)}
              title="Song details"
              aria-label={`View details for ${song.title}`}
            >
              <Info size={16} />
            </button>
          )}

          {onToggleFavorite && (
            <button
              type="button"
              className={`favorite-button ${isFavorite ? "favorite-active" : ""}`}
              onClick={() => onToggleFavorite(song.id)}
              title={isFavorite ? "Remove from favorites" : "Add to favorites"}
              aria-label={
                isFavorite ? "Remove from favorites" : "Add to favorites"
              }
            >
              <Heart
                size={18}
                fill={isFavorite ? "currentColor" : "none"}
                strokeWidth={2}
              />
            </button>
          )}
        </div>
      </div>

      {reason && <p className="ai-song-reason">{reason}</p>}

      {song.external_url && onOpenExternal && (
        <button
          type="button"
          className="listen-link"
          onClick={() => onOpenExternal(song)}
        >
          <span>Spotify / JioSaavn</span>
          <ExternalLink size={13} />
        </button>
      )}
    </article>
  );
}

export default SongCard;

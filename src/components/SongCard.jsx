import { useState } from "react";
import { ExternalLink, Heart, Info, ListPlus, Music, Play, Trash2 } from "lucide-react";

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
  onAddToPlaylist,
  onRemove,
  reason,
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showCover = Boolean(song.cover_url && failedSrc !== song.cover_url);

  return (
    <article className={`song-card ${isCurrent ? "is-current" : ""}`}>
      <div className="album-art">
        {showCover ? (
          <img
            src={song.cover_url}
            alt={`${song.title} artwork`}
            className="album-art-img"
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(song.cover_url)}
          />
        ) : (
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
          {onAddToPlaylist && !song.isLocal && (
            <button
              type="button"
              className="song-info-btn"
              onClick={() => onAddToPlaylist(song)}
              title={`Add ${song.title} to playlist`}
              aria-label={`Add ${song.title} to playlist`}
            >
              <ListPlus size={16} />
            </button>
          )}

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

          {onRemove && (
            <button
              type="button"
              className="song-info-btn song-remove-btn"
              onClick={() => onRemove(song)}
              title={`Remove ${song.title}`}
              aria-label={`Remove ${song.title}`}
            >
              <Trash2 size={15} />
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

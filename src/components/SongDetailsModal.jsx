import { useEffect } from "react";
import {
  Calendar,
  Clock,
  Disc3,
  ExternalLink,
  Globe,
  Heart,
  ListPlus,
  Music,
  Play,
  Sparkles,
  User,
  X,
} from "lucide-react";

function SongDetailsModal({
  song,
  artistName,
  moodName,
  isFavorite,
  formatTime,
  onClose,
  onPlay,
  onToggleFavorite,
  onOpenExternal,
  onAddToPlaylist,
}) {
  useEffect(() => {
    if (!song) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [song, onClose]);

  if (!song) return null;

  const metadataRows = [
    artistName && artistName !== "Unknown Artist"
      ? { label: "Artist", value: artistName, icon: User }
      : null,
    song.album_name
      ? { label: "Album", value: song.album_name, icon: Disc3 }
      : null,
    song.release_year
      ? { label: "Release Year", value: String(song.release_year), icon: Calendar }
      : null,
    song.language
      ? { label: "Language", value: song.language, icon: Globe }
      : null,
    moodName ? { label: "Mood", value: moodName, icon: Sparkles } : null,
    song.duration_seconds
      ? {
          label: "Duration",
          value: formatTime(song.duration_seconds),
          icon: Clock,
        }
      : null,
  ].filter(Boolean);

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="song-details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="song-details-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close song details"
        >
          <X size={18} />
        </button>

        <div className="song-details-hero">
          <div
            className="song-details-art"
            style={
              song.cover_url
                ? { backgroundImage: `url("${song.cover_url}")` }
                : undefined
            }
          >
            {!song.cover_url && (
              <div className="album-art-placeholder" aria-hidden="true">
                <Music size={44} />
              </div>
            )}
          </div>

          <div className="song-details-heading">
            <span className="moodify-badge">Track Details</span>
            <h2 id="song-details-title">{song.title}</h2>
            <p className="song-details-artist">{artistName}</p>

            <div className="song-details-actions">
              <button
                type="button"
                className="moodify-btn moodify-btn-primary"
                onClick={() => onPlay(song)}
              >
                <Play size={16} fill="currentColor" />
                <span>{song.external_url ? "Play / Open Track" : "Play Track"}</span>
              </button>

              {!song.isLocal && (
                <button
                  type="button"
                  className={`moodify-btn moodify-btn-secondary ${
                    isFavorite ? "btn-favorited" : ""
                  }`}
                  onClick={() => onToggleFavorite(song.id)}
                >
                  <Heart
                    size={16}
                    fill={isFavorite ? "currentColor" : "none"}
                  />
                  <span>{isFavorite ? "Favorited" : "Favorite"}</span>
                </button>
              )}

              {!song.isLocal && onAddToPlaylist && (
                <button
                  type="button"
                  className="moodify-btn moodify-btn-secondary"
                  onClick={() => onAddToPlaylist(song)}
                >
                  <ListPlus size={16} />
                  <span>Add to Playlist</span>
                </button>
              )}

              {song.external_url && onOpenExternal && (
                <button
                  type="button"
                  className="moodify-btn moodify-btn-ghost"
                  onClick={() => onOpenExternal(song)}
                >
                  <ExternalLink size={16} />
                  <span>Open Link</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {metadataRows.length > 0 && (
          <div className="song-details-meta-grid">
            {metadataRows.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="song-details-meta-item">
                  <div className="meta-item-label">
                    <Icon size={14} aria-hidden="true" />
                    <span>{row.label}</span>
                  </div>
                  <strong>{row.value}</strong>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default SongDetailsModal;

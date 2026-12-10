import {
  AlertCircle,
  ExternalLink,
  Heart,
  ListMusic,
  Loader2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

function MusicPlayer({
  currentSong,
  isPlaying,
  audioLoading,
  playbackError,
  onDismissError,
  currentTime,
  duration,
  volume,
  isShuffled,
  repeatMode,
  queue,
  queueLabel,
  queueOpen,
  onToggleQueue,
  onCloseQueue,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onPlayFromQueue,
  onRemoveFromQueue,
  onClearQueue,
  isFavorite,
  onToggleFavorite,
  onOpenExternal,
  getArtistName,
  formatTime,
}) {
  const canSeek = Boolean(
    currentSong && !currentSong.external_url && duration > 0
  );

  const artistLabel = currentSong
    ? getArtistName(currentSong) === "Unknown Artist"
      ? currentSong.artistName || "Unknown Artist"
      : getArtistName(currentSong)
    : "Moodify Studio";

  const repeatLabel =
    repeatMode === "one"
      ? "Repeat One (click to turn off)"
      : repeatMode === "all"
      ? "Repeat All (click for Repeat One)"
      : "Repeat Off (click for Repeat All)";

  return (
    <div className="player-shell">
      {/* Inline Playback Error Banner */}
      {playbackError && (
        <div className="player-error-banner" role="alert">
          <AlertCircle size={16} className="player-error-icon" />
          <span>{playbackError}</span>
          <button
            type="button"
            className="player-error-dismiss"
            onClick={onDismissError}
            aria-label="Dismiss playback error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Active Song Queue Panel */}
      {queueOpen && (
        <aside
          className="queue-panel"
          role="region"
          aria-label="Active song queue"
        >
          <div className="queue-panel-header">
            <div>
              <span className="section-label">ACTIVE QUEUE</span>
              <h3>{queueLabel || "Up Next"}</h3>
            </div>

            <div className="queue-header-actions">
              {queue.length > 0 && (
                <button
                  type="button"
                  className="queue-clear-btn"
                  onClick={onClearQueue}
                  title="Clear queue"
                >
                  <Trash2 size={14} />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                className="queue-close-btn"
                onClick={onCloseQueue}
                aria-label="Close queue panel"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="queue-panel-list">
            {queue.length === 0 ? (
              <div className="queue-empty">
                <Music size={22} />
                <p>No tracks in the active queue yet. Play any song to load its queue.</p>
              </div>
            ) : (
              queue.map((item, index) => {
                const isActive = currentSong?.id === item.id;
                const itemArtist =
                  getArtistName(item) === "Unknown Artist"
                    ? item.artistName || "Unknown Artist"
                    : getArtistName(item);

                return (
                  <div
                    key={`${item.id}-${index}`}
                    className={`queue-item ${isActive ? "is-active" : ""}`}
                  >
                    <button
                      type="button"
                      className="queue-item-main"
                      onClick={() => onPlayFromQueue(item)}
                    >
                      <span className="queue-index">
                        {isActive && isPlaying ? "♪" : index + 1}
                      </span>

                      <div className="queue-thumb">
                        {item.cover_url ? (
                          <img
                            src={item.cover_url}
                            alt=""
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <Music size={14} />
                        )}
                      </div>

                      <div className="queue-item-meta">
                        <strong title={item.title}>{item.title}</strong>
                        <span title={itemArtist}>
                          {itemArtist}
                          {item.external_url && !item.isLocal
                            ? " · External"
                            : item.isLocal
                            ? " · Local"
                            : ""}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="queue-remove-btn"
                      onClick={() => onRemoveFromQueue(item.id)}
                      aria-label={`Remove ${item.title} from queue`}
                      title="Remove from queue"
                    >
                      <X size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Fixed Bottom Player Bar */}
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
            <div className="now-playing-title-row">
              <strong>{currentSong?.title || "Choose a track to play"}</strong>
              {currentSong?.external_url && !currentSong?.isLocal && (
                <button
                  type="button"
                  className="player-external-pill"
                  onClick={() => onOpenExternal(currentSong)}
                  title="Open external Spotify / JioSaavn link"
                >
                  <span>External</span>
                  <ExternalLink size={11} />
                </button>
              )}
            </div>
            <span>{artistLabel}</span>
          </div>

          {currentSong && !currentSong.isLocal && (
            <button
              type="button"
              className={`player-heart ${
                isFavorite(currentSong.id) ? "favorite-active" : ""
              }`}
              onClick={() => onToggleFavorite(currentSong.id)}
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
              className={`player-mode-btn ${isShuffled ? "is-active" : ""}`}
              onClick={onToggleShuffle}
              title={isShuffled ? "Shuffle On" : "Shuffle Off"}
              aria-label={isShuffled ? "Disable shuffle" : "Enable shuffle"}
              aria-pressed={isShuffled}
            >
              <Shuffle size={16} />
            </button>

            <button
              type="button"
              onClick={onPrevious}
              title="Previous song"
              aria-label="Previous song"
            >
              <SkipBack size={18} />
            </button>

            <button
              type="button"
              className="main-play"
              onClick={onTogglePlay}
              title={
                audioLoading
                  ? "Loading audio..."
                  : isPlaying
                  ? "Pause"
                  : "Play"
              }
              aria-label={
                audioLoading
                  ? "Loading audio"
                  : isPlaying
                  ? "Pause"
                  : "Play"
              }
              disabled={audioLoading}
            >
              {audioLoading ? (
                <Loader2 size={18} className="player-spin" />
              ) : isPlaying ? (
                <Pause size={18} fill="currentColor" />
              ) : (
                <Play size={18} fill="currentColor" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              title="Next song"
              aria-label="Next song"
            >
              <SkipForward size={18} />
            </button>

            <button
              type="button"
              className={`player-mode-btn ${
                repeatMode !== "off" ? "is-active" : ""
              }`}
              onClick={onCycleRepeat}
              title={repeatLabel}
              aria-label={repeatLabel}
            >
              {repeatMode === "one" ? (
                <Repeat1 size={16} />
              ) : (
                <Repeat size={16} />
              )}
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
              onChange={onSeek}
              disabled={!canSeek}
              aria-label="Playback progress"
            />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="player-right">
          <button
            type="button"
            className={`queue-toggle-btn ${queueOpen ? "is-active" : ""}`}
            onClick={onToggleQueue}
            title="Toggle active queue"
            aria-label="Toggle active queue"
            aria-expanded={queueOpen}
          >
            <ListMusic size={17} />
            <span className="queue-count-badge">{queue.length}</span>
          </button>

          <div className="volume">
            <button
              type="button"
              className="volume-toggle"
              onClick={onToggleMute}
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
              onChange={onVolumeChange}
              aria-label="Volume"
            />
          </div>
        </div>
      </footer>
    </div>
  );
}

export default MusicPlayer;

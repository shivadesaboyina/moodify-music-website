import { useState } from "react";
import {
  Calendar,
  Check,
  Edit3,
  Heart,
  ListMusic,
  Music,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

function PlaylistsPage({
  playlists,
  loadingPlaylists,
  songsById,
  currentSongId,
  isFavorite,
  getArtistName,
  getMoodName,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onRemoveSongFromPlaylist,
  onOpenAddSongsModal,
  onPlaySong,
  onToggleFavorite,
  onInspectSong,
  onGoToAI,
}) {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const activePlaylist =
    playlists.find((pl) => pl.id === selectedPlaylistId) ||
    playlists[0] ||
    null;

  const activeSongs = activePlaylist
    ? (activePlaylist.playlist_songs || [])
        .slice()
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((entry) => ({
          entryId: entry.id,
          song: songsById.get(entry.song_id),
        }))
        .filter((item) => Boolean(item.song))
    : [];

  const activeSongObjects = activeSongs.map((item) => item.song);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newName.trim() || submitting) return;
    setSubmitting(true);
    const created = await onCreatePlaylist({
      name: newName.trim(),
      description: newDescription.trim(),
    });
    setSubmitting(false);
    if (created) {
      setNewName("");
      setNewDescription("");
      setShowCreateForm(false);
      setSelectedPlaylistId(created.id);
    }
  };

  const startEditing = (playlist) => {
    setEditingId(playlist.id);
    setEditName(playlist.name || "");
    setEditDescription(playlist.description || "");
  };

  const handleRenameSubmit = async (e, playlistId) => {
    e.preventDefault();
    if (!editName.trim() || submitting) return;
    setSubmitting(true);
    const ok = await onRenamePlaylist(playlistId, {
      name: editName.trim(),
      description: editDescription.trim(),
    });
    setSubmitting(false);
    if (ok) setEditingId(null);
  };

  return (
    <section className="dashboard-section playlists-page">
      <div className="section-header">
        <div>
          <div className="section-label">
            <ListMusic size={12} /> PERSONAL LIBRARY
          </div>
          <h2>My Playlists</h2>
        </div>

        <div className="playlists-header-actions">
          <button
            type="button"
            className="moodify-btn moodify-btn-secondary"
            onClick={onGoToAI}
          >
            <Sparkles size={15} />
            <span>AI Playlist</span>
          </button>

          <button
            type="button"
            className="moodify-btn moodify-btn-primary"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? <X size={16} /> : <Plus size={16} />}
            <span>{showCreateForm ? "Cancel" : "New Playlist"}</span>
          </button>
        </div>
      </div>

      {/* Create Playlist Form */}
      {showCreateForm && (
        <form className="moodify-card playlist-create-form" onSubmit={handleCreateSubmit}>
          <h3>Create Private Playlist</h3>
          <div className="playlist-form-grid">
            <input
              type="text"
              placeholder="Playlist name (e.g. Late Night Telugu)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={80}
              required
              aria-label="Playlist name"
            />
            <input
              type="text"
              placeholder="Optional description"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              maxLength={200}
              aria-label="Playlist description"
            />
            <button
              type="submit"
              className="moodify-btn moodify-btn-primary"
              disabled={submitting || !newName.trim()}
            >
              {submitting ? "Creating..." : "Create Playlist"}
            </button>
          </div>
        </form>
      )}

      {loadingPlaylists ? (
        <div className="empty-state">Loading your playlists from Supabase...</div>
      ) : playlists.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <ListMusic size={28} />
          </div>
          <h3>No playlists saved yet</h3>
          <p>
            Create a personal playlist above, add songs from any track card, or
            save an AI-generated mix from Moodify AI. All playlists are private
            to your account.
          </p>
          <div className="welcome-actions">
            <button
              type="button"
              className="moodify-btn moodify-btn-primary"
              onClick={() => setShowCreateForm(true)}
            >
              <Plus size={16} />
              <span>Create First Playlist</span>
            </button>
            <button
              type="button"
              className="moodify-btn moodify-btn-secondary"
              onClick={onGoToAI}
            >
              <Sparkles size={16} />
              <span>Ask Moodify AI</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="playlists-layout">
          {/* Left Playlist List */}
          <div className="playlists-list" role="list" aria-label="Your playlists">
            {playlists.map((pl) => {
              const count = (pl.playlist_songs || []).length;
              const isSelected = activePlaylist?.id === pl.id;

              return (
                <button
                  key={pl.id}
                  type="button"
                  role="listitem"
                  className={`playlist-list-item ${isSelected ? "is-selected" : ""}`}
                  onClick={() => setSelectedPlaylistId(pl.id)}
                >
                  <div className="playlist-list-thumb">
                    {pl.cover_url ? (
                      <img
                        src={pl.cover_url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <ListMusic size={18} />
                    )}
                  </div>
                  <div className="playlist-list-meta">
                    <strong title={pl.name}>{pl.name}</strong>
                    <span>
                      {count} {count === 1 ? "song" : "songs"} · Private
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Selected Playlist Detail */}
          {activePlaylist && (
            <div className="moodify-card playlist-detail-card">
              {editingId === activePlaylist.id ? (
                <form
                  className="playlist-edit-form"
                  onSubmit={(e) => handleRenameSubmit(e, activePlaylist.id)}
                >
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Playlist name"
                    maxLength={80}
                    required
                    aria-label="Edit playlist name"
                  />
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Description"
                    maxLength={200}
                    aria-label="Edit playlist description"
                  />
                  <div className="playlist-edit-actions">
                    <button
                      type="submit"
                      className="moodify-btn moodify-btn-primary"
                      disabled={submitting || !editName.trim()}
                    >
                      <Check size={15} />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      className="moodify-btn moodify-btn-ghost"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="playlist-detail-header">
                  <div className="playlist-detail-cover">
                    {activePlaylist.cover_url || activeSongObjects[0]?.cover_url ? (
                      <img
                        src={
                          activePlaylist.cover_url ||
                          activeSongObjects[0]?.cover_url
                        }
                        alt={activePlaylist.name}
                      />
                    ) : (
                      <ListMusic size={36} />
                    )}
                  </div>

                  <div className="playlist-detail-info">
                    <span className="moodify-badge">Private Playlist</span>
                    <h3>{activePlaylist.name}</h3>
                    {activePlaylist.description && (
                      <p className="playlist-detail-desc">
                        {activePlaylist.description}
                      </p>
                    )}
                    <div className="playlist-detail-stats">
                      <span>
                        {activeSongs.length}{" "}
                        {activeSongs.length === 1 ? "track" : "tracks"}
                      </span>
                      {activePlaylist.created_at && (
                        <span>
                          <Calendar size={12} />{" "}
                          {new Date(
                            activePlaylist.created_at
                          ).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    <div className="playlist-detail-actions">
                      <button
                        type="button"
                        className="moodify-btn moodify-btn-primary"
                        onClick={() => {
                          if (activeSongObjects.length > 0) {
                            onPlaySong(
                              activeSongObjects[0],
                              activeSongObjects,
                              activePlaylist.name
                            );
                          }
                        }}
                        disabled={activeSongObjects.length === 0}
                      >
                        <Play size={15} fill="currentColor" />
                        <span>Play All</span>
                      </button>

                      <button
                        type="button"
                        className="moodify-btn moodify-btn-secondary"
                        onClick={() => onOpenAddSongsModal(activePlaylist)}
                      >
                        <Plus size={15} />
                        <span>Add Songs</span>
                      </button>

                      <button
                        type="button"
                        className="moodify-btn moodify-btn-ghost"
                        onClick={() => startEditing(activePlaylist)}
                        title="Rename playlist"
                        aria-label="Rename playlist"
                      >
                        <Edit3 size={15} />
                        <span>Rename</span>
                      </button>

                      {confirmDeleteId === activePlaylist.id ? (
                        <div className="playlist-delete-confirm">
                          <button
                            type="button"
                            className="moodify-btn playlist-danger-btn"
                            onClick={async () => {
                              await onDeletePlaylist(activePlaylist.id);
                              setConfirmDeleteId(null);
                              setSelectedPlaylistId(null);
                            }}
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            className="moodify-btn moodify-btn-ghost"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="moodify-btn moodify-btn-ghost playlist-delete-btn"
                          onClick={() => setConfirmDeleteId(activePlaylist.id)}
                          title="Delete playlist"
                          aria-label="Delete playlist"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Songs in Playlist */}
              {activeSongs.length === 0 ? (
                <div className="empty-state empty-state-compact">
                  <div className="empty-icon">
                    <Music size={24} />
                  </div>
                  <h3>This playlist is empty</h3>
                  <p>
                    Click <strong>Add Songs</strong> above or use the{" "}
                    <strong>Add to Playlist</strong> icon on any song card.
                  </p>
                </div>
              ) : (
                <div className="playlist-tracks-table">
                  {activeSongs.map(({ entryId, song }, index) => {
                    const isCurrent = currentSongId === song.id;
                    const fav = isFavorite(song.id);

                    return (
                      <div
                        key={entryId}
                        className={`playlist-track-row ${
                          isCurrent ? "is-current" : ""
                        }`}
                      >
                        <button
                          type="button"
                          className="playlist-track-play"
                          onClick={() =>
                            onPlaySong(
                              song,
                              activeSongObjects,
                              activePlaylist.name
                            )
                          }
                          aria-label={`Play ${song.title}`}
                        >
                          <span className="playlist-track-num">{index + 1}</span>
                          <div className="playlist-track-art">
                            {song.cover_url ? (
                              <img
                                src={song.cover_url}
                                alt=""
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <Music size={15} />
                            )}
                          </div>
                          <div className="playlist-track-meta">
                            <strong>{song.title}</strong>
                            <span>
                              {getArtistName(song)}
                              {getMoodName(song)
                                ? ` · ${getMoodName(song)}`
                                : ""}
                            </span>
                          </div>
                        </button>

                        <div className="playlist-track-actions">
                          <button
                            type="button"
                            className={`favorite-button ${
                              fav ? "favorite-active" : ""
                            }`}
                            onClick={() => onToggleFavorite(song.id)}
                            aria-label={
                              fav ? "Remove from favorites" : "Add to favorites"
                            }
                          >
                            <Heart
                              size={16}
                              fill={fav ? "currentColor" : "none"}
                            />
                          </button>

                          <button
                            type="button"
                            className="song-info-btn"
                            onClick={() => onInspectSong(song)}
                            aria-label={`Inspect ${song.title}`}
                          >
                            ···
                          </button>

                          <button
                            type="button"
                            className="song-info-btn song-remove-btn"
                            onClick={() =>
                              onRemoveSongFromPlaylist(activePlaylist.id, entryId)
                            }
                            aria-label={`Remove ${song.title} from playlist`}
                            title="Remove from playlist"
                          >
                            <X size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default PlaylistsPage;

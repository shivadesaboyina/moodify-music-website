import { useEffect, useState } from "react";
import { Check, ListMusic, Plus, Search, X } from "lucide-react";

function PlaylistPickerModal({
  mode, // "pick-playlist" (add song to a playlist) | "add-songs" (add songs into targetPlaylist)
  song,
  targetPlaylist,
  playlists,
  allSongs,
  getArtistName,
  onClose,
  onAddSongToPlaylist,
  onCreateAndAddSong,
}) {
  const [quickName, setQuickName] = useState("");
  const [songFilter, setSongFilter] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!mode) return;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mode, onClose]);

  if (!mode) return null;

  const isPickPlaylist = mode === "pick-playlist" && song;
  const isAddSongs = mode === "add-songs" && targetPlaylist;
  if (!isPickPlaylist && !isAddSongs) return null;

  const existingSongIds = isAddSongs
    ? new Set((targetPlaylist.playlist_songs || []).map((s) => s.song_id))
    : null;

  const filteredLibrarySongs = isAddSongs
    ? allSongs.filter((item) => {
        const q = songFilter.trim().toLowerCase();
        if (!q) return true;
        return (
          (item.title || "").toLowerCase().includes(q) ||
          getArtistName(item).toLowerCase().includes(q)
        );
      })
    : [];

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="song-details-modal playlist-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-label={
          isPickPlaylist
            ? `Add ${song.title} to playlist`
            : `Add songs to ${targetPlaylist.name}`
        }
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close modal"
        >
          <X size={18} />
        </button>

        {isPickPlaylist && (
          <>
            <span className="moodify-badge">Add to Playlist</span>
            <h2 className="picker-title">{song.title}</h2>
            <p className="picker-subtitle">
              Choose a personal playlist or create a new one.
            </p>

            <form
              className="picker-quick-create"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!quickName.trim() || busyId) return;
                setBusyId("create");
                await onCreateAndAddSong(quickName.trim(), song);
                setBusyId(null);
                setQuickName("");
                onClose();
              }}
            >
              <input
                type="text"
                placeholder="New playlist name..."
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                maxLength={80}
                aria-label="New playlist name"
              />
              <button
                type="submit"
                className="moodify-btn moodify-btn-primary"
                disabled={!quickName.trim() || busyId === "create"}
              >
                <Plus size={15} />
                <span>Create &amp; Add</span>
              </button>
            </form>

            <div className="picker-list">
              {playlists.length === 0 ? (
                <p className="picker-empty">
                  You don&apos;t have any playlists yet. Create one above!
                </p>
              ) : (
                playlists.map((pl) => {
                  const alreadyIn = (pl.playlist_songs || []).some(
                    (entry) => entry.song_id === song.id
                  );

                  return (
                    <button
                      key={pl.id}
                      type="button"
                      className="picker-row"
                      disabled={alreadyIn || busyId === pl.id}
                      onClick={async () => {
                        setBusyId(pl.id);
                        await onAddSongToPlaylist(pl.id, song);
                        setBusyId(null);
                      }}
                    >
                      <div className="picker-row-left">
                        <ListMusic size={17} />
                        <div>
                          <strong>{pl.name}</strong>
                          <span>
                            {(pl.playlist_songs || []).length} songs
                          </span>
                        </div>
                      </div>
                      <span className="picker-row-status">
                        {alreadyIn ? (
                          <>
                            <Check size={15} /> Added
                          </>
                        ) : busyId === pl.id ? (
                          "Adding..."
                        ) : (
                          "+ Add"
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {isAddSongs && (
          <>
            <span className="moodify-badge">Add Tracks</span>
            <h2 className="picker-title">{targetPlaylist.name}</h2>
            <p className="picker-subtitle">
              Pick songs from your Supabase library to add to this playlist.
            </p>

            <div className="smart-search-bar picker-search-bar">
              <Search size={16} className="smart-search-icon" />
              <input
                type="search"
                value={songFilter}
                onChange={(e) => setSongFilter(e.target.value)}
                placeholder="Filter songs by title or artist..."
                aria-label="Filter songs to add"
              />
            </div>

            <div className="picker-list">
              {filteredLibrarySongs.map((item) => {
                const alreadyIn = existingSongIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="picker-row"
                    disabled={alreadyIn || busyId === item.id}
                    onClick={async () => {
                      setBusyId(item.id);
                      await onAddSongToPlaylist(targetPlaylist.id, item);
                      setBusyId(null);
                    }}
                  >
                    <div className="picker-row-left">
                      <div className="queue-thumb">
                        {item.cover_url ? (
                          <img src={item.cover_url} alt="" />
                        ) : (
                          <ListMusic size={14} />
                        )}
                      </div>
                      <div>
                        <strong>{item.title}</strong>
                        <span>{getArtistName(item)}</span>
                      </div>
                    </div>
                    <span className="picker-row-status">
                      {alreadyIn ? (
                        <>
                          <Check size={15} /> Added
                        </>
                      ) : busyId === item.id ? (
                        "Adding..."
                      ) : (
                        "+ Add"
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default PlaylistPickerModal;

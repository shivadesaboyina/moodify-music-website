import {
  Disc3,
  FileAudio,
  Heart,
  Home,
  ListMusic,
  LogOut,
  Music2,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
} from "lucide-react";

function Sidebar({
  activeSection,
  onSelectSection,
  songsCount,
  playlistsCount,
  favoritesCount,
  localSongsCount,
  onLocalSongUpload,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const navItems = [
    { id: "home", label: "Home", icon: Home },
    { id: "search", label: "Search", icon: Search },
    { id: "library", label: "Music Library", icon: Disc3, count: songsCount },
    { id: "ai", label: "AI Music Assistant", icon: Sparkles, badge: "AI" },
    { id: "playlists", label: "My Playlists", icon: ListMusic, count: playlistsCount },
    { id: "favorites", label: "Favorites", icon: Heart, count: favoritesCount },
    { id: "local", label: "Local Songs", icon: FileAudio, count: localSongsCount },
    { id: "settings", label: "Profile & Settings", icon: Settings },
  ];

  const handleNavClick = (id) => {
    onSelectSection(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${mobileOpen ? "is-open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <button
              type="button"
              className="logo-button"
              onClick={() => handleNavClick("home")}
            >
              <div className="logo-icon" aria-hidden="true">
                <Music2 size={20} strokeWidth={2.4} />
              </div>
              <div className="logo-text">
                <span className="logo-name">Moodify</span>
                <span className="logo-tag">Music AI</span>
              </div>
            </button>

            <button
              type="button"
              className="sidebar-close-btn"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          </div>

          <div className="menu-title">DISCOVER &amp; LIBRARY</div>

          <nav className="sidebar-nav">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? "active" : ""}`}
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon size={18} className="nav-icon" aria-hidden="true" />
                  <span className="nav-label">{item.label}</span>

                  {item.badge && <span className="nav-pill">{item.badge}</span>}
                  {typeof item.count === "number" && (
                    <span className="nav-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-upload-card">
            <div className="sidebar-upload-info">
              <strong>Upload Audio</strong>
              <span>Play local MP3 &amp; WAV files</span>
            </div>

            <label
              className="upload-button"
              title="Upload local songs"
              aria-label="Upload local songs"
            >
              <Plus size={18} />
              <input
                type="file"
                accept="audio/*"
                multiple
                hidden
                onChange={onLocalSongUpload}
              />
            </label>
          </div>
        </div>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="nav-item nav-item-logout"
            onClick={onLogout}
          >
            <LogOut size={18} className="nav-icon" aria-hidden="true" />
            <span className="nav-label">Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;

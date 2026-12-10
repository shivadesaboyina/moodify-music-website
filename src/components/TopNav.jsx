import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
  X,
} from "lucide-react";

function TopNav({
  user,
  profile,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onOpenMobileMenu,
  onNavigate,
  onLogout,
  songCount,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const menuRef = useRef(null);
  const notifRef = useRef(null);

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Listener";
  const initial = (displayName.charAt(0) || "M").toUpperCase();
  const avatarUrl =
    profile?.avatar_url && profile.avatar_url.startsWith("https://")
      ? profile.avatar_url
      : null;

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleFormSubmit = (event) => {
    event.preventDefault();
    if (onSearchSubmit) onSearchSubmit();
  };

  return (
    <header className="top-nav">
      <div className="top-nav-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        <form className="top-search-form" onSubmit={handleFormSubmit} role="search">
          <Search size={17} className="top-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="top-search-input"
            placeholder="Search songs, artists, or moods..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search songs or artists"
          />
          {searchQuery && (
            <button
              type="button"
              className="top-search-clear"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </form>
      </div>

      <div className="top-nav-right">
        <button
          type="button"
          className="top-ai-shortcut"
          onClick={() => onNavigate("ai")}
        >
          <Sparkles size={15} />
          <span>Moodify AI</span>
        </button>

        {/* Notifications Popover */}
        <div className="top-popover-wrap" ref={notifRef}>
          <button
            type="button"
            className="top-icon-btn"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell size={18} />
            <span className="notif-dot" aria-hidden="true" />
          </button>

          {notifOpen && (
            <div className="top-dropdown notif-dropdown" role="region" aria-label="Notifications">
              <div className="dropdown-header">
                <strong>Activity</strong>
                <span>Live</span>
              </div>
              <div className="notif-item">
                <Sparkles size={15} className="notif-item-icon" />
                <div>
                  <p>Moodify AI Assistant is ready</p>
                  <span>Ask for Telugu, Hindi, or English mood playlists.</span>
                </div>
              </div>
              <div className="notif-item">
                <Heart size={15} className="notif-item-icon" />
                <div>
                  <p>{songCount} active tracks loaded</p>
                  <span>Synced from your Supabase music catalogue.</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Account Menu */}
        <div className="top-popover-wrap" ref={menuRef}>
          <button
            type="button"
            className="account-trigger"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={menuOpen}
            aria-label="Account menu"
          >
            <div className="avatar">
              {avatarUrl ? <img src={avatarUrl} alt="" /> : initial}
            </div>
            <div className="profile-info">
              <strong>{displayName}</strong>
              <span>Moodify Member</span>
            </div>
            <ChevronDown size={16} className="account-chevron" />
          </button>

          {menuOpen && (
            <div className="top-dropdown account-dropdown" role="menu">
              <div className="account-dropdown-user">
                <strong>{displayName}</strong>
                <span>{user?.email}</span>
              </div>

              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                onClick={() => {
                  onNavigate("favorites");
                  setMenuOpen(false);
                }}
              >
                <Heart size={15} />
                <span>Favorites</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                onClick={() => {
                  onNavigate("settings");
                  setMenuOpen(false);
                }}
              >
                <Settings size={15} />
                <span>Profile &amp; Settings</span>
              </button>

              <div className="dropdown-divider" />

              <button
                type="button"
                role="menuitem"
                className="dropdown-item dropdown-item-danger"
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default TopNav;

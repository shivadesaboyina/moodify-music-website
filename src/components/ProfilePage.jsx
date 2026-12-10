import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";

const isValidHttpsUrl = (value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
};

function ProfilePage({
  user,
  profile,
  moodOptions,
  songsCount,
  favoritesCount,
  playlistsCount,
  volume,
  onSaveProfile,
  onLogout,
}) {
  const initialName =
    profile?.full_name || user?.user_metadata?.full_name || "";
  const initialUsername = profile?.username || "";
  const initialAvatar = profile?.avatar_url || "";
  const initialMoodId = profile?.favorite_mood_id || "";

  const [fullName, setFullName] = useState(initialName);
  const [username, setUsername] = useState(initialUsername);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatar);
  const [favoriteMoodId, setFavoriteMoodId] = useState(initialMoodId);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const displayInitial = (
    fullName.trim().charAt(0) ||
    user?.email?.charAt(0) ||
    "M"
  ).toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const trimmedName = fullName.trim();
    const trimmedUsername = username.trim();
    const trimmedAvatar = avatarUrl.trim();

    if (trimmedName.length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }

    if (trimmedAvatar && !isValidHttpsUrl(trimmedAvatar)) {
      setError("Avatar URL must be a valid https:// image link.");
      return;
    }

    setSaving(true);
    const result = await onSaveProfile({
      full_name: trimmedName,
      username: trimmedUsername || null,
      avatar_url: trimmedAvatar || null,
      favorite_mood_id: favoriteMoodId || null,
    });
    setSaving(false);

    if (result?.error) {
      setError(result.error);
    } else {
      setSuccess("Your Moodify profile has been updated in Supabase.");
    }
  };

  return (
    <section className="dashboard-section profile-page">
      <div className="section-header">
        <div>
          <div className="section-label">
            <User size={12} /> USER PROFILE &amp; ACCOUNT
          </div>
          <h2>Profile &amp; Settings</h2>
        </div>
      </div>

      <div className="profile-layout">
        {/* Editable Profile Form */}
        <form className="moodify-card settings-card" onSubmit={handleSubmit}>
          <div className="profile-card-hero">
            <div className="profile-avatar-lg">
              {avatarUrl && isValidHttpsUrl(avatarUrl) ? (
                <img src={avatarUrl} alt={fullName || "User avatar"} />
              ) : (
                <span>{displayInitial}</span>
              )}
            </div>
            <div>
              <h3>{fullName || user?.email?.split("@")[0] || "Moodify User"}</h3>
              <p className="profile-email-text">{user?.email}</p>
            </div>
          </div>

          <div className="profile-form-fields">
            <div className="auth-field">
              <label htmlFor="profile-fullname">Full Name</label>
              <input
                id="profile-fullname"
                type="text"
                className="profile-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                maxLength={80}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="profile-username">Username</label>
              <input
                id="profile-username"
                type="text"
                className="profile-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. shiva_music"
                maxLength={40}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="profile-avatar">Profile Picture URL (HTTPS)</label>
              <input
                id="profile-avatar"
                type="url"
                className="profile-input"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
              />
            </div>

            {moodOptions.length > 0 && (
              <div className="auth-field">
                <label htmlFor="profile-mood">Favorite Mood</label>
                <select
                  id="profile-mood"
                  className="profile-input"
                  value={favoriteMoodId}
                  onChange={(e) => setFavoriteMoodId(e.target.value)}
                >
                  <option value="">No preference</option>
                  {moodOptions.map((mood) => (
                    <option key={mood.id} value={mood.id}>
                      {mood.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="profile-email">Email Address (Supabase Auth)</label>
              <input
                id="profile-email"
                type="email"
                className="profile-input profile-input-readonly"
                value={user?.email || ""}
                readOnly
                disabled
              />
            </div>
          </div>

          {error && (
            <div className="auth-alert auth-alert-error profile-alert" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="auth-alert auth-alert-success profile-alert" role="status">
              <CheckCircle2 size={16} />
              <span>{success}</span>
            </div>
          )}

          <div className="profile-form-actions">
            <button
              type="submit"
              className="moodify-btn moodify-btn-primary"
              disabled={saving}
            >
              <Save size={16} />
              <span>{saving ? "Saving..." : "Save Profile"}</span>
            </button>

            <button
              type="button"
              className="moodify-btn moodify-btn-secondary"
              onClick={onLogout}
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </form>

        {/* Account Summary & Privacy Card */}
        <div className="moodify-card settings-card">
          <h3>Library &amp; Privacy Status</h3>

          <div className="settings-row">
            <span>Account Security</span>
            <strong className="privacy-pill">
              <ShieldCheck size={14} /> Supabase RLS Enabled
            </strong>
          </div>
          <div className="settings-row">
            <span>Personal Playlists</span>
            <strong>{playlistsCount} private playlists</strong>
          </div>
          <div className="settings-row">
            <span>Saved Favorites</span>
            <strong>{favoritesCount} liked songs</strong>
          </div>
          <div className="settings-row">
            <span>Catalogue Tracks</span>
            <strong>{songsCount} active songs</strong>
          </div>
          <div className="settings-row">
            <span>Master Volume</span>
            <strong>{Math.round(volume * 100)}%</strong>
          </div>
          <div className="settings-row">
            <span>AI Assistant Backend</span>
            <strong>FastAPI + Google Gemini</strong>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ProfilePage;

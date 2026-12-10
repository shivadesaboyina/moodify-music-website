import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Lock,
  Mail,
  Music2,
  Sparkles,
  User,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import "./Login.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Login() {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const isLogin = mode === "login";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setFieldErrors({});
    setError("");
    setMessage("");
    setShowPassword(false);
  };

  const validateForm = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (!isLogin) {
      if (!trimmedName) {
        errors.fullName = "Please enter your full name.";
      } else if (trimmedName.length < 2) {
        errors.fullName = "Name must be at least 2 characters.";
      }
    }

    if (!trimmedEmail) {
      errors.email = "Please enter your email address.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!password) {
      errors.password = "Please enter your password.";
    } else if (password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!validateForm()) return;

    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    setLoading(true);

    try {
      if (isLogin) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (signInError) {
          setError(signInError.message);
        } else {
          setMessage("Welcome back! Signing you into Moodify...");
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: trimmedName,
            },
          },
        });

        if (signUpError) {
          setError(signUpError.message);
        } else if (data?.session) {
          setMessage("Account created! Launching your Moodify studio...");
        } else {
          setMessage(
            "Account created! Please check your email inbox to verify your account."
          );
        }
      }
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Ambient background glows */}
      <div className="auth-glow auth-glow-violet" aria-hidden="true" />
      <div className="auth-glow auth-glow-pink" aria-hidden="true" />

      <div className="auth-shell">
        {/* Left Brand Showcase */}
        <section className="auth-showcase" aria-label="Moodify overview">
          <div className="auth-brand">
            <div className="auth-logo-mark" aria-hidden="true">
              <Music2 size={24} strokeWidth={2.3} />
            </div>
            <div className="auth-brand-text">
              <span className="auth-brand-name">Moodify</span>
              <span className="auth-brand-tag">AI Music Studio</span>
            </div>
          </div>

          <div className="auth-hero-copy">
            <span className="moodify-badge">
              <Sparkles size={12} />
              Powered by Gemini AI
            </span>

            <h1>
              Music that understands{" "}
              <span className="auth-gradient-text">how you feel.</span>
            </h1>

            <p>
              Discover curated tracks tailored to your mood, ask Moodify AI for
              multilingual playlists, and stream seamlessly in one dark-mode
              space.
            </p>
          </div>

          <div className="auth-highlights">
            <div className="auth-highlight-card">
              <div className="auth-highlight-icon">
                <Sparkles size={18} />
              </div>
              <div>
                <strong>AI Playlist Curator</strong>
                <span>Instant Telugu, Hindi, English &amp; mood mixes</span>
              </div>
            </div>

            <div className="auth-highlight-card">
              <div className="auth-highlight-icon">
                <Headphones size={18} />
              </div>
              <div>
                <strong>5 Mood Channels</strong>
                <span>Happy, Sad, Relax, Workout &amp; Study vibes</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Glassmorphism Auth Card */}
        <section className="auth-card-wrapper">
          <div className="auth-card">
            <div className="auth-mobile-brand">
              <div className="auth-logo-mark auth-logo-mark-sm" aria-hidden="true">
                <Music2 size={20} strokeWidth={2.3} />
              </div>
              <span className="auth-brand-name">Moodify</span>
            </div>

            {/* Mode Tabs */}
            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={isLogin}
                className={`auth-tab ${isLogin ? "active" : ""}`}
                onClick={() => switchMode("login")}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLogin}
                className={`auth-tab ${!isLogin ? "active" : ""}`}
                onClick={() => switchMode("register")}
              >
                Create Account
              </button>
            </div>

            <div className="auth-card-header">
              <h2>{isLogin ? "Welcome back" : "Join Moodify"}</h2>
              <p>
                {isLogin
                  ? "Sign in to access your moods, favorites, and AI playlists."
                  : "Create your free account and start streaming by mood."}
              </p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {!isLogin && (
                <div className="auth-field">
                  <label htmlFor="auth-fullname">Full Name</label>
                  <div
                    className={`auth-input-wrap ${
                      fieldErrors.fullName ? "has-error" : ""
                    }`}
                  >
                    <User size={18} className="auth-input-icon" aria-hidden="true" />
                    <input
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Shiva Desaboyina"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError("fullName");
                      }}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={
                        fieldErrors.fullName ? "auth-fullname-error" : undefined
                      }
                    />
                  </div>
                  {fieldErrors.fullName && (
                    <span id="auth-fullname-error" className="auth-field-error">
                      {fieldErrors.fullName}
                    </span>
                  )}
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email">Email Address</label>
                <div
                  className={`auth-input-wrap ${
                    fieldErrors.email ? "has-error" : ""
                  }`}
                >
                  <Mail size={18} className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={
                      fieldErrors.email ? "auth-email-error" : undefined
                    }
                  />
                </div>
                {fieldErrors.email && (
                  <span id="auth-email-error" className="auth-field-error">
                    {fieldErrors.email}
                  </span>
                )}
              </div>

              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor="auth-password">Password</label>
                  {!isLogin && (
                    <span className="auth-hint">Minimum 6 characters</span>
                  )}
                </div>
                <div
                  className={`auth-input-wrap ${
                    fieldErrors.password ? "has-error" : ""
                  }`}
                >
                  <Lock size={18} className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError("password");
                    }}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password ? "auth-password-error" : undefined
                    }
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span id="auth-password-error" className="auth-field-error">
                    {fieldErrors.password}
                  </span>
                )}
              </div>

              {error && (
                <div className="auth-alert auth-alert-error" role="alert">
                  <AlertCircle size={18} className="auth-alert-icon" />
                  <span>{error}</span>
                </div>
              )}

              {message && (
                <div className="auth-alert auth-alert-success" role="status">
                  <CheckCircle2 size={18} className="auth-alert-icon" />
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                className="moodify-btn moodify-btn-primary auth-submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="auth-spinner" aria-hidden="true" />
                    <span>{isLogin ? "Signing in..." : "Creating account..."}</span>
                  </>
                ) : (
                  <>
                    <span>{isLogin ? "Sign In to Moodify" : "Create Account"}</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

            <div className="auth-footer-switch">
              <span>
                {isLogin ? "New to Moodify?" : "Already have an account?"}
              </span>
              <button
                type="button"
                onClick={() => switchMode(isLogin ? "register" : "login")}
              >
                {isLogin ? "Create an account" : "Sign in instead"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Login;

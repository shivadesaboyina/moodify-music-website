import { useState } from "react";
import { supabase } from "../supabaseClient";
import "./Login.css";

function Login() {
  const [isLogin, setIsLogin] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    // LOGIN
    if (isLogin) {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (error) {
        setError(error.message);
      } else {
        setMessage("Login successful!");
        console.log("Logged in user:", data.user);
      }
    }

    // SIGN UP
    else {
      if (!fullName.trim()) {
        setError("Please enter your name.");
        setLoading(false);
        return;
      }

      const { data, error } =
        await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
            },
          },
        });

      if (error) {
        setError(error.message);
      } else {
        if (data.session) {
          setMessage("Account created successfully!");
        } else {
          setMessage(
            "Account created! Please check your email to verify your account."
          );
        }
      }
    }

    setLoading(false);
  };

  return (
    <div className="login-page">
      <div className="login-card">

        {/* Logo */}
        <div className="login-logo">
          🎵
        </div>

        <h1>
          {isLogin
            ? "Welcome Back"
            : "Create Account"}
        </h1>

        <p className="login-subtitle">
          {isLogin
            ? "Login to continue to Moodify"
            : "Create your Moodify account"}
        </p>

        <form onSubmit={handleSubmit}>

          {/* Full Name - Signup only */}
          {!isLogin && (
            <div className="input-group">
              <label>
                Full Name
              </label>

              <input
                type="text"
                placeholder="Enter your name"
                value={fullName}
                onChange={(e) =>
                  setFullName(e.target.value)
                }
                required
              />
            </div>
          )}

          {/* Email */}
          <div className="input-group">
            <label>
              Email
            </label>

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              required
            />
          </div>

          {/* Password */}
          <div className="input-group">
            <label>
              Password
            </label>

            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              minLength={6}
              required
            />
          </div>

          {/* Error */}
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          {/* Success */}
          {message && (
            <div className="success-message">
              {message}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isLogin
              ? "Login"
              : "Create Account"}
          </button>
        </form>

        {/* Switch Login / Signup */}
        <div className="switch-auth">
          {isLogin
            ? "Don't have an account?"
            : "Already have an account?"}

          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setError("");
              setMessage("");
            }}
          >
            {isLogin
              ? "Create Account"
              : "Login"}
          </button>
        </div>

      </div>
    </div>
  );
}

export default Login;
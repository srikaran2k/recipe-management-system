import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import "../../styles/Auth.css";

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login: loginFromContext } = (useAuth() as any) || {};
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (typeof loginFromContext === "function") {
        await loginFromContext(email, password);
      }
      navigate("/");
    } catch (err) {
      console.error("Login failed", err);
      const e = err as any;   // narrow once
      // err is whatever AuthContext threw: { error: 'Invalid credentials' } etc.
      const message =
        e?.error ||
        e?.errors?.[0]?.msg ||
        e?.message ||           // validation errors
        "Invalid email or password";       // fallback

      setError(message);
      alert(message);                      // <-- popup alert
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">Login</h1>

        {error && <div className="auth-error">{error}</div>}

        <form className="auth-form" onSubmit={handleLogin}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <div className="auth-actions" style={{ gridColumn: "1 / -1" }}>
            <button type="submit" className="btn-l btn-l-primary">Login</button>
          </div>
        </form>

        <p className="auth-footnote">
          Don’t have an account? <Link to="/register">Register here</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;

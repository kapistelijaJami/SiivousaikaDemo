import { useState } from "react";
import DemoResetButton from "./DemoResetButton.jsx";

export default function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        const data = await res.json();
        onLoginSuccess(data.user);
      } else {
        const err = await res.json();
        setError(err.error || "Login epäonnistui.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div
        className="login-card"
        style={{ marginTop: "auto", marginBottom: "auto" }}
      >
        <h1>Kirjaudu sisään</h1>
        {error && <p className="error">{error}</p>}
        <form onSubmit={handleLogin}>
          <label>
            Sähköposti
            <br />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label style={{ marginTop: "1rem" }}>
            Salasana
            <br />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button
            type="submit"
            className="btn"
            disabled={loading}
            style={{ marginTop: "1.5rem" }}
          >
            {loading ? "Lähetetään..." : "Kirjaudu"}
          </button>
        </form>
        <DemoResetButton className="demo-reset-login" />
      </div>
    </div>
  );
}

import { useState } from "react";
import DemoResetButton from "./DemoResetButton.jsx";

export default function Absence({ user, onLogout }) {
  const [absenceDate, setAbsenceDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleReport(e) {
    e.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/absence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ date: absenceDate }),
      });
      if (res.ok) {
        setMessage("Poissaolo ilmoitettu onnistuneesti.");
      } else {
        const err = await res.json();
        setError(err.error || "Poissaolon ilmoittaminen epäonnistui.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST", credentials: "include" });
    onLogout();
  }

  return (
    <div className="page">
      <header className="top-bar">
        <div className="top-bar-title">Siivousvuorot</div>
        <div className="top-bar-right">
          <span className="top-bar-user">
            {user.email} ({user.role})
          </span>
          <DemoResetButton onReset={onLogout} />
          <button onClick={handleLogout} className="btn btn-outline">
            Kirjaudu ulos
          </button>
        </div>
      </header>
      <div className="absence-card">
        <h1>Poissaoloilmoitus</h1>
        <p>
          Ilmoita tästä, jos et pääse töihin valittuna päivänä. Ilmoitus
          välitetään esihenkilölle.
        </p>
        <label>
          Päivä
          <br />
          <input
            type="date"
            value={absenceDate}
            onChange={(e) => setAbsenceDate(e.target.value)}
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        {message && <p className="success">{message}</p>}
        <button
          onClick={handleReport}
          className="btn"
          disabled={loading}
          style={{ marginTop: "1rem" }}
        >
          {loading ? "Lähetetään..." : "Ilmoita poissaolosta"}
        </button>
      </div>
    </div>
  );
}

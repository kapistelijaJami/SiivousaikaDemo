import { useState, useEffect } from "react";

export default function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [schedule, setSchedule] = useState(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [absenceDate, setAbsenceDate] = useState('');
  const [absenceLoading, setAbsenceLoading] = useState(false);
  const [absenceMessage, setAbsenceMessage] = useState('');
  const [absenceError, setAbsenceError] = useState('');

  useEffect(() => {
    async function checkSession() {
      const res = await fetch("/api/me", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      }
      setLoading(false);
    }
    checkSession();
  }, []);

  async function login(e) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    } else {
      const err = await res.json();
      setError(err.error || "Login epäonnistui.");
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST", credentials: "include" });
    setUser(null);
    setSchedule(null);
    setAbsenceMessage("");
    setAbsenceError("");
  }

  async function fetchSchedule() {
    setScheduleLoading(true);
    const res = await fetch("/api/schedule", { credentials: "include" });
    if (res.ok) {
      const data = await res.json();
      setSchedule(data);
    }
    setScheduleLoading(false);
  }

  async function reportAbsence() {
    setAbsenceMessage("");
    setAbsenceError("");
    setAbsenceLoading(true);
    const res = await fetch("/api/absence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ date: absenceDate }),
    });
    if (res.ok) {
      setAbsenceMessage("Poissaolo ilmoitettu onnistuneesti.");
    } else {
      const err = await res.json();
      setAbsenceError(err.error || "Poissaolon ilmoittaminen epäonnistui.");
    }
    setAbsenceLoading(false);
  }

  useEffect(() => {
    if (user && user.role === "supervisor") {
      fetchSchedule();
    }
  }, [user]);

  if (loading) {
    return (
      <div className="page">
        <div className="card">Tarkistetaan istuntoa...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page">
        <div className="card">
          <h1>Kirjaudu sisään</h1>
          {error && <p className="error">{error}</p>}
          <form onSubmit={login}>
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
              style={{ marginTop: "1.5rem" }}
            >
              Kirjaudu
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---- Cleaner view: absence reporting ----
  if (user.role === "cleaner") {
    const today = new Date().toISOString().split("T")[0];
    if (!absenceDate) setAbsenceDate(today);

    return (
      <div className="page">
        <div className="card">
          <header className="header">
            <h1>Poissaoloilmoitus</h1>
            <button onClick={logout} className="btn btn-outline">
              Kirjaudu ulos
            </button>
          </header>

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

          {absenceError && <p className="error">{absenceError}</p>}
          {absenceMessage && <p className="success">{absenceMessage}</p>}

          <button
            onClick={reportAbsence}
            className="btn"
            disabled={absenceLoading}
            style={{ marginTop: "1rem" }}
          >
            {absenceLoading ? "Lähetetään..." : "Ilmoita poissaolosta"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="card">
        <header className="header">
          <h1>Siivousvuorot</h1>
          <button onClick={logout} className="btn btn-outline">
            Kirjaudu ulos
          </button>
        </header>

        {scheduleLoading && <p>Ladataan vuoroja...</p>}

        {schedule && (
          <>
            <p className="date">Päivä: {schedule.date}</p>
            <h2>Siivoojat ja vuorot</h2>
            {schedule.cleaners.map((cleaner) => {
              const cleanerJobs = schedule.jobs.filter(
                (j) => j.cleaner_id === cleaner.id,
              );
              return (
                <section key={cleaner.id} className="cleaner-card">
                  <h3>
                    {cleaner.name}
                    {cleaner.absent && <span className="absent">(poissa)</span>}
                  </h3>
                  {cleanerJobs.length > 0 ? (
                    <ul className="job-list">
                      {cleanerJobs.map((job) => (
                        <li key={job.id} className="job-item">
                          <span className="job-time">
                            {job.start_time}–{job.end_time}
                          </span>
                          <span className="job-customer">
                            {job.customer_name}
                          </span>
                          <span className="job-service">
                            {job.service_name}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="no-jobs">Ei vuoroja tälle päivälle.</p>
                  )}
                </section>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect } from "react";
import Login from "./Login.jsx";
import Schedule from "./Schedule.jsx";
import Absence from "./Absence.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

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

  async function handleLogin(userData) {
    setUser(userData);
  }

  async function handleLogout() {
    setUser(null);
  }

  if (loading) {
    return (
      <div className="page">
        <div className="card">Tarkistetaan istuntoa...</div>
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={handleLogin} />;
  }

  if (user.role === "cleaner") {
    return <Absence user={user} onLogout={handleLogout} />;
  }

  return <Schedule user={user} onLogout={handleLogout} />;
}

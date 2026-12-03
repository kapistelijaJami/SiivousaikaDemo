import { useState, useEffect } from 'react';

export default function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkSession() {
      const res = await fetch('/api/me', { credentials: 'include' });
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
    setError('');
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    } else {
      const err = await res.json();
      setError(err.error || 'Login epäonnistui.');
    }
  }

  async function logout() {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
  }

  if (loading) {
    return (
      <div className="page">
        <div className="card">Tarkistetaan istuntoa...</div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="page">
        <div className="card">
          <h1>Kirjautunut sisään</h1>
          <p><strong>Sähköposti:</strong> {user.email}</p>
          <p><strong>Rooli:</strong> {user.role}</p>
          <p><strong>Nimi:</strong> {user.name}</p>
          <button onClick={logout} className="btn">Kirjaudu ulos</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="card">
        <h1>Kirjaudu sisään</h1>
        {error && <p className="error">{error}</p>}
        <form onSubmit={login}>
          <label>
            Sähköposti<br />
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </label>
          <label style={{ marginTop: '1rem' }}>
            Salasana<br />
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          </label>
          <button type="submit" className="btn" style={{ marginTop: '1.5rem' }}>Kirjaudu</button>
        </form>
      </div>
    </div>
  );
}

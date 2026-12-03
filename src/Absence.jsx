import { useState } from 'react';

export default function Absence({ onLogout }) {
  const [absenceDate, setAbsenceDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleReport(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/absence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ date: absenceDate }),
      });
      if (res.ok) {
        setMessage('Poissaolo ilmoitettu onnistuneesti.');
      } else {
        const err = await res.json();
        setError(err.error || 'Poissaolon ilmoittaminen epäonnistui.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    onLogout();
  }

  return (
    <div className="page">
      <div className="card">
        <header className="header">
          <h1>Poissaoloilmoitus</h1>
          <button onClick={handleLogout} className="btn btn-outline">Kirjaudu ulos</button>
        </header>
        <p>
          Ilmoita tästä, jos et pääse töihin valittuna päivänä. Ilmoitus
          välitetään esihenkilölle.
        </p>
        <label>
          Päivä<br />
          <input type="date" value={absenceDate} onChange={e => setAbsenceDate(e.target.value)} required />
        </label>
        {error && <p className="error">{error}</p>}
        {message && <p className="success">{message}</p>}
        <button onClick={handleReport} className="btn" disabled={loading} style={{ marginTop: '1rem' }}>
          {loading ? 'Lähetetään...' : 'Ilmoita poissaolosta'}
        </button>
      </div>
    </div>
  );
}
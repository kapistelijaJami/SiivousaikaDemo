import { useState, useEffect } from 'react';

async function readError(res) {
  const data = await res.json();
  return data.error || 'Tapahtui odottamaton virhe.';
}

export default function Schedule({ user, onLogout }) {
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyJob, setBusyJob] = useState(null);
  const [selectedCleaners, setSelectedCleaners] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadSchedule(date = '') {
    setLoading(true);
    setError('');
    try {
      const query = date ? `?date=${encodeURIComponent(date)}` : '';
      const res = await fetch(`/api/schedule${query}`, { credentials: 'include' });
      if (!res.ok) throw new Error(await readError(res));
      setSchedule(await res.json());
      setSelectedCleaners({});
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSchedule();
  }, []);

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    onLogout();
  }

  async function assignJob(jobId) {
    const cleanerId = selectedCleaners[jobId];
    if (!cleanerId) return;

    setBusyJob(jobId);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/jobs/${jobId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ cleanerId: Number(cleanerId) }),
      });
      if (!res.ok) throw new Error(await readError(res));
      const data = await res.json();
      setSchedule(data.schedule);
      setSelectedCleaners({});
      setNotice('Keikka siirrettiin uudelle siivoojalle.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyJob(null);
    }
  }

  if (loading && !schedule) {
    return (
      <div className="page">
        <div className="card">Ladataan vuoroja...</div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="top-bar">
        <div className="top-bar-title">Siivousvuorot</div>
        <div className="top-bar-right">
          <span className="top-bar-user">{user.email} ({user.role})</span>
          <button onClick={handleLogout} className="btn btn-outline">Kirjaudu ulos</button>
        </div>
      </header>
      <div className="card">
        <div className="schedule-controls">
          <label>
            Päivä
            <input
              type="date"
              value={schedule?.date || ''}
              onChange={event => loadSchedule(event.target.value)}
            />
          </label>
          {loading && <span>Ladataan...</span>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="success" role="status">{notice}</p>}
        {schedule && (
          <>
            <h2>Siivoojat ja vuorot</h2>
            <div className="cleaner-grid">
              {schedule.cleaners.map(cleaner => {
                const cleanerJobs = schedule.jobs.filter(j => j.cleaner_id === cleaner.id);
                return (
                  <section key={cleaner.id} className={`cleaner-card ${cleaner.absent ? 'cleaner-absent' : ''}`}>
                    <h3>
                      {cleaner.name}
                      {cleaner.absent && <span className="absent">Poissa</span>}
                    </h3>
                    {cleanerJobs.length > 0 ? (
                      <div className="job-grid">
                        {cleanerJobs.map(job => (
                          <article key={job.id} className={`job-card ${job.needs_reassignment ? 'job-needs-reassignment' : ''}`}>
                            <div className="job-time">{job.start_time}–{job.end_time}</div>
                            <div className="job-customer">{job.customer_name}</div>
                            <div className="job-service">{job.service_name}</div>
                            {job.status === 'reassigned' && (
                              <div className="job-assigned">Siirretty: {job.cleaner_name}</div>
                            )}
                            {job.needs_reassignment && (
                              <div className="replacement-options">
                                <strong>Poissaolo – valitse sijainen</strong>
                                {job.recommendations.length > 0 ? (
                                  <>
                                    <div className="replacement-list">
                                      {job.recommendations.map(person => (
                                        <button
                                          type="button"
                                          key={person.id}
                                          className={`replacement-choice ${Number(selectedCleaners[job.id]) === person.id ? 'selected' : ''}`}
                                          onClick={() => setSelectedCleaners(current => ({ ...current, [job.id]: person.id }))}
                                        >
                                          {person.name}{person.is_regular ? ' (vakituinen)' : ''}
                                        </button>
                                      ))}
                                    </div>
                                    <button
                                      type="button"
                                      className="btn assign-button"
                                      disabled={!selectedCleaners[job.id] || busyJob === job.id}
                                      onClick={() => assignJob(job.id)}
                                    >
                                      {busyJob === job.id ? 'Tallennetaan...' : 'Vahvista sijainen'}
                                    </button>
                                  </>
                                ) : (
                                  <p className="no-replacements">Sopivia vapaita sijaisia ei löytynyt.</p>
                                )}
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="no-jobs">Ei vuoroja tälle päivälle.</p>
                    )}
                  </section>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

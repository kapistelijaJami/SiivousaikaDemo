import { useState, useEffect } from 'react';

export default function Schedule({ user, onLogout }) {
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSchedule() {
      const res = await fetch('/api/schedule', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSchedule(data);
      }
      setLoading(false);
    }
    loadSchedule();
  }, []);

  async function handleLogout() {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    onLogout();
  }

  if (loading) {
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
        {schedule && (
          <>
            <p className="date">Päivä: {schedule.date}</p>
            <h2>Siivoojat ja vuorot</h2>
            <div className="cleaner-grid">
              {schedule.cleaners.map(cleaner => {
                const cleanerJobs = schedule.jobs.filter(j => j.cleaner_id === cleaner.id);
                return (
                  <section key={cleaner.id} className="cleaner-card">
                    <h3>
                      {cleaner.name}
                      {cleaner.absent && <span className="absent">(poissa)</span>}
                    </h3>
                    {cleanerJobs.length > 0 ? (
                      <div className="job-grid">
                        {cleanerJobs.map(job => (
                          <article key={job.id} className="job-card">
                            <div className="job-time">{job.start_time}–{job.end_time}</div>
                            <div className="job-customer">{job.customer_name}</div>
                            <div className="job-service">{job.service_name}</div>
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
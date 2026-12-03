import { useState, useEffect } from 'react';

export default function Schedule({ onLogout }) {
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
      <div className="card">
        <header className="header">
          <h1>Siivousvuorot</h1>
          <button onClick={handleLogout} className="btn btn-outline">Kirjaudu ulos</button>
        </header>
        <p className="date">Päivä: {schedule.date}</p>
        <h2>Siivoojat ja vuorot</h2>
        {schedule.cleaners.map(cleaner => {
          const cleanerJobs = schedule.jobs.filter(j => j.cleaner_id === cleaner.id);
          return (
            <section key={cleaner.id} className="cleaner-card">
              <h3>
                {cleaner.name}
                {cleaner.absent && <span className="absent">(poissa)</span>}
              </h3>
              {cleanerJobs.length > 0 ? (
                <ul className="job-list">
                  {cleanerJobs.map(job => (
                    <li key={job.id} className="job-item">
                      <span className="job-time">{job.start_time}–{job.end_time}</span>
                      <span className="job-customer">{job.customer_name}</span>
                      <span className="job-service">{job.service_name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="no-jobs">Ei vuoroja tälle päivälle.</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
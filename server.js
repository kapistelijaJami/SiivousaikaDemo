import express from 'express';
import session from 'express-session';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { resetDemoData, todayHelsinki } from './seed.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const root = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(root, 'demo.db'));
db.pragma('foreign_keys = ON');
app.set('trust proxy', 1);

// Seed the database on startup
db.exec(fs.readFileSync(path.join(root, 'schema.sql'), 'utf8'));
const seedResult = resetDemoData(db);
console.log('Seeding demo data...');
console.log('Demo data reset: days=' + seedResult.days.length + ', jobs=' + seedResult.jobs);

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'local-cleaning-demo-session',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' },
}));

const serviceNames = {
  kotisiivous: 'Kotisiivous',
  ikkunanpesu: 'Ikkunanpesu',
  muuttosiivous: 'Muuttosiivous',
  toimistosiivous: 'Toimistosiivous',
};

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user || !roles.includes(req.session.user.role)) {
      return res.status(401).json({ error: 'Kirjaudu sisään jatkaaksesi.' });
    }
    next();
  };
}

function dayForRequest(requestedDate) {
  if (requestedDate) return requestedDate;
  const today = todayHelsinki();
  const available = db.prepare('SELECT MIN(job_date) AS date FROM jobs WHERE job_date >= ?').get(today).date;
  return available || today;
}

function getRecommendations(job, date) {
  const candidates = db.prepare(`
    SELECT c.id, c.name,
      EXISTS (
        SELECT 1 FROM customers customer
        WHERE customer.id = ? AND customer.regular_cleaner_id = c.id
      ) AS is_regular,
      (SELECT COUNT(*) FROM jobs j WHERE j.cleaner_id = c.id AND j.job_date = ? AND j.status != 'cancelled') AS job_count
    FROM cleaners c
    WHERE c.active = 1
      AND c.id != ?
      AND EXISTS (SELECT 1 FROM cleaner_skills s WHERE s.cleaner_id = c.id AND s.service_type = ?)
      AND EXISTS (
        SELECT 1 FROM cleaner_areas ca
        JOIN customers customer ON customer.area_id = ca.area_id
        WHERE ca.cleaner_id = c.id AND customer.id = ?
      )
      AND NOT EXISTS (
        SELECT 1 FROM cleaner_absences a WHERE a.cleaner_id = c.id AND a.absence_date = ?
      )
      AND NOT EXISTS (
        SELECT 1 FROM jobs busy
        WHERE busy.cleaner_id = c.id AND busy.job_date = ? AND busy.status != 'cancelled'
          AND time(busy.start_time) < time(?, '+30 minutes')
          AND time(busy.end_time) > time(?, '-30 minutes')
      )
    ORDER BY is_regular DESC, job_count ASC, c.name ASC
  `).all(
    job.customer_id, date, job.original_cleaner_id ?? job.cleaner_id, job.service_type,
    job.customer_id, date, date, job.end_time, job.start_time,
  );

  return candidates;
}

function scheduleFor(date) {
  const cleaners = db.prepare(`
    SELECT c.id, c.name,
      EXISTS (SELECT 1 FROM cleaner_absences a WHERE a.cleaner_id = c.id AND a.absence_date = ?) AS absent
    FROM cleaners c WHERE c.active = 1 ORDER BY c.name
  `).all(date).map(cleaner => ({ ...cleaner, absent: Boolean(cleaner.absent) }));

  const jobs = db.prepare(`
    SELECT j.id, j.customer_id, j.cleaner_id, j.original_cleaner_id, j.service_type,
      j.job_date, j.start_time, j.end_time, j.status, j.note,
      customer.name AS customer_name, customer.address, area.name AS area_name,
      COALESCE(original.name, assigned.name) AS original_cleaner_name, assigned.name AS cleaner_name
    FROM jobs j
    JOIN customers customer ON customer.id = j.customer_id
    JOIN areas area ON area.id = customer.area_id
    LEFT JOIN cleaners original ON original.id = j.original_cleaner_id
    LEFT JOIN cleaners assigned ON assigned.id = j.cleaner_id
    WHERE j.job_date = ? AND j.status != 'cancelled'
    ORDER BY j.start_time
  `).all(date).map(job => ({
    ...job,
    service_name: serviceNames[job.service_type],
    needs_reassignment: Boolean(job.original_cleaner_id ?? job.cleaner_id) && Boolean(
      db.prepare('SELECT 1 FROM cleaner_absences WHERE cleaner_id = ? AND absence_date = ?')
        .get(job.original_cleaner_id ?? job.cleaner_id, date),
    ) && job.status !== 'reassigned',
    recommendations: [],
  }));

  for (const job of jobs) {
    if (job.needs_reassignment) job.recommendations = getRecommendations(job, date);
  }

  return { date, cleaners, jobs };
}

// ---- Auth endpoints ----

app.post('/api/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const user = db.prepare('SELECT id, email, password_hash, role, cleaner_id FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return res.status(401).json({ error: 'Sähköposti tai salasana on väärin.' });
  }
  req.session.user = { id: user.id, email: user.email, role: user.role, cleanerId: user.cleaner_id };
  const cleaner = user.cleaner_id
    ? db.prepare('SELECT name FROM cleaners WHERE id = ?').get(user.cleaner_id)
    : null;
  res.json({ user: { email: user.email, role: user.role, cleanerId: user.cleaner_id, name: cleaner?.name || 'Esihenkilö' } });
});

app.get('/api/me', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Kirjautuminen vaaditaan.' });
  const { email, role, cleanerId } = req.session.user;
  const cleaner = cleanerId ? db.prepare('SELECT name FROM cleaners WHERE id = ?').get(cleanerId) : null;
  res.json({ user: { email, role, cleanerId, name: cleaner?.name || 'Esihenkilö' } });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(error => {
    if (error) return res.status(500).json({ error: 'Uloskirjautuminen epäonnistui.' });
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

app.post('/api/demo-reset', (req, res) => {
  const result = resetDemoData(db);
  req.session.destroy(error => {
    if (error) return res.status(500).json({ error: 'Demon palauttaminen epäonnistui.' });
    res.clearCookie('connect.sid');
    res.json({ ok: true, days: result.days.length, jobs: result.jobs });
  });
});

// ---- Schedule endpoints ----

app.get('/api/schedule', requireRole('supervisor'), (req, res) => {
  const date = dayForRequest(req.query.date);
  res.json(scheduleFor(date));
});

app.post('/api/absence', requireRole('cleaner'), (req, res) => {
  const date = req.body?.date || todayHelsinki();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'Päivämäärä ei kelpaa.' });
  }
  db.prepare(`
    INSERT INTO cleaner_absences (cleaner_id, absence_date, reason) VALUES (?, ?, 'sairas')
    ON CONFLICT(cleaner_id, absence_date) DO NOTHING
  `).run(req.session.user.cleanerId, date);
  res.json({ ok: true, date });
});

app.post('/api/jobs/:id/assign', requireRole('supervisor'), (req, res) => {
  const jobId = Number(req.params.id);
  const cleanerId = Number(req.body?.cleanerId);
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
  const cleaner = db.prepare('SELECT id, active FROM cleaners WHERE id = ?').get(cleanerId);
  if (!job || !cleaner || cleaner.active !== 1) return res.status(404).json({ error: 'Keikkaa tai siivoojaa ei löydy.' });
  if (!db.prepare('SELECT 1 FROM cleaner_skills WHERE cleaner_id = ? AND service_type = ?').get(cleanerId, job.service_type)) {
    return res.status(400).json({ error: 'Siivoojalla ei ole tähän työhön tarvittavaa osaamista.' });
  }
  if (!db.prepare(`
    SELECT 1 FROM cleaner_areas ca JOIN customers c ON c.area_id = ca.area_id
    WHERE ca.cleaner_id = ? AND c.id = ?
  `).get(cleanerId, job.customer_id)) {
    return res.status(400).json({ error: 'Siivooja ei työskentele asiakkaan alueella.' });
  }
  if (db.prepare('SELECT 1 FROM cleaner_absences WHERE cleaner_id = ? AND absence_date = ?').get(cleanerId, job.job_date)) {
    return res.status(400).json({ error: 'Siivooja on merkitty sairaaksi kyseiselle päivälle.' });
  }
  if (db.prepare(`
    SELECT 1 FROM jobs
    WHERE cleaner_id = ? AND job_date = ? AND id != ? AND status != 'cancelled'
      AND time(start_time) < time(?, '+30 minutes')
      AND time(end_time) > time(?, '-30 minutes')
  `).get(cleanerId, job.job_date, jobId, job.end_time, job.start_time)) {
    return res.status(409).json({ error: 'Siivooja on jo varattu tähän aikaan.' });
  }
  db.prepare(`
    UPDATE jobs
    SET original_cleaner_id = COALESCE(original_cleaner_id, cleaner_id),
        cleaner_id = ?, status = 'reassigned'
    WHERE id = ?
  `).run(cleanerId, jobId);
  res.json({ schedule: scheduleFor(job.job_date) });
});

app.post('/api/jobs/:id/action', requireRole('supervisor'), (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(Number(req.params.id));
  if (!job) return res.status(404).json({ error: 'Keikkaa ei löydy.' });
  const action = req.body?.action;
  if (action === 'cancel') {
    db.prepare("UPDATE jobs SET status = 'cancelled' WHERE id = ?").run(job.id);
  } else if (action === 'unassign') {
    db.prepare("UPDATE jobs SET cleaner_id = NULL, status = 'unassigned' WHERE id = ?").run(job.id);
  } else if (action === 'postpone') {
    const targetDate = req.body?.date;
    if (typeof targetDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      return res.status(400).json({ error: 'Valitse kelvollinen päivä.' });
    }
    const parsedDate = new Date(`${targetDate}T12:00:00Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== targetDate || targetDate <= job.job_date) {
      return res.status(400).json({ error: 'Valitse keikan alkuperäistä päivää myöhempi päivä.' });
    }
    if (job.cleaner_id && db.prepare(
      'SELECT 1 FROM cleaner_absences WHERE cleaner_id = ? AND absence_date = ?'
    ).get(job.cleaner_id, targetDate)) {
      return res.status(409).json({ error: 'Siivooja on merkitty sairaaksi valittuna päivänä.' });
    }
    if (job.cleaner_id && db.prepare(`
      SELECT 1 FROM jobs
      WHERE cleaner_id = ? AND job_date = ? AND id != ? AND status != 'cancelled'
        AND time(start_time) < time(?, '+30 minutes')
        AND time(end_time) > time(?, '-30 minutes')
    `).get(job.cleaner_id, targetDate, job.id, job.end_time, job.start_time)) {
      return res.status(409).json({ error: 'Siivooja on jo varattu tähän aikaan valittuna päivänä.' });
    }
    db.prepare("UPDATE jobs SET job_date = ?, status = 'planned' WHERE id = ?").run(targetDate, job.id);
  } else {
    return res.status(400).json({ error: 'Tuntematon toiminto.' });
  }
  res.json({ schedule: scheduleFor(job.job_date) });
});

// ---- Test endpoints ----

app.get('/api/test-reset', (_req, res) => {
  const result = resetDemoData(db);
  res.json({ ok: true, days: result.days.length, jobs: result.jobs });
});

app.get('/api/test-data', (_req, res) => {
  const counts = {};
  for (const table of ['areas', 'cleaners', 'cleaner_areas', 'cleaner_skills', 'customers', 'users', 'jobs']) {
    counts[table] = db.prepare('SELECT COUNT(*) AS c FROM ' + table).get().c;
  }
  const allCleaners = db.prepare('SELECT id, name FROM cleaners ORDER BY id').all();
  const sampleJobs = db.prepare(
    'SELECT j.id, j.customer_id, j.cleaner_id, j.service_type, j.job_date, j.start_time, j.end_time FROM jobs j ORDER BY j.job_date, j.start_time LIMIT 10'
  ).all();
  res.json({ counts, cleaners: allCleaners, sampleJobs });
});

const distPath = path.join(root, 'dist');
if (fs.existsSync(path.join(distPath, 'index.html'))) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distPath, 'index.html'), error => {
      if (error) next(error);
    });
  });
}

app.listen(port, () => {
  console.log('Server running at http://localhost:' + port);
});
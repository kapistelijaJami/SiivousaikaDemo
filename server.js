import express from 'express';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { resetDemoData } from './seed.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const root = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(root, 'demo.db'));
db.pragma('foreign_keys = ON');

// Seed the database on startup
db.exec(fs.readFileSync(path.join(root, 'schema.sql'), 'utf8'));
const seedResult = resetDemoData(db);
console.log('Seeding demo data...');
console.log('Demo data reset: days=' + seedResult.days.length + ', jobs=' + seedResult.jobs);

// Print some sample data to the console
const cleaners = db.prepare('SELECT id, name FROM cleaners ORDER BY id').all();
console.log('Cleaners:', cleaners.map(c => c.name).join(', '));

const users = db.prepare('SELECT id, email, role FROM users').all();
console.log('Users:', users.map(u => u.email + ' (' + u.role + ')').join(', '));

const jobCount = db.prepare('SELECT COUNT(*) AS c FROM jobs').get().c;
console.log('Total jobs: ' + jobCount);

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

app.listen(port, () => {
  console.log('Server running at http://localhost:' + port);
});

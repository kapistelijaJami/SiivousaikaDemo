import assert from 'node:assert/strict';
import test from 'node:test';
import Database from 'better-sqlite3';
import { getRecommendations } from '../recommendations.js';
import { DEMO_DAYS, resetDemoData } from '../seed.js';

const startDate = '2026-12-03';

function createDemoDatabase(t) {
  const db = new Database(':memory:');
  t.after(() => db.close());
  const seed = resetDemoData(db, startDate);
  return { db, seed };
}

test('seeds 12 jobs for each demo day', (t) => {
  const { db, seed } = createDemoDatabase(t);

  assert.equal(seed.days.length, DEMO_DAYS);
  assert.equal(seed.jobs, DEMO_DAYS * 12);
  for (const date of seed.days) {
    assert.equal(
      db.prepare('SELECT COUNT(*) AS count FROM jobs WHERE job_date = ?').get(date).count,
      12,
    );
  }
});

test('Anna absence suggestions remain correct for her first and last jobs', (t) => {
  const { db, seed } = createDemoDatabase(t);
  const date = seed.days[0];
  db.prepare(
    "INSERT INTO cleaner_absences (cleaner_id, absence_date, reason) VALUES (1, ?, 'sairas')",
  ).run(date);

  const annaJobs = db.prepare(`
    SELECT * FROM jobs
    WHERE cleaner_id = 1 AND job_date = ?
    ORDER BY start_time
  `).all(date);
  const namesFor = (job) =>
    getRecommendations(db, job, date).map((cleaner) => cleaner.name);

  assert.deepEqual(namesFor(annaJobs[0]), ['Liisa', 'Tuomas']);
  assert.deepEqual(namesFor(annaJobs[2]), ['Mikko', 'Liisa', 'Pirjo']);
});

test('reset restores demo jobs and clears absence records', (t) => {
  const { db, seed } = createDemoDatabase(t);
  const date = seed.days[0];
  db.prepare(
    "INSERT INTO cleaner_absences (cleaner_id, absence_date, reason) VALUES (1, ?, 'sairas')",
  ).run(date);
  db.prepare("UPDATE jobs SET status = 'cancelled' WHERE job_date = ?").run(date);

  const reset = resetDemoData(db, startDate);

  assert.equal(reset.jobs, DEMO_DAYS * 12);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM cleaner_absences').get().count, 0);
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM jobs WHERE status != 'planned'").get().count,
    0,
  );
});

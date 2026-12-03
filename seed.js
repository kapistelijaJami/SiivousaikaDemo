import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

const SCHEMA_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');

export const DEMO_DAYS = 10;

export const DEMO_USERS = [
  { email: 'esimies@demo.fi', password: 'demo1234', role: 'supervisor', cleanerId: null },
  { email: 'siivooja@demo.fi', password: 'demo1234', role: 'cleaner', cleanerId: 1 }, // Anna
];

const AREAS = [
  [1, 'Helsinki'],
  [2, 'Espoo'],
  [3, 'Vantaa'],
];

// id, nimi, alueet, taidot
const CLEANERS = [
  [1, 'Anna', [1, 2], ['kotisiivous', 'ikkunanpesu']],
  [2, 'Mikko', [1], ['kotisiivous', 'muuttosiivous']],
  [3, 'Sari', [1, 2], ['kotisiivous', 'muuttosiivous']],
  [4, 'Jukka', [2, 3], ['kotisiivous', 'toimistosiivous']],
  [5, 'Liisa', [3, 1], ['kotisiivous', 'toimistosiivous']],
  [6, 'Tuomas', [1, 3], ['kotisiivous', 'ikkunanpesu']],
  [7, 'Pirjo', [2, 1], ['kotisiivous', 'muuttosiivous']],
  [8, 'Hannu', [3, 2], ['kotisiivous', 'toimistosiivous']],
];

// id, nimi, osoite, alue, vakituinen siivooja
const CUSTOMERS = [
  [1, 'Virtanen', 'Mannerheimintie 10, Helsinki', 1, 1],
  [2, 'Korhonen', 'Tapiolan tori 3, Espoo', 2, 1],
  [3, 'Laine', 'Fredrikinkatu 22, Helsinki', 1, 2],
  [4, 'Nieminen', 'Hämeentie 45, Helsinki', 1, 2],
  [5, 'Heikkinen', 'Leppävaarankatu 8, Espoo', 2, 3],
  [6, 'Kuusela Oy', 'Espoonlahdenkatu 5, Espoo', 2, 4],
  [7, 'Aaltonen Oy', 'Tikkurilantie 12, Vantaa', 3, 5],
  [8, 'Lehtonen', 'Myyrmäentie 7, Vantaa', 3, 6],
  [9, 'Rantanen', 'Kauklahdenkatu 14, Espoo', 2, 7],
  [10, 'Mäkelä Oy', 'Aviapolis-tie 2, Vantaa', 3, 8],
  [11, 'Niemelä', 'Kalevankatu 20, Helsinki', 1, 3],
  [12, 'Aalto Oy', 'Keilaniementie 7, Espoo', 2, 4],
];

// Sama päivämalli joka päivälle: [asiakas, siivooja, alku, loppu, palvelu]
const DAY_PATTERN = [
  [1, 1, '08:00', '11:00', 'kotisiivous'],      // Anna, Virtanen
  [2, 1, '12:00', '15:00', 'ikkunanpesu'],      // Anna, Korhonen
  [3, 1, '15:30', '17:00', 'kotisiivous'],      // Anna, Laine
  [4, 2, '08:00', '11:30', 'kotisiivous'],      // Mikko, Nieminen
  [5, 3, '11:00', '16:00', 'muuttosiivous'],    // Sari, Heikkinen
  [6, 4, '12:00', '16:00', 'toimistosiivous'],  // Jukka, Kuusela Oy
  [7, 5, '11:30', '14:30', 'toimistosiivous'],  // Liisa, Aaltonen Oy
  [8, 6, '13:00', '16:00', 'kotisiivous'],      // Tuomas, Lehtonen
  [9, 7, '08:30', '12:30', 'kotisiivous'],      // Pirjo, Rantanen
  [10, 8, '09:00', '13:00', 'toimistosiivous'],  // Hannu, Mäkelä Oy
  [11, 3, '08:00', '10:00', 'kotisiivous'],     // Sari, Niemelä
  [12, 4, '08:00', '10:00', 'toimistosiivous'], // Jukka, Aalto Oy
];

// Tämän päivän päivämäärä Suomen ajassa muodossa YYYY-MM-DD
export function todayHelsinki() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Helsinki' }).format(new Date());
}

// Palauttaa n peräkkäistä päivää alkaen annetusta päivästä (viikonloput mukaan).
export function weekdaysFrom(startDate, n) {
  const days = [];
  const d = new Date(`${startDate}T12:00:00Z`);
  for (let i = 0; i < n; i++) {
    days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}

export function resetDemoData(db, startDate = todayHelsinki()) {
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));

  const insert = {
    area: db.prepare('INSERT INTO areas (id, name) VALUES (?, ?)'),
    cleaner: db.prepare('INSERT INTO cleaners (id, name) VALUES (?, ?)'),
    cleanerArea: db.prepare('INSERT INTO cleaner_areas (cleaner_id, area_id) VALUES (?, ?)'),
    skill: db.prepare('INSERT INTO cleaner_skills (cleaner_id, service_type) VALUES (?, ?)'),
    customer: db.prepare(
      'INSERT INTO customers (id, name, address, area_id, regular_cleaner_id) VALUES (?, ?, ?, ?, ?)'
    ),
    user: db.prepare(
      'INSERT INTO users (email, password_hash, role, cleaner_id) VALUES (?, ?, ?, ?)'
    ),
    job: db.prepare(
      `INSERT INTO jobs (customer_id, cleaner_id, service_type, job_date, start_time, end_time)
       VALUES (?, ?, ?, ?, ?, ?)`
    ),
  };

  const days = weekdaysFrom(startDate, DEMO_DAYS);

  db.transaction(() => {
    AREAS.forEach(a => insert.area.run(...a));
    CLEANERS.forEach(([id, name, areas, skills]) => {
      insert.cleaner.run(id, name);
      areas.forEach(areaId => insert.cleanerArea.run(id, areaId));
      skills.forEach(s => insert.skill.run(id, s));
    });
    CUSTOMERS.forEach(c => insert.customer.run(...c));
    DEMO_USERS.forEach(u =>
      insert.user.run(u.email, bcrypt.hashSync(u.password, 10), u.role, u.cleanerId)
    );
    for (const date of days) {
      for (const [customerId, cleanerId, start, end, service] of DAY_PATTERN) {
        insert.job.run(customerId, cleanerId, service, date, start, end);
      }
    }
  })();

  return { days, jobs: days.length * DAY_PATTERN.length };
}
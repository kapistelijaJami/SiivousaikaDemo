PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS jobs;
DROP TABLE IF EXISTS cleaner_absences;
DROP TABLE IF EXISTS cleaner_skills;
DROP TABLE IF EXISTS cleaner_areas;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS cleaners;
DROP TABLE IF EXISTS areas;

PRAGMA foreign_keys = ON;

-- Toiminta-alueet (Esim. Helsinki, Espoo, Vantaa)
CREATE TABLE areas (
    id   INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE cleaners (
    id         INTEGER PRIMARY KEY,
    name       TEXT NOT NULL,
    work_start TEXT NOT NULL DEFAULT '08:00',
    work_end   TEXT NOT NULL DEFAULT '17:00',
    active     INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

-- Mitä alueita siivooja palvelee (monta-moneen)
CREATE TABLE cleaner_areas (
    cleaner_id INTEGER NOT NULL REFERENCES cleaners(id),
    area_id    INTEGER NOT NULL REFERENCES areas(id),
    PRIMARY KEY (cleaner_id, area_id)
);

-- Mitä palvelutyyppejä siivooja osaa tehdä (monta-moneen)
CREATE TABLE cleaner_skills (
    cleaner_id   INTEGER NOT NULL REFERENCES cleaners(id),
    service_type TEXT NOT NULL
                 CHECK (service_type IN ('kotisiivous', 'ikkunanpesu', 'muuttosiivous', 'toimistosiivous')),
    PRIMARY KEY (cleaner_id, service_type)
);

-- Asiakkaat. regular_cleaner_id on vakituinen siivooja (voi olla tyhjä).
CREATE TABLE customers (
    id                 INTEGER PRIMARY KEY,
    name               TEXT NOT NULL,
    address            TEXT NOT NULL,
    area_id            INTEGER NOT NULL REFERENCES areas(id),
    regular_cleaner_id INTEGER REFERENCES cleaners(id)
);

CREATE TABLE users (
    id            INTEGER PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('supervisor', 'cleaner')),
    cleaner_id    INTEGER REFERENCES cleaners(id),
    CHECK ((role = 'cleaner' AND cleaner_id IS NOT NULL) OR role = 'supervisor')
);

-- Poissaolot (koko päivä). Yksi rivi per siivooja ja päivä.
CREATE TABLE cleaner_absences (
    id           INTEGER PRIMARY KEY,
    cleaner_id   INTEGER NOT NULL REFERENCES cleaners(id),
    absence_date TEXT NOT NULL,              -- 'YYYY-MM-DD'
    reason       TEXT NOT NULL DEFAULT 'sairas',
    UNIQUE (cleaner_id, absence_date)
);

-- Keikat. cleaner_id on tyhjä, jos keikalla ei ole siivoojaa ('unassigned').
-- original_cleaner_id säilyttää alkuperäisen siivoojan, kun keikka siirretään.
CREATE TABLE jobs (
    id                  INTEGER PRIMARY KEY,
    customer_id         INTEGER NOT NULL REFERENCES customers(id),
    cleaner_id          INTEGER REFERENCES cleaners(id),
    original_cleaner_id INTEGER REFERENCES cleaners(id),
    service_type        TEXT NOT NULL,
    job_date            TEXT NOT NULL,       -- 'YYYY-MM-DD'
    start_time          TEXT NOT NULL,       -- 'HH:MM'
    end_time            TEXT NOT NULL,       -- 'HH:MM'
    status              TEXT NOT NULL DEFAULT 'planned'
                        CHECK (status IN ('planned', 'reassigned', 'unassigned', 'cancelled')),
    note                TEXT,
    CHECK (end_time > start_time),
    CHECK (cleaner_id IS NOT NULL OR status IN ('unassigned', 'cancelled'))
);
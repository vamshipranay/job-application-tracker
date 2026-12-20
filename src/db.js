const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const STATUSES = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];

function openDatabase(filename) {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('Saved','Applied','Interview','Offer','Rejected')),
      applied_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
    CREATE INDEX IF NOT EXISTS idx_applications_company ON applications(company);
  `);
  return db;
}

function seedIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS count FROM applications').get();
  if (row.count > 0) return;
  const insert = db.prepare(`INSERT INTO applications
    (company, role, location, status, applied_date, notes) VALUES (?, ?, ?, ?, ?, ?)`);
  // Demo records only. They are not claims about real applications.
  insert.run('Example Health', 'Junior Full Stack Developer', 'Toronto, ON', 'Applied', '2026-12-10', 'Demo record');
  insert.run('Example Cloud', 'Software Developer Intern', 'Remote, Canada', 'Interview', '2026-12-12', 'Demo record');
  insert.run('Example Retail', 'Frontend Developer', 'Mississauga, ON', 'Saved', null, 'Demo record');
}

function validateApplication(input, partial = false) {
  const errors = [];
  const value = {};
  for (const field of ['company', 'role', 'location', 'notes']) {
    if (input[field] !== undefined) value[field] = String(input[field]).trim();
  }
  if (!partial || input.company !== undefined) {
    if (!value.company) errors.push('company is required');
  }
  if (!partial || input.role !== undefined) {
    if (!value.role) errors.push('role is required');
  }
  if (input.status !== undefined) {
    value.status = String(input.status).trim();
    if (!STATUSES.includes(value.status)) errors.push(`status must be one of: ${STATUSES.join(', ')}`);
  } else if (!partial) value.status = 'Saved';
  if (input.applied_date !== undefined) {
    value.applied_date = input.applied_date ? String(input.applied_date).trim() : null;
    if (value.applied_date && !/^\d{4}-\d{2}-\d{2}$/.test(value.applied_date)) {
      errors.push('applied_date must use YYYY-MM-DD');
    }
  }
  if (!partial) {
    value.location = value.location || '';
    value.notes = value.notes || '';
    if (value.applied_date === undefined) value.applied_date = null;
  }
  return { value, errors };
}

module.exports = { STATUSES, openDatabase, seedIfEmpty, validateApplication };

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { openDatabase, seedIfEmpty, validateApplication, STATUSES } = require('./db');

const publicDir = path.join(__dirname, '..', 'public');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function createServer(db) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true });

      if (url.pathname === '/api/stats' && req.method === 'GET') {
        const rows = db.prepare('SELECT status, COUNT(*) AS count FROM applications GROUP BY status').all();
        const byStatus = Object.fromEntries(STATUSES.map(s => [s, 0]));
        for (const row of rows) byStatus[row.status] = row.count;
        return sendJson(res, 200, { total: Object.values(byStatus).reduce((a, b) => a + b, 0), byStatus });
      }

      if (url.pathname === '/api/applications' && req.method === 'GET') {
        const search = (url.searchParams.get('search') || '').trim();
        const status = (url.searchParams.get('status') || '').trim();
        const clauses = [];
        const params = [];
        if (search) {
          clauses.push('(company LIKE ? OR role LIKE ? OR location LIKE ?)');
          params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }
        if (status) {
          if (!STATUSES.includes(status)) return sendJson(res, 400, { errors: ['Invalid status filter'] });
          clauses.push('status = ?');
          params.push(status);
        }
        const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
        const rows = db.prepare(`SELECT * FROM applications ${where} ORDER BY created_at DESC, id DESC`).all(...params);
        return sendJson(res, 200, { applications: rows });
      }

      if (url.pathname === '/api/applications' && req.method === 'POST') {
        const { value, errors } = validateApplication(await readJson(req));
        if (errors.length) return sendJson(res, 400, { errors });
        const result = db.prepare(`INSERT INTO applications
          (company, role, location, status, applied_date, notes) VALUES (?, ?, ?, ?, ?, ?)`)
          .run(value.company, value.role, value.location, value.status, value.applied_date, value.notes);
        const created = db.prepare('SELECT * FROM applications WHERE id = ?').get(result.lastInsertRowid);
        return sendJson(res, 201, { application: created });
      }

      const match = url.pathname.match(/^\/api\/applications\/(\d+)$/);
      if (match && req.method === 'PATCH') {
        const id = Number(match[1]);
        const existing = db.prepare('SELECT * FROM applications WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { errors: ['Application not found'] });
        const { value, errors } = validateApplication(await readJson(req), true);
        if (errors.length) return sendJson(res, 400, { errors });
        const fields = Object.keys(value);
        if (!fields.length) return sendJson(res, 400, { errors: ['No fields to update'] });
        const assignments = fields.map(f => `${f} = ?`).join(', ');
        db.prepare(`UPDATE applications SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
          .run(...fields.map(f => value[f]), id);
        return sendJson(res, 200, { application: db.prepare('SELECT * FROM applications WHERE id = ?').get(id) });
      }

      if (match && req.method === 'DELETE') {
        const result = db.prepare('DELETE FROM applications WHERE id = ?').run(Number(match[1]));
        if (!result.changes) return sendJson(res, 404, { errors: ['Application not found'] });
        res.writeHead(204); return res.end();
      }

      if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { errors: ['Not found'] });

      const requested = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      const filePath = path.normalize(path.join(publicDir, requested));
      if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
      return fs.createReadStream(filePath).pipe(res);
    } catch (error) {
      return sendJson(res, 400, { errors: [error.message] });
    }
  });
}

if (require.main === module) {
  const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'applications.db');
  const db = openDatabase(dbPath);
  seedIfEmpty(db);
  const port = Number(process.env.PORT || 3000);
  createServer(db).listen(port, () => console.log(`Job Application Tracker: http://localhost:${port}`));
}

module.exports = { createServer };

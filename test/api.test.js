const assert = require('node:assert/strict');
const test = require('node:test');
const { openDatabase } = require('../src/db');
const { createServer } = require('../src/server');

async function withServer(fn) {
  const db = openDatabase(':memory:');
  const server = createServer(db);
  await new Promise(resolve => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
}

test('CRUD, filtering, validation, and stats', async () => {
  await withServer(async base => {
    let response = await fetch(`${base}/api/applications`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company: 'Example Health', role: 'Junior Developer', location: 'Toronto', status: 'Applied', applied_date: '2026-12-20' })
    });
    assert.equal(response.status, 201);
    const created = (await response.json()).application;
    assert.equal(created.company, 'Example Health');

    response = await fetch(`${base}/api/applications`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company: '', role: '', status: 'Unknown' })
    });
    assert.equal(response.status, 400);

    response = await fetch(`${base}/api/applications?search=health&status=Applied`);
    assert.equal((await response.json()).applications.length, 1);

    response = await fetch(`${base}/api/applications/${created.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Interview' })
    });
    assert.equal((await response.json()).application.status, 'Interview');

    response = await fetch(`${base}/api/stats`);
    assert.deepEqual(await response.json(), {
      total: 1,
      byStatus: { Saved: 0, Applied: 0, Interview: 1, Offer: 0, Rejected: 0 }
    });

    response = await fetch(`${base}/api/applications/${created.id}`, { method: 'DELETE' });
    assert.equal(response.status, 204);
  });
});

import React, { useCallback, useEffect, useState } from 'https://esm.sh/react@18.3.1';
import { createRoot } from 'https://esm.sh/react-dom@18.3.1/client';

const h = React.createElement;
const STATUSES = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];
const emptyForm = { company: '', role: '', location: '', status: 'Applied', applied_date: '', notes: '' };

async function api(path, options = {}) {
  const response = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (response.status === 204) return null;
  const body = await response.json();
  if (!response.ok) throw new Error((body.errors || ['Request failed']).join(', '));
  return body;
}

function App() {
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState({ total: 0, byStatus: {} });
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      const [list, summary] = await Promise.all([
        api(`/api/applications?${params}`),
        api('/api/stats')
      ]);
      setApplications(list.applications);
      setStats(summary);
      setError('');
    } catch (err) { setError(err.message); }
  }, [search, status]);

  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    try {
      await api('/api/applications', { method: 'POST', body: JSON.stringify(form) });
      setForm(emptyForm);
      await load();
    } catch (err) { setError(err.message); }
  }

  async function updateStatus(application, nextStatus) {
    await api(`/api/applications/${application.id}`, {
      method: 'PATCH', body: JSON.stringify({ status: nextStatus })
    });
    await load();
  }

  async function remove(application) {
    if (!window.confirm(`Delete ${application.company} — ${application.role}?`)) return;
    await api(`/api/applications/${application.id}`, { method: 'DELETE' });
    await load();
  }

  const field = (label, name, type = 'text') => h('label', null, label,
    h('input', { type, value: form[name], onChange: e => setForm({ ...form, [name]: e.target.value }) }));

  return h(React.Fragment, null,
    h('h1', null, 'Job Application Tracker'),
    h('p', { className: 'subtitle' }, 'Track applications, statuses, locations, and notes in one dashboard.'),
    error && h('p', { className: 'error' }, error),
    h('section', { className: 'stats' },
      h('div', { className: 'card' }, h('strong', null, stats.total), h('span', null, 'Total')),
      STATUSES.map(s => h('div', { className: 'card', key: s },
        h('strong', null, stats.byStatus[s] || 0), h('span', null, s)))),
    h('form', { onSubmit: submit },
      field('Company', 'company'), field('Role', 'role'), field('Location', 'location'),
      h('label', null, 'Status', h('select', {
        value: form.status, onChange: e => setForm({ ...form, status: e.target.value })
      }, STATUSES.map(s => h('option', { key: s }, s)))),
      field('Applied date', 'applied_date', 'date'), field('Notes', 'notes'),
      h('button', { type: 'submit' }, 'Add application')),
    h('div', { className: 'toolbar' },
      h('input', { placeholder: 'Search company, role, or location', value: search,
        onChange: e => setSearch(e.target.value) }),
      h('select', { value: status, onChange: e => setStatus(e.target.value) },
        h('option', { value: '' }, 'All statuses'), STATUSES.map(s => h('option', { key: s }, s))),
      h('button', { className: 'secondary', onClick: load }, 'Refresh')),
    h('section', { className: 'list' },
      applications.length === 0
        ? h('p', null, 'No applications match the current filters.')
        : applications.map(app => h('article', { className: 'application', key: app.id },
            h('div', null,
              h('h2', null, `${app.role} — ${app.company}`),
              h('p', { className: 'meta' }, [app.location, app.status, app.applied_date].filter(Boolean).join(' • ')),
              app.notes && h('p', { className: 'notes' }, app.notes)),
            h('div', { className: 'actions' },
              h('select', { value: app.status, onChange: e => updateStatus(app, e.target.value) },
                STATUSES.map(s => h('option', { key: s }, s))),
              h('button', { className: 'danger', onClick: () => remove(app) }, 'Delete'))))));
}

createRoot(document.getElementById('root')).render(h(App));

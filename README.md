# Job Application Tracker

A small full-stack portfolio project for tracking job applications by company, role, location, status, applied date, and notes.

## What was built

- React frontend with an add-application form, search, status filter, status dashboard, inline status updates, and delete actions.
- Node.js REST API with validation and JSON error responses.
- SQLite database with a normalized `applications` table, status constraint, and indexes on status/company.
- Automated API tests covering create, validation failure, search/filter, update, stats, and delete.
- Demo seed records are clearly labelled as demo data; they are not real applications.

## Architecture

```text
React frontend (public/app.js)
        | fetch / JSON
Node.js HTTP server (src/server.js)
        | parameterized SQL
SQLite database (data/applications.db)
```

The frontend imports React from a CDN and uses `React.createElement`, so there is no build step. That keeps the project easy to run, but a production version should use a bundler such as Vite, TypeScript, authentication, and a hosted PostgreSQL database.

## Run

Requires Node.js 22.5 or newer for the built-in `node:sqlite` module.

```bash
npm start
```

Open <http://localhost:3000>.

## Test

```bash
npm test
```

## API

- `GET /api/health`
- `GET /api/applications?search=toronto&status=Applied`
- `POST /api/applications`
- `PATCH /api/applications/:id`
- `DELETE /api/applications/:id`
- `GET /api/stats`

## Interview talking points

- Why separate the database, API, and frontend layers?
- How parameterized SQL queries prevent SQL injection.
- How validation is enforced in both the API and database constraint.
- How search and status filters are translated into SQL `WHERE` clauses.
- What would change for production: authentication, TypeScript, Vite, PostgreSQL, migrations, pagination, logging, and deployment.

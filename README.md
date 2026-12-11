# Flowboard

Classic project management app: React + FastAPI + PostgreSQL.

## Features

- Auth (register / login / JWT)
- Workspaces and members (`owner` / `admin` / `member`)
- Projects with auto-created kanban board
- Tasks with assignees, priority, due dates, labels, subtasks, comments
- Drag-and-drop between columns

## Stack

| Layer | Choice |
|-------|--------|
| Frontend | React 19 + Vite + TypeScript + React Router |
| Styling | CSS modules + CSS variables |
| Data fetching | TanStack Query |
| Backend | FastAPI + SQLAlchemy + Alembic |
| Auth | JWT + bcrypt |
| DB | PostgreSQL 16 |

## Quick start

### 1. Database

```bash
docker compose up -d
```

Postgres listens on **localhost:5433** (`flowboard` / `flowboard` / `flowboard`).

### 2. Backend

```bash
cd backend
python3.14 -m venv .venv   # or another 3.10+ interpreter
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python scripts/seed.py
uvicorn app.main:app --reload --port 8000
```

Demo login from seed:

- email: `demo@flowboard.app`
- password: `password123`

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` to the backend.

## API

Base path: `/api/v1`

- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- Workspaces + members under `/workspaces`
- Projects, board, labels under `/workspaces/{id}/projects`
- Tasks, move, comments under `.../tasks`

Interactive docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

## Project layout

```text
flowboard/
  docker-compose.yml
  backend/app/          # FastAPI app
  backend/alembic/      # migrations
  frontend/src/         # React SPA
```

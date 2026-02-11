# GitInsight v0

## Project Overview
A GitInsight-style app where users input a GitHub repo URL, the backend ingests the repository, and users can chat about the codebase with LLM-powered answers.

## Project Structure
```
/frontend   → Next.js app (deployed to Vercel)
/backend    → API server (deployed to Railway)
/shared     → (optional) shared types/utilities
```

## Tech Stack
- **Frontend:** Next.js (Vercel)
- **Backend:** Node.js API server (Railway)
- **Database:** Postgres (Railway)
- **LLM:** OpenAI API

## API Endpoints

### POST /api/ingest
Accepts `{ "repoUrl": "https://github.com/owner/name" }`, clones the repo, walks the filesystem, stores files in Postgres, and returns `{ repoId, owner, name, sha, fileCount }`.

### POST /api/chat
Accepts `{ "repoId": "...", "message": "..." }`, builds context from stored files, sends to LLM, and returns `{ answer, sources }`.

## Database Schema (Postgres)
- **repos** — `repo_id` (PK), `repo_url`, `owner`, `name`, `sha`, `created_at`, `meta` (JSONB)
- **repo_files** — `repo_id` + `path` (composite PK), `content`, `content_hash`

## Key Design Decisions
- `repoId` = hash(repoUrl + sha) — ensures multi-repo correctness
- Shallow clone only (`git clone --depth 1`)
- File ingestion excludes `.git`, `node_modules`, binaries; limits: 200KB per file, 20MB total
- Context builder: directory tree summary first, then file contents, capped by token count
- Prioritize README + core src files in context

## Environment Variables
- `DATABASE_URL` — Postgres connection string
- `OPENAI_API_KEY` — OpenAI API key
- `ALLOWED_ORIGIN` — CORS origin for frontend
- `NEXT_PUBLIC_API_URL` — Backend URL (frontend env)

## Development
Both frontend and backend should run locally during development. No code has been written yet — this is a greenfield project built from the PRD in `.llm/prd.md`.

## MVP Checklist
- [ ] Ingest repo and store per repoId
- [ ] Chat returns sensible answers
- [ ] Multiple repos do not overwrite each other
- [ ] Works in production (Vercel + Railway)

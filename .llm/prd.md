# GitInsight Dupe -- Build Specification

*Last updated: 2026-02-11*

## Goal

Build a GitInsight-style application: - User inputs a GitHub repo URL -
Backend ingests the repository - User chats about the codebase - Backend
answers using an LLM

Deployment: - **Frontend:** Vercel (Next.js) - **Backend + DB:** Railway
(API + Postgres)

------------------------------------------------------------------------

## 1) Repository Structure

    /frontend   → Next.js app (Vercel)
    /backend    → API server (Railway)
    /shared     → (optional) shared types/utilities

Deliverable: Both frontend and backend run locally.

------------------------------------------------------------------------

## 2) API Contract

### POST /api/ingest

Request:

``` json
{ "repoUrl": "https://github.com/owner/name" }
```

Response:

``` json
{
  "repoId": "...",
  "owner": "...",
  "name": "...",
  "sha": "...",
  "fileCount": 123
}
```

### POST /api/chat

Request:

``` json
{
  "repoId": "...",
  "message": "Where is authentication implemented?"
}
```

Response:

``` json
{
  "answer": "...",
  "sources": [{"path":"src/auth.ts","score":0.82}]
}
```

------------------------------------------------------------------------

## 3) Database Schema (Postgres on Railway)

### Table: repos

-   repo_id TEXT PRIMARY KEY
-   repo_url TEXT
-   owner TEXT
-   name TEXT
-   sha TEXT
-   created_at TIMESTAMP
-   meta JSONB

### Table: repo_files (v0 full-context storage)

-   repo_id TEXT
-   path TEXT
-   content TEXT
-   content_hash TEXT
-   PRIMARY KEY (repo_id, path)

------------------------------------------------------------------------

## 4) Ingestion Flow

1.  Validate repo URL

2.  Clone repository:

        git clone --depth 1 <repoUrl> <tmpDir>

3.  Get commit SHA:

        git rev-parse HEAD

4.  Walk filesystem:

    -   Exclude `.git`, `node_modules`, binaries
    -   Limit file size (e.g., 200KB)
    -   Limit total bytes (e.g., 20MB)

5.  Save files into DB

6.  Compute repoId = hash(repoUrl + sha)

Deliverable: `/api/ingest` works end-to-end.

------------------------------------------------------------------------

## 5) Context Builder (v0)

Context format:

-   Directory tree summary first
-   Then:

```{=html}
<!-- -->
```
    File: <path>
    <content>

    ---

Guardrails: - Cap total token/character count - Prioritize README + core
src files

Deliverable: `build_context(repoId)` returns string.

------------------------------------------------------------------------

## 6) LLM Chat Pipeline

Prompt structure:

System: "You are a codebase assistant. Cite file paths when possible."

User: - Repository context - User question

Return structured JSON response.

Deliverable: `/api/chat` returns real model answer.

------------------------------------------------------------------------

## 7) Frontend Requirements

UI must include: - Repo URL input - Ingest button - Ingest status (sha,
file count) - Chat window - Message input - Store repoId in state

Deliverable: Full working browser flow.

------------------------------------------------------------------------

## 8) Deployment

### Railway

-   Deploy backend
-   Add Postgres
-   Set env vars:
    -   DATABASE_URL
    -   LLM_API_KEY
    -   ALLOWED_ORIGIN

### Vercel

-   Deploy frontend
-   Set:
    -   NEXT_PUBLIC_API_URL

Deliverable: Production URLs functional.

------------------------------------------------------------------------

## 9) Upgrade Path (Beyond MVP)

### Multi-repo correctness

-   Never overwrite context
-   Key by repoId (URL + SHA)

### RAG v1

1.  Chunk files (\~500--1000 tokens)
2.  Embed chunks
3.  Retrieve top-k per query
4.  Send only relevant chunks to LLM

### Production polish

-   Rate limiting
-   Caching by SHA
-   Show file citations
-   Support private repos (optional)

------------------------------------------------------------------------

## MVP Completion Checklist

-   [ ] Ingest repo and store per repoId
-   [ ] Chat returns sensible answers
-   [ ] Multiple repos do not overwrite each other
-   [ ] Works in production (Vercel + Railway)
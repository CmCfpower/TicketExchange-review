# TicketExchange Review Snapshot

This repository is a public-safe review snapshot of the TicketExchange MVP codebase.

Included:

- Backend: NestJS API
- Frontend: React + Vite app
- OpenAPI contract
- Local Docker Compose stack
- Simulation scripts and mock payment service

Not included:

- Internal strategy, market, OKR, and operations documents
- Local Claude/Codex agent configuration
- Private knowledge-base references
- Git history from the private working repository
- Production infrastructure configuration

## Local Run

```powershell
docker compose up --build
```

The local compose file uses example-only credentials from `backend/.env.docker.example`.
Do not reuse those values outside local review.

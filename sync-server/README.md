# Boser Gym sync service

A single-file Bun service (deployed as a Railway Function) with a Postgres database.
It stores one JSON document per sync key and never stores the key itself, only its SHA-256 hash.

Environment variables:

- `DATABASE_URL` - Postgres connection string
- `ALLOWED_ORIGINS` - comma-separated origins allowed to call it (default `https://cboser.github.io`)
- `MAX_VAULTS` - how many sync keys may ever be registered (default `1`)

Endpoints (all need `Authorization: Bearer <sync key>` except `/health`):

- `POST /v1/vault` - register this key (first device). Refused once `MAX_VAULTS` keys exist.
- `GET /v1/vault` - read `{ version, data }`
- `PUT /v1/vault` - write `{ baseVersion, data }`; answers 409 with the current copy if another device saved first

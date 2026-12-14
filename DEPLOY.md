# Deploy PlantDB

Run Docker Compose from the repository root. The frontend serves the React app and proxies `/api/` and `/uploads/` to the backend on the Compose network. PostgreSQL runs at the endpoint configured in the root `.env`. It needs the PlantDB schema and data before the first startup.

## Start the web app

Keep the root `.env` on the deployment host. The backend reads `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, and the existing JWT settings from this file. `DB_HOST` must be reachable from the backend container. For a PostgreSQL endpoint with a trusted TLS certificate, set `DB_SSL=true`. Provide the database CA with `NODE_EXTRA_CA_CERTS` if the endpoint uses a private CA.

```sh
docker compose config --services
docker compose up -d --build
docker compose ps
```

Open `http://localhost` or the deployment host's address. Set `HTTP_PORT` in `.env` to change the published port. Verify backend readiness at `/api/public/health` on the same address. The backend authenticates with PostgreSQL on startup and serves the existing schema without running a migration or seed.

## English plant data

For a newly configured database, load the bilingual botanical glossary and the source-verified English common names after starting the backend.

```sh
docker compose exec -T backend node scripts/seed-english-terms.js
```

From the local `backend-web` directory, run `npm run seed:english` to use the root `.env`. The seed inserts glossary entries and fills missing English common names for the exact scientific names in the script. Running it again preserves existing names and glossary edits.

## Existing book scans

The book scans are stored in `backend-web/uploads.zip` and tracked with Git LFS. Keep this archive in the repository until the scans have been migrated to a free S3 bucket and verified in PlantDB.

On the deployment host, run `git lfs pull --include="backend-web/uploads.zip"` and extract the archive into `backend-web`. It contains the `uploads/` directory used by records with `/uploads/` URLs. The default Docker volume starts empty.

Set `PLANT_UPLOADS_DIR=./backend-web/uploads` in `.env` and recreate the backend with `docker compose up -d backend`. The container runs as UID 1000. The mounted files must be readable, and the directory must allow that user to create `images/` if it is absent.

PlantDB serves a WebP preview up to 240 × 330 pixels for mounted book scans. Opening the preview loads the full-resolution scan for reading.

## Remote catalog images

Keep outbound HTTP and HTTPS available from the backend container to public image providers. PlantDB uses provider thumbnails when available. Other registered catalog images are resized to WebP by the backend and cached in memory for up to 24 hours. The first uncached preview depends on the original host's response time. Browsers can cache the resized response for one day.

## Run the source locally

Use Node.js 22 or later. In `backend-web`, run `npm ci` and `npm run dev` to use the same root `.env`. In a second terminal in `frontend-web`, run `npm ci` and `npm run dev`. Vite proxies API and media requests to port 3000.

# RiskApp

RiskApp is a full-stack Enterprise Risk Management (ERM) application with:
- A React frontend
- A NestJS API
- A PostgreSQL database
- A Docker deployment path for Synology NAS

## What Changed For Deployment

This repository is now prepared for container deployment:
- The frontend no longer hard-codes `localhost:3000`
- The frontend is served by Nginx
- Nginx proxies `/api/*` to the NestJS backend
- The API can auto-create the `erm` schema and core tables on first startup
- A Synology-ready Docker Compose file is included at [infra/docker-compose.synology.yml](/c:/dev/risk-app/infra/docker-compose.synology.yml)
- A starter environment file is included at [infra/.env.example](/c:/dev/risk-app/infra/.env.example)

## Deployment Files

- [api/Dockerfile](/c:/dev/risk-app/api/Dockerfile)
- [web/Dockerfile](/c:/dev/risk-app/web/Dockerfile)
- [web/nginx.conf](/c:/dev/risk-app/web/nginx.conf)
- [infra/docker-compose.synology.yml](/c:/dev/risk-app/infra/docker-compose.synology.yml)
- [infra/.env.example](/c:/dev/risk-app/infra/.env.example)

## Synology Deployment Guide

These steps assume:
- Your NAS is a Synology DS920+
- Container Manager is installed on the NAS
- You want the app accessible on your local network
- You are okay building the Docker images directly on the NAS

### 1. Prepare the project folder on your computer

1. Keep the full project folder structure intact.
2. Go to [infra/.env.example](/c:/dev/risk-app/infra/.env.example).
3. Make a copy named `infra/.env`.
4. Edit `infra/.env` and set real values.

Recommended minimum changes:
- `POSTGRES_PASSWORD`
- `AUTH_TOKEN_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

Example:

```env
POSTGRES_DB=riskapp
POSTGRES_USER=postgres
POSTGRES_PASSWORD=use-a-strong-database-password
POSTGRES_DATA_DIR=./data/postgres
AUTH_TOKEN_SECRET=use-a-long-random-secret-value
ADMIN_EMAIL=admin@yourdomain.local
ADMIN_PASSWORD=use-a-strong-admin-password
ADMIN_NAME=Risk Administrator
TOKEN_TTL_SECONDS=43200
API_PORT=3000
WEB_PORT=8080
CORS_ORIGIN=*
```

Notes:
- `WEB_PORT=8080` means the app will open at `http://YOUR-NAS-IP:8080`
- `API_PORT=3000` exposes the backend separately, which is useful for testing
- `POSTGRES_DATA_DIR=./data/postgres` stores your database inside the `infra/data/postgres` folder

### 2. Copy the project to the NAS

You can do this with File Station or a network share.

Recommended destination:
- Create a shared folder such as `docker`
- Copy the entire `risk-app` folder into it

Example final path on the NAS:
- `/volume1/docker/risk-app`

Important:
- Copy the whole repository, not just `infra`
- The compose file uses `../api` and `../web`, so those folders must stay next to `infra`

### 3. Open Container Manager

1. Sign into DSM.
2. Open `Container Manager`.
3. Go to `Project`.
4. Click `Create`.
5. Choose `Create project from existing docker-compose.yml`.

### 4. Point Synology to the compose file

1. Project name: `riskapp`
2. Path to compose file: select [infra/docker-compose.synology.yml](/c:/dev/risk-app/infra/docker-compose.synology.yml) from the copied NAS folder
3. Working directory: use the `infra` folder that contains the compose file
4. Confirm the file path points to the copied NAS location, not your Windows drive

If Synology asks for an environment file, use:
- `infra/.env`

If it does not ask, that is fine as long as the `.env` file is in the same `infra` folder as the compose file.

### 5. Build and start the containers

1. Continue through the wizard.
2. Let Synology build the images.
3. Wait for all three containers to appear:
- `riskapp-postgres`
- `riskapp-api`
- `riskapp-web`

First build can take several minutes on a DS920+.

### 6. Verify the containers are healthy

In Container Manager:
1. Open `Container`.
2. Check that all containers are `Running`.
3. If one is not running, open it and check `Log`.

Expected behavior on first startup:
- Postgres starts
- API connects to Postgres
- API creates the `erm` schema and tables automatically if they do not exist
- API seeds the admin user if it does not exist
- Web container starts and serves the React app

### 7. Open the application

From another device on the same network, open:

```text
http://YOUR-NAS-IP:8080
```

Example:

```text
http://192.168.1.50:8080
```

Sign in with the credentials from `infra/.env`:
- Email: value of `ADMIN_EMAIL`
- Password: value of `ADMIN_PASSWORD`

### 8. Optional: test the API directly

You can also test the backend at:

```text
http://YOUR-NAS-IP:3000/auth/me
```

You should expect `401 Unauthorized` in a browser without a token. That still proves the API is running.

## Updating the App Later

When you change the code later:
1. Copy the updated project files to the NAS
2. Keep your existing `infra/.env`
3. In Container Manager, open the `riskapp` project
4. Rebuild and restart the project

Your database data should remain because it is stored in the mapped Postgres data folder.

## Common Problems

### The web page does not load
- Confirm `riskapp-web` is running
- Confirm `WEB_PORT` is not already used by another app on the NAS
- Try another port such as `8081`, then redeploy

### The login page loads but sign-in fails
- Check the `riskapp-api` logs
- Confirm `AUTH_TOKEN_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are set in `infra/.env`
- Remember that the admin user is only auto-created if that email does not already exist in the database

### The API container exits on startup
- Most likely `DATABASE_URL`-related values are wrong through the compose env values
- Check `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` in `infra/.env`
- Check that the `riskapp-postgres` container is running

### The project builds but the frontend cannot talk to the backend
- Keep `VITE_API_BASE_URL` as `/api` in the compose build args
- Keep the Nginx config file unchanged unless you know you want a different reverse proxy layout

## Local Development

For local development, the original simple database compose file is still available at [infra/docker-compose.yml](/c:/dev/risk-app/infra/docker-compose.yml).

Local frontend and backend development still use:
- Frontend dev server: `http://localhost:5173`
- API: `http://localhost:3000`

Because the frontend now supports `VITE_API_BASE_URL`, local production-style builds and NAS builds can use `/api` safely.

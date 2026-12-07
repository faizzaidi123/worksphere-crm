# WorkSphere — Vercel Full-Stack & Production Deployment Guide

WorkSphere is pre-configured so that **both the React Frontend (`apps/web`) and the Express + MongoDB Backend (`apps/api`) deploy directly to Vercel**.

---

## Option A (Recommended): Deploy Both Frontend & Backend in 1 Vercel Project

Because the repository root includes [vercel.json](../../vercel.json) and the serverless function entrypoint [api/index.js](../../api/index.js), importing the root repository into Vercel deploys:
- **Frontend SPA (`apps/web/dist`)** at `/`
- **Backend REST API (`/api/v1/*`)** as a Vercel Node.js Serverless Function at `/api/index.js`

This keeps the frontend and backend on the **same `.vercel.app` domain**, which means `HttpOnly`, `SameSite=Lax`, `Secure` refresh-token cookies and Double-Submit CSRF cookies work natively with zero cross-domain cookie issues!

### Steps:
1. Push this repository to GitHub / GitLab / Bitbucket.
2. Go to **Vercel Dashboard → Add New → Project** and import your repository.
3. Keep **Root Directory** as `./` (the repository root). Vercel will automatically detect [vercel.json](../../vercel.json):
   - **Install Command**: `npm install`
   - **Build Command**: `npm run vercel-build`
   - **Output Directory**: `apps/web/dist`
4. Add the following **Environment Variables** in Vercel Project Settings:
   ```env
   NODE_ENV=production
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/worksphere?retryWrites=true&w=majority
   USE_EMBEDDED_MONGO=false
   AUTO_SEED_DEMO=true
   JWT_ACCESS_SECRET=replace-with-a-strong-32-character-secret-key
   JWT_REFRESH_SECRET=replace-with-a-strong-32-character-refresh-key
   COOKIE_SECURE=true
   ```
5. Click **Deploy**.
   - Once deployed, `https://<your-project>.vercel.app` serves the WorkSphere Frontend and `https://<your-project>.vercel.app/api/v1/health` & `https://<your-project>.vercel.app/api/v1/docs` serve the Backend API and Swagger UI!

---

## Option B: Deploy Frontend and Backend as Two Separate Vercel Projects

If you prefer two separate Vercel projects from the same monorepo:

1. **Backend Vercel Project**:
   - Set **Root Directory** to `apps/api` (uses [apps/api/vercel.json](../../apps/api/vercel.json) and [apps/api/api/index.js](../../apps/api/api/index.js)).
   - Set Environment Variables: `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS=https://<your-frontend>.vercel.app`.
2. **Frontend Vercel Project**:
   - Set **Root Directory** to `apps/web` (uses [apps/web/vercel.json](../../apps/web/vercel.json)).
   - Set Environment Variable: `VITE_API_URL=https://<your-backend>.vercel.app/api/v1`.

---

## Local & Containerized Deployment (Docker Compose)

To run the full stack in Docker (`MongoDB 7.0`, `Redis 7.2`, `WorkSphere API`, and `Nginx + React Web Frontend`):

```bash
docker compose up --build -d
```

- **Frontend Application**: `http://localhost:8080`
- **Backend REST API**: `http://localhost:4000/api/v1`
- **Swagger OpenAPI Docs**: `http://localhost:4000/api/v1/docs`

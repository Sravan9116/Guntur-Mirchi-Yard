# Supabase Migration & Connection Setup Guide

## Context
This project previously targeted a local PostgreSQL database managed via DBeaver on another laptop (`localhost:5432`, database `postgres` / `Mirchi`, table `users`).

The backend (`src/config/supabase.js`, `src/config/db.js`, `src/models/UserModel.js`, `src/repositories/UserRepository.js`) is now prepared for **Supabase PostgreSQL** using safe environment-variable placeholders, while keeping a **non-destructive local mock mode** (`DB_MODE=mock`) for offline/local verification.

---

## 1. Exact Supabase Information Needed to Finish Connection
Collect these values from your **Supabase Dashboard** (`Project Settings -> API` and `Project Settings -> Database`):

1. **Supabase Project URL (`SUPABASE_URL`)**
   - Example format: `https://<project-ref>.supabase.co`
2. **Supabase Anon / Publishable Key (`SUPABASE_ANON_KEY`)**
   - Needed if frontend or Supabase JS client integrations are added later.
3. **Supabase Service Role Key (`SUPABASE_SERVICE_ROLE_KEY`)** *(backend-only, optional)*
   - Required only if server-side code later uses Supabase Admin REST APIs instead of direct PostgreSQL via Sequelize/pg. Never put this in `public/`.
4. **Supabase PostgreSQL Connection URI (`SUPABASE_DB_URL` or `DATABASE_URL`)**
   - Direct URI format:
     `postgresql://postgres:<DB_PASSWORD>@db.<project-ref>.supabase.co:5432/postgres`
   - Or Pooler URI format (recommended on IPv4-only networks / Node servers):
     `postgresql://postgres.<project-ref>:<DB_PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres`
5. **Target Region & Pooler Mode (`Session` vs `Transaction`)**
   - Sequelize works best with **Session mode pooler (port `5432`)** or direct PostgreSQL connection (`5432`) with SSL enabled (`DB_SSL=true`).
6. **Target Database Schema (`DB_SCHEMA`)**
   - Default in Supabase is `public` (or `Mirchi` if you create a dedicated schema; note `archive/reference-snippets/Untitled-1.txt` mentioned `Mirchi` schema).
7. **JWT Secret (`JWT_SECRET`)**
   - Backend signing secret for `/api/users/login` tokens.

---

## 2. Target Database Schema (PostgreSQL / Supabase SQL Editor)
Run the following SQL manually in **Supabase Dashboard -> SQL Editor** (or via DBeaver connected to your Supabase URI) when ready to provision the database:

```sql
CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  userid INTEGER UNIQUE NOT NULL,
  username VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(32),
  phone_code VARCHAR(16),
  user_type VARCHAR(32),
  profile_pic TEXT
);
```

> **Note:** An earlier draft model (`archive/legacy-public/src/models/TEXT.js`) used a `UUID` primary key and `created_at` column without `userid`. The active application routes (`/api/users/check-user`, `Farmer.html`, `login.js`, `Register Form.html`, `src/models/UserModel.js`) require numeric `userid`, `username`, `password`, `email`, `phone`, `phone_code`, `user_type`, and `profile_pic`.

---

## 3. Manual Steps to Connect When Ready
1. Copy `.env.example` to `.env` (or update your local `.env` manually — never commit `.env` to Git; also rotate/clean any secrets previously committed in Git history).
2. Set:
   - `DB_MODE=supabase`
   - `SUPABASE_DB_URL=<your-supabase-postgres-uri>`
   - `SUPABASE_URL=<your-supabase-project-url>`
   - `SUPABASE_ANON_KEY=<your-supabase-anon-key>`
   - `DB_SSL=true`
   - `JWT_SECRET=<your-strong-secret>`
3. Provision the `users` table in Supabase SQL Editor.
4. *(Optional)* Export existing rows from the old laptop's DBeaver PostgreSQL instance as SQL/CSV and import into Supabase `public.users`.
5. Start the server (`npm start`) and verify `GET /api/supabase/status` reports `"mode": "supabase"` and `databaseUrl: true`.

---

## 4. Security Notes for Legacy Files
- `.env` was previously tracked in Git in this repository and should be removed from Git tracking and rotated before production deployment.
- Legacy file `src/config/Database.js` (and archived copies) contained a hardcoded PostgreSQL password; active code now uses `src/config/db.js` + `src/config/supabase.js` instead.
- Legacy weather scripts (`public/scripts/script.js` and `public/scripts/Main page weather script.js`) contain hardcoded client-side API keys and should be moved to backend proxy endpoints or rotated keys before publishing.

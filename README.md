# Keyhaven Estates — Real Estate Management Platform

Project 01 of a 10-website full-stack portfolio. A premium real estate platform with verified
listings, buy/rent/sell flows, user accounts, favorites, agent inquiries, and a complete admin
dashboard — running entirely on **free** services (Cloudflare Pages + Workers + D1 free tiers).
No paid APIs, no credit card, no paid templates.

> Status: **live on free Cloudflare tiers.**
> - Website: https://keyhaven-estates.pages.dev
> - API: https://keyhaven-api.aq043518.workers.dev/api/health
> - Repository: https://github.com/ameerqasim615/keyhaven-estates-real-estate

## Demo accounts (seed data, local/demo only)

| Role  | Email                  | Password   |
|-------|------------------------|------------|
| Admin | admin@keyhaven.demo    | Admin@123  |
| Agent | agent@keyhaven.demo    | Agent@123  |
| User  | demo@keyhaven.demo     | Demo@123   |

Change these before any real deployment.

## Architecture

```
Browser (React SPA, Cloudflare Pages)
        │  fetch /api/*  (Bearer JWT)
        ▼
Cloudflare Worker (Hono, TypeScript REST API)
        │  parameterized SQL only
        ▼
Cloudflare D1 (SQLite) — users, properties, images, features,
                         favorites, inquiries, activity_log
```

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide icons, React Router.
- **Backend:** Cloudflare Workers + Hono. REST endpoints under `/api/*`.
- **Database:** Cloudflare D1 (SQLite) with versioned migrations and seed data.
- **Auth:** PBKDF2-SHA256 password hashing (100k iterations, per-user salt, WebCrypto),
  HMAC-SHA256 signed JWTs, role-based access control (`admin` / `agent` / `user`),
  server-side authorization on every protected endpoint, input validation, rate limiting on
  auth/inquiry endpoints, security headers. localStorage holds only the auth token — never data.
- **Images:** royalty-free Unsplash direct URLs with graceful fallback.

## Folder structure

```
project-01-real-estate/
├── frontend/                  # React + TypeScript + Vite + Tailwind
│   ├── src/
│   │   ├── components/        # Navbar/Footer, PropertyCard, PropertyForm, UI kit
│   │   ├── context/           # Auth + toast provider
│   │   ├── lib/               # API client, types, price formatting
│   │   └── pages/             # Home, Properties, PropertyDetail, Sell,
│   │                          # Login/Register, Dashboard, Admin
│   ├── index.html             # SEO + Open Graph meta
│   └── vite.config.ts         # /api proxy to local Worker
├── worker/                    # Cloudflare Worker API (Hono)
│   ├── src/index.ts           # All REST endpoints, auth, RBAC
│   └── wrangler.toml          # Worker + D1 binding config
├── migrations/0001_init.sql   # Database schema (tables, FKs, indexes)
├── db/seed.sql                # Demo users, 12 properties, images, inquiries
├── evidence/                  # Verification screenshots
├── .env.example / worker/.dev.vars.example
└── package.json               # Convenience scripts
```

## Run locally (no Cloudflare account needed)

Requires Node.js 18+.

```bash
# 1. Install dependencies
cd worker && npm install
cd ../frontend && npm install
cd ..

# 2. Create the local D1 database and seed demo data
npm run db:migrate:local
npm run db:seed:local

# 3. Start the API (terminal 1) — http://127.0.0.1:8787
npm run dev:api

# 4. Start the frontend (terminal 2) — http://127.0.0.1:5173
npm run dev:web
```

Open http://127.0.0.1:5173 and log in with a demo account above.
Local D1 data lives in `worker/.wrangler/state/` (git-ignored).

## Features

**Public**
- Premium homepage with Buy/Rent search, live stats, featured listings, city explorer
- Advanced search: keyword, city, listing type, property type, price range, bedrooms
- Sorting (newest, price, bedrooms, area) and pagination, all in the URL
- Property detail pages with photo gallery, features, agent card, similar homes
- Contact-agent inquiry form (stored in the database)

**Registered users**
- Register / login / logout with secure hashing and JWT sessions
- Submit a property for sale or rent (starts as *pending* until admin approval)
- Save favorites, edit/delete own listings, track inquiries — personal dashboard

**Admin**
- Overview statistics from the real database + recent activity log
- Approve / reject / mark sold-rented, full property CRUD (create/edit/delete with confirmation)
- User management: search, role changes, activate/deactivate, delete
- Inquiry management: search, filter, status workflow, delete
- Searchable, paginated tables; responsive sidebar layout

## API summary

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` · `/api/auth/logout` | Public / user |
| GET | `/api/auth/me` | User |
| GET | `/api/properties` (search/filter/sort/pagination) | Public |
| GET | `/api/properties/:slug` | Public (approved only) |
| POST/PUT/DELETE | `/api/properties[/:id]` | User (own) / Admin |
| POST | `/api/favorites/:id` (toggle) | User |
| GET | `/api/me/properties` · `/api/me/favorites` · `/api/me/inquiries` | User |
| POST | `/api/inquiries` | Public |
| GET | `/api/admin/stats` · `/api/admin/properties` · `/api/admin/users` · `/api/admin/inquiries` | Admin |
| PATCH/DELETE | `/api/admin/properties/:id/status`, `/api/admin/users/:id`, `/api/admin/inquiries/:id` | Admin |

## Deploy free on Cloudflare (Pages + Workers + D1)

All steps use the free tier; no credit card is required for Pages/Workers/D1 free plans.

1. Create a free account at https://dash.cloudflare.com and install Wrangler: `npm i -g wrangler`, then `wrangler login`.
2. Create the database: `cd worker && npx wrangler d1 create keyhaven-db`.
   Copy the printed `database_id` into `worker/wrangler.toml` (replacing the all-zeros placeholder).
3. Apply schema + seed to the remote DB:
   `npx wrangler d1 migrations apply keyhaven-db --remote`
   `npx wrangler d1 execute keyhaven-db --remote --file=../db/seed.sql`
4. Set a strong JWT secret: `npx wrangler secret put JWT_SECRET`
   (and remove the dev `JWT_SECRET` from `[vars]` in `wrangler.toml`).
5. Deploy the API: `npx wrangler deploy` → note the `https://keyhaven-api.<you>.workers.dev` URL.
6. Build the frontend pointing at the API:
   `cd ../frontend && VITE_API_URL=https://keyhaven-api.<you>.workers.dev npm run build`
7. Deploy to Pages: `npx wrangler pages deploy dist --project-name keyhaven-estates`
   (or connect the GitHub repo in the Pages dashboard with build command `npm run build`,
   output `dist`, root directory `frontend`, and the `VITE_API_URL` environment variable).
8. SPA routing: Pages serves `index.html` for unknown paths automatically for single-page apps
   when using the dashboard Git integration; for direct uploads add a `_redirects` file with
   `/* /index.html 200` to `frontend/public/` before building if deep links 404.
9. Change the demo account passwords immediately after first login.

## Verification performed

- TypeScript typecheck (frontend + worker) and production build: pass.
- Local D1 migrations + seed applied via Wrangler: pass (12 properties, 3 demo users).
- 38 automated API checks against the local Worker: health, search/filter/sort/pagination,
  detail + gallery + similar, register/login/logout, duplicate-email and validation errors,
  protected-route 401, non-admin 403 on admin endpoints, favorite toggle, pending submission
  hidden from public, admin approve → public, admin update/delete, non-owner edit blocked,
  inquiry create + admin status workflow, user search. All passed.
- Browser screenshots (desktop 1440px, mobile 390px): home, listings, detail, admin overview —
  no horizontal overflow; admin login flow lands on `/admin`.
- Note: in the build sandbox, external Unsplash images were blocked by the network proxy, so
  screenshots show the graceful placeholder background; the image URLs themselves return HTTP 200
  and load normally in a regular browser.

## Known limitations (honest list)

- Photo upload is by URL (no file storage) to stay 100% free without extra services;
  Cloudflare R2 free tier could be added later.
- No email sending (no free transactional email wired); inquiries are stored and managed in admin.
- JWTs are stateless (7-day expiry); logout clears the client token but does not revoke server-side.
- Rate limiting is per-isolate in-memory — adequate for a demo, not a distributed limiter.

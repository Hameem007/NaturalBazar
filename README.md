# Natural Bazar — full store (Parts 1–8)

## Live

| | Link |
|---|---|
| Storefront | https://natural-bazar.vercel.app |
| Admin panel | https://natural-bazar.vercel.app/admin |
| API | https://natural-bazar-api.onrender.com |
| API docs | https://natural-bazar-api.onrender.com/docs |

Storefront is hosted on Vercel, the API and Postgres database on Render (`render.yaml`).
The free Render plan sleeps after 15 minutes idle, so the first visit after that can take ~30 seconds.

A Bangladesh natural-food e-commerce store built from the frontend architecture
audit in `../your_files/ghorerbazar-architecture/` (`architecture.md`,
`build-parts.md`). Same layout, colours, components and business rules as the
reference store; **original demo brand, copy and artwork** — no third-party
photos, logo or text. Replace the brand and images with your own before launch.

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 15.5 (App Router) + TypeScript + Tailwind CSS 4, Inter + Hind Siliguri |
| Backend | **Python 3.12, FastAPI + SQLAlchemy 2 + Pydantic + Alembic** |
| Database | SQLite by default (runs anywhere), PostgreSQL in production |
| Auth | JWT (HS256), PBKDF2 password hashing, mobile OTP, Google-ready |

```
natural-bazar/
  frontend/   Next.js store + admin UI     (http://localhost:3000)
  backend/    FastAPI API                  (http://localhost:8000, docs at /docs)
  CONTRACT.md API contract between them
  MORNING_REPORT.md  what was built, verified, and what you must configure
```

## Run it (two terminals)

**1. Backend**
```bash
cd backend
python3 -m venv .venv            # already created here
.venv/bin/pip install -r requirements.txt
cp .env.example .env             # set a real JWT_SECRET
.venv/bin/python -m app.seed     # 90 products, 10 combos, 87 settings, demo users
.venv/bin/uvicorn app.main:app --reload --port 8000
```
API docs: http://localhost:8000/docs · Health: http://localhost:8000/api/health

**2. Frontend**
```bash
cd frontend
npm install
cp .env.example .env.local       # NEXT_PUBLIC_API_URL=http://localhost:8000/api
npm run dev                      # or: npm run build && npm run start
```
Open http://localhost:3000

If the backend is down, catalog **reads** fall back to the bundled seed data so
the storefront still renders; orders, auth and admin need the API and say so clearly.

## Demo accounts — change immediately

| Role | Email | Password |
|---|---|---|
| Admin | `admin@naturalbazar.demo` | `Admin1234!` |
| Customer | `customer@naturalbazar.demo` | `Customer1234!` |

Admin: http://localhost:3000/admin · Coupons: `WELCOME10`, `FREEDEL`

## Settings — set up OTP and payments later, no code changes

Everything below is in **Admin → Settings** (stored in the backend `settings`
table, 87 keys in 12 groups). Secrets are masked in the admin UI and are
**never** returned by the public settings endpoint.

### OTP (Admin → Settings → OTP)
Works today in **demo mode**: no SMS is sent, the code is shown on the login
screen / server log (only while `DEBUG=true`). To go live:
1. `provider`: `demo` → `local_bd_sms` / `custom` / `twilio`
2. Fill `api_key`, `api_secret`, `sender_id` (your approved masking/non-masking ID), `base_url`
3. Check `otp_length` (6), `expiry_minutes` (5), `template` (must contain `{code}`)
4. Set `DEBUG=false` in `backend/.env` — **important**, otherwise codes can be read
`local_bd_sms`/`custom` do a real HTTP POST to your provider; Twilio is a marked
stub in `backend/app/providers.py` (one function to finish with your account).

### Cash on Delivery (Settings → Payment: COD)
Already working end to end. Toggle enabled, edit the customer instructions.

### bKash (Settings → Payment: bKash)
**Manual mode works today**: set `merchant_number` (currently a placeholder
01700000000), account type and instructions. Customer pays 50/75/full advance,
enters TrxID + payer phone; you verify and record payment in Admin → Orders.
For the **bKash API** later: `mode=api`, fill `app_key`, `app_secret`, `username`,
`password`, `sandbox` on for testing. The API call itself is a marked stub in
`providers.py` — it needs your merchant credentials and bKash onboarding.

### Online payment (Settings → Payment: Online)
Default: enabled but **not configured** — orders save as payment-pending with an
honest "configure in settings" message, no money taken. To configure
SSLCommerz: `provider=sslcommerz`, `store_id`, `store_password`, `sandbox`,
success/fail/cancel URLs. IPN seam exists at `POST /api/payments/online/ipn`
(must be publicly reachable). Gateway session creation is a marked stub.

### Other groups
- **Store**: name, phone, WhatsApp, email, address, currency
- **Delivery**: flat ৳70 (or per-district mode), free-delivery threshold/flag rules
- **Advance plans**: 50% / 75% / full toggles and default
- **SMS / Email (SMTP)**: sender, host, port, username, app password
- **Auth**: Google client ID/secret (OAuth flow is settings-ready, not live)
- **Chat / Analytics**: chat on/off + greeting, GA/Meta IDs (IDs only, no snippets)

## Database

SQLite file `backend/natural_bazar.db` by default. Production PostgreSQL:
```bash
# backend/.env
DATABASE_URL=postgresql+psycopg://user:password@host:5432/natural_bazar
.venv/bin/alembic upgrade head
.venv/bin/python -m app.seed
```
30 tables: categories, brands, product groups (size siblings — **no variation
table**, sizes are separate products), products, flags, images, combos, customers,
districts/thanas, carts, coupons, orders, payments, reviews, wishlists, homepage
sections, banners, testimonials, pages, tickets, **settings**, otp_codes.

## Images

Placeholder SVG pack art is generated per category. Every slot has a swappable
path (`products/black-seed-honey-500g.jpg`, `banners/hero-1.jpg`, …) in
`frontend/src/data/images-manifest.json` / `src/lib/images.ts`. Drop real photos
into `frontend/public/` at those paths and flip `USE_PHOTOS` in `src/lib/images.ts`.

## Deployment notes

- Frontend: Vercel or any Node host; set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`
- Backend: any Python host/VPS; `uvicorn app.main:app --host 0.0.0.0 --port 8000` behind HTTPS, Postgres, `DEBUG=false`, strong `JWT_SECRET`, `CORS_ORIGINS` = your domain
- Before launch: change demo passwords, real store details, full district/thana list, real photos/products, OTP provider, payment credentials, backups

## Parts status

1 Foundation ✓ · 2 Shell ✓ · 3 Homepage ✓ · 4 Catalog ✓ · 5 Product/Combo ✓ ·
6 Cart/Checkout ✓ · 7 Auth/Account ✓ · 8 Admin/Settings/SEO ✓
Details and honest gaps: `MORNING_REPORT.md`

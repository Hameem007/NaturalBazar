# Natural Bazar — Python backend

FastAPI + SQLAlchemy 2 + Pydantic, Python 3.12. SQLite by default, PostgreSQL
by changing one env var. Covers all 8 parts: catalog, homepage, search,
product/combo pages, reviews, checkout and payments, auth and account,
admin/CMS, and owner-editable settings. API contract: `../CONTRACT.md`.

## Run it

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env            # optional; defaults work
.venv/bin/python -m app.seed    # catalog, settings, pages, demo users
.venv/bin/uvicorn app.main:app --reload --port 8000
```

API at `http://localhost:8000/api`, interactive docs at `/docs`.
Seed source is `../frontend/src/data/seed.json` (`SEED_PATH` overrides).
Re-running the seed is safe: it upserts by slug and never resets stock,
settings you edited, page copy you edited, or passwords.

## Demo accounts — change immediately

| Role | Email | Password |
|---|---|---|
| Admin | `admin@naturalbazar.demo` | `Admin1234!` |
| Customer | `customer@naturalbazar.demo` | `Customer1234!` |

Demo coupons: `WELCOME10` (10% over ৳1,000, max ৳300), `FREEDEL` (free delivery over ৳2,500).

## Settings — set up OTP and payments later, no code

Everything is in the `settings` table, edited via Admin → Settings
(`GET/PUT /api/admin/settings`). Groups: `store`, `delivery`, `otp`, `sms`,
`email`, `payment_cod`, `payment_bkash`, `payment_online`, `advance_plans`,
`auth`, `chat`, `analytics` (87 settings).

- **OTP** — provider `demo` (default), `twilio`, `local_bd_sms`, `custom`;
  API key/secret, sender ID, base URL, code length, expiry, attempts, template.
  Demo mode sends nothing and returns `dev_code` **only while `DEBUG=true`**.
  `local_bd_sms`/`custom` already POSTs `api_key, senderid, number, message` to
  your base URL (most BD gateways); Twilio is a clearly marked stub.
- **bKash** — `manual` (default: merchant number `01700000000` placeholder,
  customer enters TrxID, you verify) or `api` (app key/secret, username,
  password, sandbox, base URL — create/execute calls are a stub).
- **Online** — `sslcommerz` / `stripe` / `custom`; store ID, store password,
  sandbox, base/success/fail/cancel/IPN URLs. Enabled but **unconfigured by
  default**: checkout shows it, the order is saved `payment pending` with setup
  instructions, and no money is taken. The redirect/IPN seam is in
  `app/providers.py` and `POST /api/payments/online/ipn`.
- **Advance plans** — 50/75/100 toggles and default. COD never takes a plan;
  bKash/online must pick an enabled one.
- **Email** — SMTP host/port/user/password/TLS/from; real `smtplib` send once
  configured. **Google** — client ID/secret (`GET /api/auth/google` reports
  configured or not; OAuth redirect still to wire). Chat and analytics IDs too.

Secrets: `GET /api/settings/public` is an explicit allow-list, so keys can
never leak; the admin API returns them masked (`••••9876`) and ignores a masked
value sent back unchanged, so saving a form never wipes a secret.

## Business rules worth knowing

- Sizes are separate products linked by `product_group` (sibling chips), no variation table.
- Prices always come from the DB. Stock is checked and decremented on order;
  combos decrement their components; pre-order items can sell past zero.
- Delivery: flat ৳70 by default (`delivery.mode=flat`), or per-district charges;
  waived by a free-delivery coupon, `delivery.free_above`, or a `free_delivery` flag.
- Offer Zone = discounted/offered products **and** discounted combos, interleaved.
  Brand/flag/subcategory filters exclude combos (they have none). Facets cover the unfiltered set.
- Reviews auto-approve in the demo (`store.reviews_auto_approve`); turn it off to moderate.
- Admin delete archives/deactivates rather than destroying order history.
- Passwords PBKDF2-HMAC-SHA256, JWT HS256 — both stdlib, no extra dependencies.
  OTP codes are stored hashed, expire, and are single-use.

## Database

30 tables: everything in `part-1-foundation/schema.sql` plus `settings` and
`otp_codes`, adapted for SQLite/Postgres (JSON not JSONB, emails lower-cased in
app, `updated_at` in Python). Tables are created on startup for convenience;
for production use Alembic:

```bash
DATABASE_URL=postgresql+psycopg://user:pass@localhost/natural_bazar .venv/bin/alembic upgrade head
.venv/bin/alembic revision --autogenerate -m "what changed"
```

## Before launch

1. Change the admin password, set a real `JWT_SECRET`, `DEBUG=false`.
2. Real store phone/WhatsApp/email, bKash number, trade licence, page copy.
3. Pick an OTP provider and a payment gateway; wire the marked stubs in `app/providers.py`.
4. Postgres, HTTPS, backups, and a rate limit in front of `/api/auth/*`.
5. Catalog filtering/search is in Python over the active catalog — fine at this
   size, move it into SQL if the catalog grows into the thousands.

## Layout

```
app/main.py            FastAPI app, CORS
app/config.py          env (.env loader included)
app/models.py          all tables
app/settings_service.py defaults, masking, public view
app/providers.py       OTP/SMS, bKash, online, SMTP adapters + stubs
app/security.py        PBKDF2 + HS256 JWT (stdlib)
app/serializers.py     CONTRACT.md shapes
app/routers/           catalog, orders, auth, me, admin, misc
app/seed.py            python -m app.seed
app/page_content.py    original static-page copy, FAQ included
alembic/               migrations
```

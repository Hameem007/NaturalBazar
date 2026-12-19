# Morning Report — all 8 parts, Python backend, settings for OTP/payments

Built overnight 18 Dec 2026 per your instruction: do all the parts, backend in
Python, keep settings on the backend for OTP and online payment so you can set
them up later.

## What you have

- `frontend/` — Next.js 15.5 + TypeScript + Tailwind 4 store and admin
- `backend/` — Python FastAPI + SQLAlchemy + Alembic, SQLite now / PostgreSQL later
- Run instructions, demo accounts and the settings guide: `README.md`
- Clean seeded database (test orders removed): 90 products, 10 combos, 43
  categories, 16 brands, 20 districts, 18 pages, 87 settings

Demo admin `admin@naturalbazar.demo / Admin1234!` — change it first.

## Per part

1. **Foundation** — orange #F97316 / dark green #0B2E24 tokens, Inter + Hind
   Siliguri, buttons/badges/price/stepper/toast/cards, SVG pack art, image
   manifest, 30-table Python model, seed script, /style-guide. No variations:
   sizes are separate products with sibling size chips.
2. **Shell** — header with live autocomplete (max 8), sticky dark-green 14-item
   nav with dropdowns, 5-column footer, floating cart, chat panel, mobile
   drawer + bottom bar, 404.
3. **Homepage** — exact order: 5 hero slides + pre-order banner, 11 category
   circles, Top Selling 4, Brands, Honey, cream Combo Deals, Dates, full banner,
   Cooking Essentials, Organic, Just For You + LOAD MORE, Testimonials.
4. **Catalog** — filters (dual price slider, category/brand/flag, SHOW
   all/products/combos), URL query params, sorting, pagination, search 12/page,
   brands, mixed Offer Zone/Gurr. Backed by Python API.
5. **Product & combo** — gallery, buy box, size chips, Stock Out, pre-order,
   Description/Reviews/Video tabs, review submit, Frequently Bought Together,
   Related 12, combo items table.
6. **Cart & checkout** — drawer with upsell, district/thana, flat ৳70 from
   settings, coupons, COD / bKash manual TrxID / online pending, 50/75/full
   advance, order stored, stock decremented, confirmation.
7. **Auth & account** — OTP demo, email/phone+password, Google settings-ready,
   JWT, 6 dashboard cards, orders, addresses, profile, working wishlist,
   support tickets, track order.
8. **Admin & polish** — dashboard, products/categories/brands/combos/orders/
   coupons/homepage/banners/testimonials/pages/customers/reviews/tickets,
   **Settings page for all 12 groups**, static pages with original content
   (FAQ is not empty), sitemap/robots.

## Verified evidence (actually run, not assumed)

- Backend: venv + pip install, seed, Alembic upgrade on a fresh DB, uvicorn;
  68 API checks passed — health, public settings (no secrets, even after setting
  one in admin), home, filtered collections, mixed offer-zone, suggest/search,
  product/combo/brand, districts, coupon, **COD order 201 with stock decrement**,
  bKash manual 50% order, online unconfigured pending, rejections (bKash without
  TrxID 400, COD with advance plan 400, overstock 400), register/login, OTP demo
  verify + reuse rejected, dashboard/wishlist/tickets, admin 401/403, settings
  masked + PUT, all 13 admin resources.
- Frontend: `npx tsc --noEmit` clean; **`npm run build` passes** (27 routes);
  production server curled: home, category, offer-zone, search, product,
  stock-out, combos, combo, checkout, login, register, account, track-order,
  brands, FAQ, admin, admin/settings, admin/products, style-guide, sitemap,
  robots all **200**, unknown route **404**.
- Integration smoke against both running together: COD order `NB-…` 201
  (৳800 + ৳70 = ৳870, pending), track 200, admin login, 12 settings groups,
  no secret in public settings, order status PATCH 200, OTP request+verify 200.
  Database then reset and re-seeded clean.

## You must configure later (Admin → Settings, guide in README)

1. Store name/phone/WhatsApp/email/address (demo placeholders now)
2. **OTP provider**: demo mode shows the code — add your BD SMS provider key,
   sender ID and URL, then `DEBUG=false`
3. **bKash**: manual works once you put your real merchant number; API mode
   fields are there, the gateway call is a stub needing your merchant account
4. **Online payment**: SSLCommerz store ID/password fields + IPN seam ready;
   session creation is a stub, orders currently save payment-pending honestly
5. Google client ID/secret (flow not live), SMTP, analytics IDs
6. Real photos (drop into the image manifest paths), real products, full
   district/thana list (20 major districts seeded), demo passwords changed

## Known gaps / honest caveats

- No live Twilio / bKash API / SSLCommerz / Stripe / Google OAuth calls — adapters
  and settings are ready, stubs error honestly rather than faking success.
- No media upload endpoint (image fields are paths), no per-district charge editor
  UI (flat/district mode in settings), review image upload omitted, invoice is
  browser print, billing-address checkbox omitted (no backend field), forgot
  password routes to OTP sign-in.
- Postgres not live-tested here (no server); SQLite tested, models portable,
  Alembic migration tested. Catalog filtering in Python (fine at this size).
- Exact colours/fonts were estimated in the audit; dates rail has 9 products in
  seed (spec 10). No screenshot visual QA was done in this environment — please
  look at desktop + mobile, especially the 14-item nav and hero.
- Token in localStorage, admin guard is UX (backend re-checks role). Rate
  limiting not implemented. Set `NEXT_PUBLIC_SITE_URL` for sitemap.

## Decisions taken while you were offline

Neutral demo brand "Natural Bazar", original copy/art only; sibling size chips;
flat ৳70 delivery; online payment enabled-but-unconfigured (pending, no money
taken); reviews auto-approve in demo (setting); terms checkbox required and
unchecked; clean slugs; audited bugs fixed, not cloned.

# InstantPay

Modern payment gateway for Ghana and Africa — Mobile Money, cards, bank transfer, USSD and QR through one integration, with same-day settlement.

Built on the CediLink codebase (Next.js monorepo: `apps/web` + `packages/api, db, identity, ingress, ledger, providers, queue, worker`).

## Brand
- Mark: geometric **F** built from three solid bars with angled speed-cut ends — deep purple stem `#4C1D95`, blue top bar `#2563EB`, violet mid bar `#7C3AED`
- Logo files in `brand/` — mark, dark, mono, and lockup variants (SVG)
- Primary purple `#5B21B6`, blue accent `#1D4ED8`, ink `#101828`, white

## What's here
- `index.html` — full product: homepage, auth, merchant dashboard, hosted checkout, admin
- `brand/` — logo system
- `INSTANTPAY_TODO.md` — detailed build checklist and remaining work

## Run
Open `index.html` in a browser, or deploy the folder to Vercel as a static site.

## Frontend (React / Next.js)
Full React app in `web/` (Next.js App Router, TypeScript).
- Vercel: set **Root Directory = `web`**
- Vercel env: `BACKEND_URL=https://fastpay-ohhb.onrender.com`
  (Next rewrites `/api/*` to the backend; change the var to move backend)
- Local: `cd web && npm install && npm run dev`
Backend stays at repo root (`server.js`, `api/`, `lib/`) on Render.

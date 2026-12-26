# Nukkora

Hyperlocal commerce for independent neighbourhood shops, starting in Patna.

## Stack
Next.js (App Router), TypeScript, Tailwind CSS, Supabase (Auth, Postgres, PostGIS),
Cloudflare Workers through OpenNext.

## Layout
- `src/app`: pages and route handlers
- `src/features`: server actions and permission guards
- `src/lib`: environment and Supabase clients
- `supabase/migrations`: schema, row level security and seed data

## Run (Node 22+, hosted Supabase project)
    npm install
    cp .env.example .env.local    # project URL and publishable key
    npx supabase link --project-ref <ref>
    npx supabase db push --linked
    npm run dev

## Check
    npx next typegen && npx tsc --noEmit && npm run lint && npm run build

The files in `supabase/tests` are security tests that roll themselves back.

## Deploy
Pushing to GitHub triggers a Cloudflare build. Set both `NEXT_PUBLIC_` variables as build variables.

## Auth
Email and Google login, password reset, and authenticator-app two-factor for admins.
Make an admin in the Supabase SQL editor:

    insert into public.admin_roles (user_id, role)
    select id, 'super_admin' from auth.users where email = 'you@example.com';

## Shops
Shopkeepers register at `/merchant/new`. Admins approve or reject at `/admin`.
Approved shops can change only their phone number and photo.

## Catalogue
`products` is shared; `shop_products` holds each shop's price and unit.
Shops can add missing products, which stay `unreviewed` until the team tidies them.
Stock counting is optional per listing. All catalogue writes go through database functions.

## Launch a neighbourhood
    update public.localities set is_active = true where name = '<name>';

## Before real users
- Turn email confirmation back on, with custom SMTP.
- Add automated tests for auth and permissions.

## Ordering and operations
Customers order from one shop at a time and pay it directly (cash or UPI).
Totals and stock are handled by `place_order`; status changes by `set_order_status`.
Web push alerts need `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` as Worker secrets.
Admins still watch `/admin` for waiting orders.

## Automated checks
GitHub Actions type-checks, lints and builds the app, and runs every SQL test on a fresh
PostGIS database with stand-ins for Supabase (`supabase/ci`).

## Before a pilot
- Custom SMTP, email confirmation on, password reset tested.
- Each shop has products, opening hours and online orders switched on.
- Its neighbourhood is launched, and someone is watching `/admin`.
- Refunds are agreed with each shop; the platform does not handle money.
- Publish a privacy policy and terms: the app stores names, phones, addresses and locations.

## Not built
The Android wrapper, online payments and refunds.


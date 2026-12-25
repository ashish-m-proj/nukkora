# Nukkora

Phase 1, slice 1: setup, foundation schema with RLS, email auth, protected routes.

## Run (Node 22+, Docker)
    npm install
    npx supabase start
    cp .env.example .env.local   # paste the publishable key from `npx supabase status`
    npm run dev

## Check
    npx next typegen && npx tsc --noEmit && npm run lint && npm run build
    supabase/tests/rls.sql runs in one transaction and rolls back.

## Make yourself admin (local SQL editor)
    insert into public.admin_roles select id, 'super_admin' from auth.users where email = 'you@example.com';

## Not done yet
Google login, password reset, admin two-factor setup, seed data, Cloudflare deploy.

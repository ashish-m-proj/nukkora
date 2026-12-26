-- Minimal stand-in for the parts of Supabase these migrations use.
do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon; create role authenticated; end if; end $$;
grant usage on schema public to anon, authenticated;
create schema auth; create table auth.users (id uuid primary key, email text);
create function auth.jwt() returns jsonb language sql stable as $f$ select nullif(current_setting('request.jwt.claims', true),'')::jsonb $f$;
create function auth.uid() returns uuid language sql stable as $f$ select (auth.jwt()->>'sub')::uuid $f$;
grant usage on schema auth to anon, authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id serial, bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(n text) returns text[] language sql as $f$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $f$;
grant usage on schema storage to anon, authenticated; grant select,insert,delete on storage.objects to authenticated; grant usage on all sequences in schema storage to authenticated;
create schema extensions; grant usage on schema extensions to anon, authenticated;
drop publication if exists supabase_realtime; create publication supabase_realtime;
-- Supabase grants these to the API roles by default, so migrations must revoke what they do not want.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

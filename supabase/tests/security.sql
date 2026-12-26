-- Checks permissions across the whole schema. Changes nothing.
do $$ declare found text; begin
  select string_agg(c.relname, ', ') into found from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e');
  if found is not null then raise exception 'FAIL: tables without row level security: %', found; end if;

  select string_agg(p.proname, ', ') into found from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prorettype not in ('trigger'::regtype, 'event_trigger'::regtype)
    and has_function_privilege('anon', p.oid, 'execute')
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');
  if found is not null then raise exception 'FAIL: visitors can run privileged functions: %', found; end if;

  select string_agg(distinct c.relname, ', ') into found from pg_class c, unnest(array['insert','update','delete']) op
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege('anon', c.oid, op)
    and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e');
  if found is not null then raise exception 'WARN: visitors hold write grants (row rules still apply): %', found; end if;
end $$;
select 'PASS' as result;

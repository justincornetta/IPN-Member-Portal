-- Members may edit their own profile, but never their access level.
--
-- "Users can update own profile" limits members to their own row, and row-level
-- security cannot limit columns. Column privileges do that here: browser and
-- member sessions (anon, authenticated) lose table-wide INSERT and UPDATE, then
-- get UPDATE back on every column except the protected ones.
--
-- Not affected: admin changes (service_role), and the signup trigger
-- handle_new_user (security definer, runs as the table owner).
--
-- A column added to profiles later is NOT editable by members until a migration
-- grants it: grant update (new_column) on public.profiles to authenticated;

do $$
declare
  protected_columns constant text[] := array[
    'id', 'created_at',
    'role', 'admin_role', 'team', 'is_banned', 'exclude_from_analytics'
  ];
  member_columns text;
  leaked text;
begin
  -- Read the live columns, because production and the repo schema differ.
  select string_agg(quote_ident(attname), ', ' order by attnum)
    into member_columns
    from pg_attribute
   where attrelid = 'public.profiles'::regclass
     and attnum > 0
     and not attisdropped
     and attname <> all (protected_columns);

  -- Revoking at table level also clears any column-level grants.
  revoke insert, update on public.profiles from public, anon, authenticated;
  execute format('grant update (%s) on public.profiles to authenticated', member_columns);

  -- Roll everything back if a protected column is still writable.
  select string_agg(r.rolname || '.' || a.attname, ', ')
    into leaked
    from pg_attribute a
   cross join (values ('anon'), ('authenticated')) as r(rolname)
   where a.attrelid = 'public.profiles'::regclass
     and a.attname = any (protected_columns)
     and (has_column_privilege(r.rolname, a.attrelid, a.attnum, 'UPDATE')
       or has_column_privilege(r.rolname, a.attrelid, a.attnum, 'INSERT'));
  if leaked is not null then
    raise exception 'Protected profile columns are still writable: %', leaked;
  end if;
end
$$;

-- Profiles are created by the signup trigger only.
drop policy if exists "Users can insert own profile" on public.profiles;

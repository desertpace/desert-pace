-- Desert Pace: database setup
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- It is safe to run more than once.

-- ---------------------------------------------------------------------------
-- Approved leaders. The public can never read this table (it holds emails).
-- ---------------------------------------------------------------------------
create table if not exists public.leaders (
  email      text primary key check (email = lower(email)),
  name       text not null default '',
  club       text not null default '',
  role       text not null default 'leader' check (role in ('leader', 'admin')),
  approved   boolean not null default true,
  user_id    uuid,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Who is asking? These read the verified email inside the sign-in token.
-- ---------------------------------------------------------------------------
create or replace function public.current_email()
returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create or replace function public.is_approved()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.leaders l
    where l.email = lower(coalesce(auth.jwt() ->> 'email', '')) and l.approved
  )
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.leaders l
    where l.email = lower(coalesce(auth.jwt() ->> 'email', '')) and l.approved and l.role = 'admin'
  )
$$;

-- The site calls this right after sign-in. It links the signed-in account to the
-- leader row (matched by email) and returns that row, or nothing if the email is
-- not on the list.
create or replace function public.my_leader()
returns setof public.leaders language plpgsql security definer set search_path = '' as $$
begin
  update public.leaders
     set user_id = auth.uid()
   where email = lower(coalesce(auth.jwt() ->> 'email', ''))
     and user_id is distinct from auth.uid();
  return query
    select * from public.leaders
     where email = lower(coalesce(auth.jwt() ->> 'email', ''));
end
$$;

-- ---------------------------------------------------------------------------
-- Events. A repeating event is one row; the site works out each date.
-- ---------------------------------------------------------------------------
create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid(),
  title      text not null check (char_length(title) between 1 and 80),
  club       text not null check (char_length(club) between 1 and 80),
  type       text not null check (type in ('run','trail','ride','hike','fitness','mind','race','other')),
  date       date not null,
  start_time time not null,
  end_time   time,
  repeat     text not null default 'none' check (repeat in ('none','weekly','biweekly','monthly')),
  days       smallint[] not null default '{}',
  until      date,
  city       text not null default '' check (char_length(city) <= 40),
  place      text not null default '' check (char_length(place) <= 120),
  notes      text not null default '' check (char_length(notes) <= 500),
  url        text not null default '' check (url = '' or (url ~ '^https://' and char_length(url) <= 300)),
  skips      date[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists events_owner_idx on public.events (owner_id);
create index if not exists events_date_idx on public.events (date);

-- Keep updated_at honest, never let an owner be reassigned, and cap one leader at 500 events.
create or replace function public.events_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.events where owner_id = new.owner_id) >= 500 then
      raise exception 'Event limit reached (500). Delete old one-time events first.';
    end if;
  else
    new.owner_id := old.owner_id;
  end if;
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists events_guard_trg on public.events;
create trigger events_guard_trg before insert or update on public.events
  for each row execute function public.events_guard();

-- ---------------------------------------------------------------------------
-- Permissions (row level security)
-- ---------------------------------------------------------------------------
alter table public.leaders enable row level security;
alter table public.events  enable row level security;

revoke all on public.leaders from anon, authenticated;
revoke all on public.events  from anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.leaders to authenticated;
grant execute on function public.my_leader() to authenticated;

-- Events: everyone can read. Approved leaders add and change their own. Admins change anything.
drop policy if exists events_read   on public.events;
drop policy if exists events_insert on public.events;
drop policy if exists events_update on public.events;
drop policy if exists events_delete on public.events;

create policy events_read on public.events
  for select to anon, authenticated using (true);

create policy events_insert on public.events
  for insert to authenticated
  with check (public.is_approved() and owner_id = auth.uid());

create policy events_update on public.events
  for update to authenticated
  using      ((public.is_approved() and owner_id = auth.uid()) or public.is_admin())
  with check ((public.is_approved() and owner_id = auth.uid()) or public.is_admin());

create policy events_delete on public.events
  for delete to authenticated
  using ((public.is_approved() and owner_id = auth.uid()) or public.is_admin());

-- Leaders: a person can see their own row. Only admins see and manage the whole list.
drop policy if exists leaders_read_own   on public.leaders;
drop policy if exists leaders_admin_all  on public.leaders;

create policy leaders_read_own on public.leaders
  for select to authenticated using (email = public.current_email());

create policy leaders_admin_all on public.leaders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

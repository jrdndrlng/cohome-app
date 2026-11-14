-- Cohome Household Hub
-- Run this entire script in Supabase SQL Editor.

create table if not exists public.household_calendar_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text,
  event_date date not null,
  event_time text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists household_calendar_events_household_date_idx
  on public.household_calendar_events (household_id, event_date, event_time);

create table if not exists public.household_announcements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  body text not null check (char_length(trim(body)) between 1 and 5000),
  is_pinned boolean not null default false,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists household_announcements_household_created_idx
  on public.household_announcements (household_id, is_pinned desc, created_at desc);

create table if not exists public.household_announcement_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.household_announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (announcement_id, user_id)
);

create index if not exists household_announcement_ack_user_idx
  on public.household_announcement_acknowledgements (user_id, announcement_id);

alter table public.household_calendar_events enable row level security;
alter table public.household_announcements enable row level security;
alter table public.household_announcement_acknowledgements enable row level security;

-- Active household members can read calendar events.
drop policy if exists "Hub members can read calendar events"
  on public.household_calendar_events;
create policy "Hub members can read calendar events"
on public.household_calendar_events
for select to authenticated
using (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_calendar_events.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

-- Members can create events only as themselves.
drop policy if exists "Hub members can create calendar events"
  on public.household_calendar_events;
create policy "Hub members can create calendar events"
on public.household_calendar_events
for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.household_members hm
    where hm.household_id = household_calendar_events.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

-- Authors can edit their events; owners/admins can edit any event.
drop policy if exists "Hub members can update calendar events"
  on public.household_calendar_events;
create policy "Hub members can update calendar events"
on public.household_calendar_events
for update to authenticated
using (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_calendar_events.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_calendar_events.created_by = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
)
with check (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_calendar_events.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_calendar_events.created_by = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
);

drop policy if exists "Hub members can delete calendar events"
  on public.household_calendar_events;
create policy "Hub members can delete calendar events"
on public.household_calendar_events
for delete to authenticated
using (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_calendar_events.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_calendar_events.created_by = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
);

-- Announcements are visible to active household members.
drop policy if exists "Hub members can read announcements"
  on public.household_announcements;
create policy "Hub members can read announcements"
on public.household_announcements
for select to authenticated
using (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_announcements.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

drop policy if exists "Hub members can create announcements"
  on public.household_announcements;
create policy "Hub members can create announcements"
on public.household_announcements
for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.household_members hm
    where hm.household_id = household_announcements.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

-- Authors can manage their posts; owners/admins can manage all posts.
drop policy if exists "Hub members can update announcements"
  on public.household_announcements;
create policy "Hub members can update announcements"
on public.household_announcements
for update to authenticated
using (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_announcements.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_announcements.created_by = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
)
with check (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_announcements.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_announcements.created_by = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
);

drop policy if exists "Hub members can delete announcements"
  on public.household_announcements;
create policy "Hub members can delete announcements"
on public.household_announcements
for delete to authenticated
using (
  exists (
    select 1 from public.household_members hm
    where hm.household_id = household_announcements.household_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_announcements.created_by = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
);

-- Members can see their own acknowledgement rows.
drop policy if exists "Members can read own announcement acknowledgements"
  on public.household_announcement_acknowledgements;
create policy "Members can read own announcement acknowledgements"
on public.household_announcement_acknowledgements
for select to authenticated
using (user_id = auth.uid());

drop policy if exists "Members can acknowledge household announcements"
  on public.household_announcement_acknowledgements;
create policy "Members can acknowledge household announcements"
on public.household_announcement_acknowledgements
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.household_announcements ha
    join public.household_members hm
      on hm.household_id = ha.household_id
    where ha.id = household_announcement_acknowledgements.announcement_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

drop policy if exists "Members can remove own announcement acknowledgements"
  on public.household_announcement_acknowledgements;
create policy "Members can remove own announcement acknowledgements"
on public.household_announcement_acknowledgements
for delete to authenticated
using (user_id = auth.uid());

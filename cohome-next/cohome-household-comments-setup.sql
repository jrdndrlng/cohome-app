-- Cohome announcement comments
-- Run this script in the Supabase SQL Editor after the Household Hub setup.

create table if not exists public.household_announcement_comments (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null
    references public.household_announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists household_announcement_comments_announcement_created_idx
  on public.household_announcement_comments (announcement_id, created_at);

alter table public.household_announcement_comments enable row level security;

grant select, insert, update, delete
  on table public.household_announcement_comments to authenticated;

drop policy if exists "Active household members can read announcement comments"
  on public.household_announcement_comments;
create policy "Active household members can read announcement comments"
on public.household_announcement_comments
for select to authenticated
using (
  exists (
    select 1
    from public.household_announcements ha
    join public.household_members hm
      on hm.household_id = ha.household_id
    where ha.id = household_announcement_comments.announcement_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

drop policy if exists "Active household members can add announcement comments"
  on public.household_announcement_comments;
create policy "Active household members can add announcement comments"
on public.household_announcement_comments
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.household_announcements ha
    join public.household_members hm
      on hm.household_id = ha.household_id
    where ha.id = household_announcement_comments.announcement_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

drop policy if exists "Authors and admins can update announcement comments"
  on public.household_announcement_comments;
create policy "Authors and admins can update announcement comments"
on public.household_announcement_comments
for update to authenticated
using (
  exists (
    select 1
    from public.household_announcements ha
    join public.household_members hm
      on hm.household_id = ha.household_id
    where ha.id = household_announcement_comments.announcement_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_announcement_comments.user_id = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
)
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.household_announcements ha
    join public.household_members hm
      on hm.household_id = ha.household_id
    where ha.id = household_announcement_comments.announcement_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
  )
);

drop policy if exists "Authors and admins can delete announcement comments"
  on public.household_announcement_comments;
create policy "Authors and admins can delete announcement comments"
on public.household_announcement_comments
for delete to authenticated
using (
  exists (
    select 1
    from public.household_announcements ha
    join public.household_members hm
      on hm.household_id = ha.household_id
    where ha.id = household_announcement_comments.announcement_id
      and hm.user_id = auth.uid()
      and hm.status = 'active'
      and (
        household_announcement_comments.user_id = auth.uid()
        or hm.role in ('owner', 'admin')
      )
  )
);

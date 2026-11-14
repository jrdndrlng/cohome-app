-- Cohome: Chore Proof & Discussion
-- Database setup. Review before running in Supabase SQL Editor.

-- 1. Extend existing chores without changing legacy chore behavior.
alter table public.household_chores
  add column if not exists requires_photo_proof boolean not null default false,
  add column if not exists requires_approval boolean not null default false,
  add column if not exists review_status text not null default 'not_required',
  add column if not exists submitted_at timestamptz,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists review_note text;

alter table public.household_chores
  drop constraint if exists household_chores_review_status_check;

alter table public.household_chores
  add constraint household_chores_review_status_check
  check (
    review_status in (
      'not_required',
      'pending_review',
      'approved',
      'changes_requested'
    )
  );

-- 2. Chore discussion comments.
create table if not exists public.household_chore_comments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  chore_id uuid not null references public.household_chores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists household_chore_comments_chore_created_idx
  on public.household_chore_comments(chore_id, created_at);

-- 3. Chore photo metadata. Actual image files live in private Storage.
create table if not exists public.household_chore_photos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  chore_id uuid not null references public.household_chores(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  caption text,
  created_at timestamptz not null default now()
);

create index if not exists household_chore_photos_chore_created_idx
  on public.household_chore_photos(chore_id, created_at);

-- 4. Row-level security.
alter table public.household_chore_comments enable row level security;
alter table public.household_chore_photos enable row level security;

drop policy if exists "Household members can view chore comments"
  on public.household_chore_comments;

create policy "Household members can view chore comments"
on public.household_chore_comments
for select to authenticated
using (public.is_household_member(household_id));

drop policy if exists "Household members can add chore comments"
  on public.household_chore_comments;

create policy "Household members can add chore comments"
on public.household_chore_comments
for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_household_member(household_id)
  and exists (
    select 1
    from public.household_chores c
    where c.id = household_chore_comments.chore_id
      and c.household_id = household_chore_comments.household_id
  )
);

drop policy if exists "Authors and household admins can remove chore comments"
  on public.household_chore_comments;

create policy "Authors and household admins can remove chore comments"
on public.household_chore_comments
for delete to authenticated
using (
  public.is_household_member(household_chore_comments.household_id)
  and (
    user_id = auth.uid()
    or exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_chore_comments.household_id
        and hm.user_id = auth.uid()
        and hm.role in ('owner', 'admin')
    )
  )
);

drop policy if exists "Household members can view chore photos"
  on public.household_chore_photos;

create policy "Household members can view chore photos"
on public.household_chore_photos
for select to authenticated
using (public.is_household_member(household_id));

drop policy if exists "Assigned members and admins can add chore photos"
  on public.household_chore_photos;

create policy "Assigned members and admins can add chore photos"
on public.household_chore_photos
for insert to authenticated
with check (
  uploaded_by = auth.uid()
  and public.is_household_member(household_id)
  and exists (
    select 1
    from public.household_chores c
    left join public.household_residents r
      on r.id = c.assigned_resident_id
    where c.id = household_chore_photos.chore_id
      and c.household_id = household_chore_photos.household_id
      and (
        c.assigned_resident_id is null
        or r.user_id = auth.uid()
        or exists (
          select 1
          from public.household_members hm
          where hm.household_id = c.household_id
            and hm.user_id = auth.uid()
            and hm.role in ('owner', 'admin')
        )
      )
  )
);

drop policy if exists "Photo uploader or admin can remove chore photos"
  on public.household_chore_photos;

create policy "Photo uploader or admin can remove chore photos"
on public.household_chore_photos
for delete to authenticated
using (
  public.is_household_member(household_chore_photos.household_id)
  and (
    uploaded_by = auth.uid()
    or exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_chore_photos.household_id
        and hm.user_id = auth.uid()
        and hm.role in ('owner', 'admin')
    )
  )
);

-- 5. Private photo storage bucket.
insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'chore-proof',
  'chore-proof',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic'
  ];

-- File paths use: household_id/chore_id/filename

drop policy if exists "Household members can view chore proof files"
  on storage.objects;

create policy "Household members can view chore proof files"
on storage.objects
for select to authenticated
using (
  bucket_id = 'chore-proof'
  and exists (
    select 1
    from public.household_chores c
    where c.id::text = (storage.foldername(name))[2]
      and c.household_id::text = (storage.foldername(name))[1]
      and public.is_household_member(c.household_id)
  )
);

drop policy if exists "Household members can upload chore proof files"
  on storage.objects;

create policy "Household members can upload chore proof files"
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'chore-proof'
  and exists (
    select 1
    from public.household_chores c
    left join public.household_residents r
      on r.id = c.assigned_resident_id
    where c.id::text = (storage.foldername(name))[2]
      and c.household_id::text = (storage.foldername(name))[1]
      and public.is_household_member(c.household_id)
      and (
        c.assigned_resident_id is null
        or r.user_id = auth.uid()
        or exists (
          select 1
          from public.household_members hm
          where hm.household_id = c.household_id
            and hm.user_id = auth.uid()
            and hm.role in ('owner', 'admin')
        )
      )
  )
);

drop policy if exists "Household members can delete chore proof files"
  on storage.objects;

create policy "Household members can delete chore proof files"
on storage.objects
for delete to authenticated
using (
  bucket_id = 'chore-proof'
  and exists (
    select 1
    from public.household_chore_photos p
    where p.storage_path = storage.objects.name
      and public.is_household_member(p.household_id)
      and (
        p.uploaded_by = auth.uid()
        or exists (
          select 1
          from public.household_members hm
          where hm.household_id = p.household_id
            and hm.user_id = auth.uid()
            and hm.role in ('owner', 'admin')
        )
      )
  )
);

-- 6. Submit a chore for completion or household review.
create or replace function public.submit_household_chore_for_review(
  p_chore_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chore public.household_chores%rowtype;
  v_is_assignee boolean;
  v_is_admin boolean;
  v_photo_count integer;
begin
  select *
  into v_chore
  from public.household_chores
  where id = p_chore_id
  for update;

  if not found then
    raise exception 'Chore not found.';
  end if;

  if not public.is_household_member(v_chore.household_id) then
    raise exception 'You are not a member of this household.';
  end if;

  if v_chore.status = 'completed' then
    raise exception 'This chore is already completed.';
  end if;

  if v_chore.review_status = 'pending_review' then
    raise exception 'This chore is already awaiting review.';
  end if;

  select exists (
    select 1
    from public.household_residents r
    where r.id = v_chore.assigned_resident_id
      and r.user_id = auth.uid()
  )
  into v_is_assignee;

  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = v_chore.household_id
      and hm.user_id = auth.uid()
      and hm.role in ('owner', 'admin')
  )
  into v_is_admin;

  if v_chore.assigned_resident_id is not null
     and not (v_is_assignee or v_is_admin) then
    raise exception 'Only the assigned member or an admin can submit this chore.';
  end if;

  if v_chore.requires_photo_proof then
    select count(*)
    into v_photo_count
    from public.household_chore_photos p
    where p.chore_id = p_chore_id;

    if v_photo_count = 0 then
      raise exception 'Add at least one photo before submitting this chore.';
    end if;
  end if;

  if v_chore.requires_approval then
    update public.household_chores
    set
      review_status = 'pending_review',
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null,
      review_note = null,
      status = 'pending',
      completed_at = null,
      updated_at = now()
    where id = p_chore_id;
  else
    update public.household_chores
    set
      review_status = 'not_required',
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null,
      review_note = null,
      status = 'completed',
      completed_at = now(),
      updated_at = now()
    where id = p_chore_id;
  end if;
end;
$$;

-- 7. Household owner/admin approves a submitted chore.
create or replace function public.approve_household_chore(
  p_chore_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
begin
  select household_id
  into v_household_id
  from public.household_chores
  where id = p_chore_id
  for update;

  if not found then
    raise exception 'Chore not found.';
  end if;

  if not exists (
    select 1
    from public.household_members hm
    where hm.household_id = v_household_id
      and hm.user_id = auth.uid()
      and hm.role in ('owner', 'admin')
  ) then
    raise exception 'Only a household owner or admin can approve chores.';
  end if;

  update public.household_chores
  set
    status = 'completed',
    completed_at = now(),
    review_status = 'approved',
    reviewed_at = now(),
    reviewed_by = auth.uid(),
    review_note = nullif(trim(p_note), ''),
    updated_at = now()
  where id = p_chore_id
    and review_status = 'pending_review';

  if not found then
    raise exception 'This chore is not awaiting review.';
  end if;
end;
$$;

-- 8. Allow household owners and admins to request changes.
create or replace function public.request_household_chore_changes(
  p_chore_id uuid,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household_id uuid;
begin
  select household_id
  into v_household_id
  from public.household_chores
  where id = p_chore_id
  for update;

  if not found then
    raise exception 'Chore not found.';
  end if;

  if not exists (
    select 1
    from public.household_members hm
    where hm.household_id = v_household_id
      and hm.user_id = auth.uid()
      and hm.role in ('owner', 'admin')
  ) then
    raise exception 'Only a household owner or admin can request changes.';
  end if;

  update public.household_chores
  set
    status = 'pending',
    completed_at = null,
    review_status = 'changes_requested',
    reviewed_at = now(),
    reviewed_by = auth.uid(),
    review_note = nullif(trim(p_note), ''),
    updated_at = now()
  where id = p_chore_id
    and review_status = 'pending_review';

  if not found then
    raise exception 'This chore is not awaiting review.';
  end if;
end;
$$;


-- 9. Grant the required permissions to authenticated users.
grant select, insert, delete on public.household_chore_comments to authenticated;
grant select, insert, delete on public.household_chore_photos to authenticated;

revoke all on function public.submit_household_chore_for_review(uuid) from public;
revoke all on function public.approve_household_chore(uuid, text) from public;
revoke all on function public.request_household_chore_changes(uuid, text) from public;

grant execute on function public.submit_household_chore_for_review(uuid) to authenticated;
grant execute on function public.approve_household_chore(uuid, text) to authenticated;
grant execute on function public.request_household_chore_changes(uuid, text) to authenticated;


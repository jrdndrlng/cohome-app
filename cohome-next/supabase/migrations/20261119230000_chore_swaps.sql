-- Cohome: Chore Swaps
-- Residents must be linked to an authenticated household account.
-- Existing chore records are updated only when a swap is finalized.

create table if not exists public.household_chore_swap_settings (
  household_id uuid primary key references public.households(id) on delete cascade,
  require_admin_approval boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists public.household_chore_swap_requests (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  request_type text not null check (request_type in ('swap', 'pickup')),
  requester_resident_id uuid not null references public.household_residents(id),
  target_resident_id uuid not null references public.household_residents(id),
  chore_id uuid not null references public.household_chores(id),
  other_chore_id uuid references public.household_chores(id),
  message text,
  status text not null default 'pending_resident'
    check (status in (
      'pending_resident',
      'pending_admin',
      'approved',
      'declined',
      'cancelled'
    )),
  decided_by uuid,
  decided_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chore_swap_not_same_resident
    check (requester_resident_id <> target_resident_id),
  constraint chore_swap_other_chore_required
    check (
      (request_type = 'swap' and other_chore_id is not null)
      or (request_type = 'pickup' and other_chore_id is null)
    )
);

create table if not exists public.household_chore_swap_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.household_chore_swap_requests(id),
  household_id uuid not null references public.households(id) on delete cascade,
  chore_id uuid not null references public.household_chores(id),
  previous_assigned_resident_id uuid references public.household_residents(id),
  new_assigned_resident_id uuid references public.household_residents(id),
  changed_at timestamptz not null default now()
);

create index if not exists idx_chore_swap_requests_household
  on public.household_chore_swap_requests(household_id, created_at desc);

create index if not exists idx_chore_swap_requests_residents
  on public.household_chore_swap_requests(requester_resident_id, target_resident_id, status);

create index if not exists idx_chore_swap_history_household
  on public.household_chore_swap_history(household_id, changed_at desc);

alter table public.household_chore_swap_settings enable row level security;
alter table public.household_chore_swap_requests enable row level security;
alter table public.household_chore_swap_history enable row level security;

drop policy if exists "Household members can view chore swap settings"
  on public.household_chore_swap_settings;
create policy "Household members can view chore swap settings"
  on public.household_chore_swap_settings
  for select to authenticated
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_chore_swap_settings.household_id
        and hm.user_id = auth.uid()
        and hm.status = 'active'
    )
  );

drop policy if exists "Household members can view chore swap requests"
  on public.household_chore_swap_requests;
create policy "Household members can view chore swap requests"
  on public.household_chore_swap_requests
  for select to authenticated
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_chore_swap_requests.household_id
        and hm.user_id = auth.uid()
        and hm.status = 'active'
    )
  );

drop policy if exists "Household members can view chore swap history"
  on public.household_chore_swap_history;
create policy "Household members can view chore swap history"
  on public.household_chore_swap_history
  for select to authenticated
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_chore_swap_history.household_id
        and hm.user_id = auth.uid()
        and hm.status = 'active'
    )
  );

-- No direct client inserts or updates: all workflow changes go through RPCs.
revoke insert, update, delete on public.household_chore_swap_settings from anon, authenticated;
revoke insert, update, delete on public.household_chore_swap_requests from anon, authenticated;
revoke insert, update, delete on public.household_chore_swap_history from anon, authenticated;

grant select on public.household_chore_swap_settings to authenticated;
grant select on public.household_chore_swap_requests to authenticated;
grant select on public.household_chore_swap_history to authenticated;

-- Internal helper: finalize a request and update the selected chore row(s).
create or replace function public._finalize_household_chore_swap(
  p_request_id uuid,
  p_actor_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.household_chore_swap_requests%rowtype;
  v_chore public.household_chores%rowtype;
  v_other_chore public.household_chores%rowtype;
begin
  select *
    into v_request
  from public.household_chore_swap_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Swap request not found.';
  end if;

  select *
    into v_chore
  from public.household_chores
  where id = v_request.chore_id
    and household_id = v_request.household_id
  for update;

  if not found or v_chore.status <> 'pending' then
    raise exception 'The chore is no longer available to swap.';
  end if;

  if v_request.request_type = 'pickup' then
    if v_chore.assigned_resident_id <> v_request.target_resident_id then
      raise exception 'The chore assignment has changed.';
    end if;

    update public.household_chores
    set assigned_resident_id = v_request.requester_resident_id,
        updated_at = now()
    where id = v_chore.id;

    insert into public.household_chore_swap_history (
      request_id, household_id, chore_id,
      previous_assigned_resident_id, new_assigned_resident_id
    ) values (
      v_request.id, v_request.household_id, v_chore.id,
      v_request.target_resident_id, v_request.requester_resident_id
    );
  else
    select *
      into v_other_chore
    from public.household_chores
    where id = v_request.other_chore_id
      and household_id = v_request.household_id
    for update;

    if not found
      or v_other_chore.status <> 'pending'
      or v_chore.assigned_resident_id <> v_request.requester_resident_id
      or v_other_chore.assigned_resident_id <> v_request.target_resident_id
    then
      raise exception 'One or both chore assignments have changed or are no longer available.';
    end if;

    -- Both changes occur in the same transaction.
    update public.household_chores
    set assigned_resident_id = v_request.target_resident_id,
        updated_at = now()
    where id = v_chore.id;

    update public.household_chores
    set assigned_resident_id = v_request.requester_resident_id,
        updated_at = now()
    where id = v_other_chore.id;

    insert into public.household_chore_swap_history (
      request_id, household_id, chore_id,
      previous_assigned_resident_id, new_assigned_resident_id
    ) values
      (
        v_request.id, v_request.household_id, v_chore.id,
        v_request.requester_resident_id, v_request.target_resident_id
      ),
      (
        v_request.id, v_request.household_id, v_other_chore.id,
        v_request.target_resident_id, v_request.requester_resident_id
      );
  end if;

  update public.household_chore_swap_requests
  set status = 'approved',
      decided_by = p_actor_user_id,
      decided_at = now(),
      updated_at = now()
  where id = v_request.id;
end;
$$;

-- Create a pickup or two-chore exchange request.
create or replace function public.create_household_chore_swap_request(
  p_household_id uuid,
  p_request_type text,
  p_chore_id uuid,
  p_other_chore_id uuid default null,
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_requester_resident_id uuid;
  v_target_resident_id uuid;
  v_chore public.household_chores%rowtype;
  v_other_chore public.household_chores%rowtype;
  v_request_id uuid;
begin
  if v_user_id is null then
    raise exception 'You must be signed in.';
  end if;

  if p_request_type not in ('swap', 'pickup') then
    raise exception 'Invalid swap request type.';
  end if;

  if not exists (
    select 1 from public.household_members
    where household_id = p_household_id
      and user_id = v_user_id
      and status = 'active'
  ) then
    raise exception 'You are not an active member of this household.';
  end if;

  select id into v_requester_resident_id
  from public.household_residents
  where household_id = p_household_id
    and user_id = v_user_id
    and status = 'active'
  limit 1;

  if v_requester_resident_id is null then
    raise exception 'Your household resident profile must be linked to your account to request a swap.';
  end if;

  select * into v_chore
  from public.household_chores
  where id = p_chore_id
    and household_id = p_household_id
  for update;

  if not found or v_chore.status <> 'pending' then
    raise exception 'That chore is not available to swap.';
  end if;

  if p_request_type = 'pickup' then
    v_target_resident_id := v_chore.assigned_resident_id;

    if v_target_resident_id is null
      or v_target_resident_id = v_requester_resident_id then
      raise exception 'Choose a chore assigned to another resident.';
    end if;
  else
    if v_chore.assigned_resident_id <> v_requester_resident_id then
      raise exception 'You can only offer one of your own assigned chores.';
    end if;

    if p_other_chore_id is null or p_other_chore_id = p_chore_id then
      raise exception 'Choose a different chore to exchange.';
    end if;

    select * into v_other_chore
    from public.household_chores
    where id = p_other_chore_id
      and household_id = p_household_id
    for update;

    if not found
      or v_other_chore.status <> 'pending'
      or v_other_chore.assigned_resident_id is null
      or v_other_chore.assigned_resident_id = v_requester_resident_id
    then
      raise exception 'Choose an available chore assigned to another resident.';
    end if;

    v_target_resident_id := v_other_chore.assigned_resident_id;
  end if;

  if not exists (
    select 1
    from public.household_residents r
    join public.household_members m
      on m.household_id = r.household_id
     and m.user_id = r.user_id
     and m.status = 'active'
    where r.id = v_target_resident_id
      and r.household_id = p_household_id
      and r.status = 'active'
  ) then
    raise exception 'The other resident must have an active linked account to participate.';
  end if;

  insert into public.household_chore_swap_requests (
    household_id, request_type, requester_resident_id,
    target_resident_id, chore_id, other_chore_id, message
  ) values (
    p_household_id, p_request_type, v_requester_resident_id,
    v_target_resident_id, p_chore_id,
    case when p_request_type = 'swap' then p_other_chore_id else null end,
    nullif(trim(p_message), '')
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

-- The other resident accepts or declines.
create or replace function public.respond_to_household_chore_swap(
  p_request_id uuid,
  p_accept boolean
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.household_chore_swap_requests%rowtype;
  v_resident_id uuid;
  v_requires_admin boolean := false;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  select * into v_request
  from public.household_chore_swap_requests
  where id = p_request_id
  for update;

  if not found or v_request.status <> 'pending_resident' then
    raise exception 'This request is no longer awaiting a response.';
  end if;

  select id into v_resident_id
  from public.household_residents
  where household_id = v_request.household_id
    and user_id = auth.uid()
    and status = 'active'
  limit 1;

  if v_resident_id is distinct from v_request.target_resident_id then
    raise exception 'Only the resident receiving this request can respond.';
  end if;

  if not p_accept then
    update public.household_chore_swap_requests
    set status = 'declined',
        decided_by = auth.uid(),
        decided_at = now(),
        updated_at = now()
    where id = p_request_id;

    return 'declined';
  end if;

  select coalesce(require_admin_approval, false)
    into v_requires_admin
  from public.household_chore_swap_settings
  where household_id = v_request.household_id;

  if v_requires_admin then
    update public.household_chore_swap_requests
    set status = 'pending_admin',
        decided_by = auth.uid(),
        decided_at = now(),
        updated_at = now()
    where id = p_request_id;

    return 'pending_admin';
  end if;

  perform public._finalize_household_chore_swap(p_request_id, auth.uid());
  return 'approved';
end;
$$;

-- Owner/admin approves or declines a request awaiting household approval.
create or replace function public.review_household_chore_swap(
  p_request_id uuid,
  p_approve boolean,
  p_admin_note text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.household_chore_swap_requests%rowtype;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;

  select * into v_request
  from public.household_chore_swap_requests
  where id = p_request_id
  for update;

  if not found or v_request.status <> 'pending_admin' then
    raise exception 'This request is not awaiting admin approval.';
  end if;

  if not exists (
    select 1 from public.household_members
    where household_id = v_request.household_id
      and user_id = auth.uid()
      and status = 'active'
      and role in ('owner', 'admin')
  ) then
    raise exception 'Only a household owner or admin can review this request.';
  end if;

  if not p_approve then
    update public.household_chore_swap_requests
    set status = 'declined',
        decided_by = auth.uid(),
        decided_at = now(),
        admin_note = nullif(trim(p_admin_note), ''),
        updated_at = now()
    where id = p_request_id;

    return 'declined';
  end if;

  update public.household_chore_swap_requests
  set admin_note = nullif(trim(p_admin_note), '')
  where id = p_request_id;

  perform public._finalize_household_chore_swap(p_request_id, auth.uid());
  return 'approved';
end;
$$;

-- The requester may cancel their own request before it is finalized.
create or replace function public.cancel_household_chore_swap(
  p_request_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.household_chore_swap_requests%rowtype;
begin
  select * into v_request
  from public.household_chore_swap_requests
  where id = p_request_id
  for update;

  if not found
    or v_request.status not in ('pending_resident', 'pending_admin') then
    raise exception 'This request can no longer be cancelled.';
  end if;

  if not exists (
    select 1
    from public.household_residents
    where id = v_request.requester_resident_id
      and user_id = auth.uid()
      and status = 'active'
  ) then
    raise exception 'Only the person who made this request can cancel it.';
  end if;

  update public.household_chore_swap_requests
  set status = 'cancelled',
      updated_at = now()
  where id = p_request_id;
end;
$$;

-- Owner/admin setting: whether accepted requests need a second approval.
create or replace function public.set_household_chore_swap_approval(
  p_household_id uuid,
  p_required boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.household_members
    where household_id = p_household_id
      and user_id = auth.uid()
      and status = 'active'
      and role in ('owner', 'admin')
  ) then
    raise exception 'Only a household owner or admin can change this setting.';
  end if;

  insert into public.household_chore_swap_settings (
    household_id, require_admin_approval, updated_at, updated_by
  ) values (
    p_household_id, p_required, now(), auth.uid()
  )
  on conflict (household_id) do update
  set require_admin_approval = excluded.require_admin_approval,
      updated_at = now(),
      updated_by = auth.uid();
end;
$$;

revoke all on function public._finalize_household_chore_swap(uuid, uuid) from public, anon, authenticated;
revoke all on function public.create_household_chore_swap_request(uuid, text, uuid, uuid, text) from public, anon;
revoke all on function public.respond_to_household_chore_swap(uuid, boolean) from public, anon;
revoke all on function public.review_household_chore_swap(uuid, boolean, text) from public, anon;
revoke all on function public.cancel_household_chore_swap(uuid) from public, anon;
revoke all on function public.set_household_chore_swap_approval(uuid, boolean) from public, anon;

grant execute on function public.create_household_chore_swap_request(uuid, text, uuid, uuid, text) to authenticated;
grant execute on function public.respond_to_household_chore_swap(uuid, boolean) to authenticated;
grant execute on function public.review_household_chore_swap(uuid, boolean, text) to authenticated;
grant execute on function public.cancel_household_chore_swap(uuid) to authenticated;
grant execute on function public.set_household_chore_swap_approval(uuid, boolean) to authenticated;
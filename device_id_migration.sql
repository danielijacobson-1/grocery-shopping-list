-- Device ID migration: remove auth dependency and scope data by device_id

begin;

-- 1) Add device_id columns and relax user_id requirements
alter table public.master_items
  add column if not exists device_id text;

alter table public.weekly_lists
  add column if not exists device_id text;

alter table public.master_items
  alter column user_id drop not null;

alter table public.weekly_lists
  alter column user_id drop not null;

-- Backfill existing rows so constraints can be added safely.
update public.master_items
set device_id = coalesce(device_id, user_id::text, gen_random_uuid()::text)
where device_id is null;

update public.weekly_lists
set device_id = coalesce(device_id, user_id::text, gen_random_uuid()::text)
where device_id is null;

alter table public.master_items
  alter column device_id set not null;

alter table public.weekly_lists
  alter column device_id set not null;

-- 2) Replace old uniqueness rules with device-based ones
drop index if exists master_items_user_name_unique;
create unique index if not exists master_items_device_name_unique
  on public.master_items (device_id, lower(name));

alter table public.weekly_lists
  drop constraint if exists weekly_lists_user_date_unique;

alter table public.weekly_lists
  add constraint weekly_lists_device_date_unique unique (device_id, list_date);

create index if not exists master_items_device_id_idx
  on public.master_items (device_id);

create index if not exists weekly_lists_device_id_idx
  on public.weekly_lists (device_id);

-- 3) Remove auth.uid-based RPC overloads
drop function if exists public.get_weekly_lists();
drop function if exists public.create_weekly_list(date, text);
drop function if exists public.get_weekly_list_items(uuid);
drop function if exists public.add_weekly_list_item(uuid, text, public.item_category);
drop function if exists public.set_weekly_list_item_checked(uuid, boolean);
drop function if exists public.delete_weekly_list_item(uuid);
drop function if exists public.get_master_items();
drop function if exists public.create_master_item(text, public.item_category);
drop function if exists public.update_master_item(uuid, text, public.item_category);
drop function if exists public.delete_master_item(uuid);
drop function if exists public.pull_master_item_into_weekly_list(uuid, uuid);

-- 4) Create device_id-scoped RPC functions
create or replace function public.get_weekly_lists(
  p_device_id text
)
returns setof public.weekly_lists
language sql
stable
as $$
  select wl.*
  from public.weekly_lists wl
  where wl.device_id = p_device_id
  order by wl.list_date desc, wl.created_at desc;
$$;

create or replace function public.create_weekly_list(
  p_device_id text,
  p_list_date date,
  p_title text default null
)
returns public.weekly_lists
language plpgsql
as $$
declare
  v_row public.weekly_lists;
begin
  insert into public.weekly_lists (device_id, user_id, list_date, title)
  values (p_device_id, null, p_list_date, p_title)
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.get_weekly_list_items(
  p_device_id text,
  p_weekly_list_id uuid
)
returns setof public.weekly_list_items
language sql
stable
as $$
  select wli.*
  from public.weekly_list_items wli
  join public.weekly_lists wl on wl.id = wli.weekly_list_id
  where wli.weekly_list_id = p_weekly_list_id
    and wl.device_id = p_device_id
  order by wli.created_at asc;
$$;

create or replace function public.add_weekly_list_item(
  p_device_id text,
  p_weekly_list_id uuid,
  p_name text,
  p_category public.item_category
)
returns public.weekly_list_items
language plpgsql
as $$
declare
  v_row public.weekly_list_items;
begin
  if not exists (
    select 1
    from public.weekly_lists wl
    where wl.id = p_weekly_list_id
      and wl.device_id = p_device_id
  ) then
    raise exception 'Weekly list not found for this device';
  end if;

  insert into public.weekly_list_items (
    weekly_list_id,
    master_item_id,
    name,
    category,
    is_checked
  )
  values (
    p_weekly_list_id,
    null,
    p_name,
    p_category,
    false
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.set_weekly_list_item_checked(
  p_device_id text,
  p_weekly_list_item_id uuid,
  p_is_checked boolean
)
returns public.weekly_list_items
language plpgsql
as $$
declare
  v_row public.weekly_list_items;
begin
  update public.weekly_list_items wli
  set
    is_checked = p_is_checked,
    updated_at = now()
  from public.weekly_lists wl
  where wli.id = p_weekly_list_item_id
    and wl.id = wli.weekly_list_id
    and wl.device_id = p_device_id
  returning wli.* into v_row;

  if v_row.id is null then
    raise exception 'Weekly list item not found for this device';
  end if;

  return v_row;
end;
$$;

create or replace function public.delete_weekly_list_item(
  p_device_id text,
  p_weekly_list_item_id uuid
)
returns void
language plpgsql
as $$
begin
  delete from public.weekly_list_items wli
  using public.weekly_lists wl
  where wli.id = p_weekly_list_item_id
    and wl.id = wli.weekly_list_id
    and wl.device_id = p_device_id;

  if not found then
    raise exception 'Weekly list item not found for this device';
  end if;
end;
$$;

create or replace function public.get_master_items(
  p_device_id text
)
returns setof public.master_items
language sql
stable
as $$
  select mi.*
  from public.master_items mi
  where mi.device_id = p_device_id
  order by lower(mi.name) asc;
$$;

create or replace function public.create_master_item(
  p_device_id text,
  p_name text,
  p_category public.item_category
)
returns public.master_items
language plpgsql
as $$
declare
  v_row public.master_items;
begin
  insert into public.master_items (device_id, user_id, name, category)
  values (p_device_id, null, p_name, p_category)
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.update_master_item(
  p_device_id text,
  p_master_item_id uuid,
  p_name text,
  p_category public.item_category
)
returns public.master_items
language plpgsql
as $$
declare
  v_row public.master_items;
begin
  update public.master_items mi
  set
    name = p_name,
    category = p_category,
    updated_at = now()
  where mi.id = p_master_item_id
    and mi.device_id = p_device_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Master item not found for this device';
  end if;

  return v_row;
end;
$$;

create or replace function public.delete_master_item(
  p_device_id text,
  p_master_item_id uuid
)
returns void
language plpgsql
as $$
begin
  delete from public.master_items mi
  where mi.id = p_master_item_id
    and mi.device_id = p_device_id;

  if not found then
    raise exception 'Master item not found for this device';
  end if;
end;
$$;

create or replace function public.pull_master_item_into_weekly_list(
  p_device_id text,
  p_weekly_list_id uuid,
  p_master_item_id uuid
)
returns public.weekly_list_items
language plpgsql
as $$
declare
  v_master public.master_items;
  v_row public.weekly_list_items;
begin
  if not exists (
    select 1
    from public.weekly_lists wl
    where wl.id = p_weekly_list_id
      and wl.device_id = p_device_id
  ) then
    raise exception 'Weekly list not found for this device';
  end if;

  select *
  into v_master
  from public.master_items mi
  where mi.id = p_master_item_id
    and mi.device_id = p_device_id;

  if v_master.id is null then
    raise exception 'Master item not found for this device';
  end if;

  insert into public.weekly_list_items (
    weekly_list_id,
    master_item_id,
    name,
    category,
    is_checked
  )
  values (
    p_weekly_list_id,
    v_master.id,
    v_master.name,
    v_master.category,
    false
  )
  returning * into v_row;

  return v_row;
end;
$$;

commit;

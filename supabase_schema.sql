-- ============================================================
-- StoreIQ — Supabase SQL Schema (FIXED)
-- Run this entire file in Supabase → SQL Editor → Run
-- ============================================================

-- 1. PROFILES (extends auth.users)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text not null,
  role text not null default 'viewer',
  is_active boolean default true,
  invited_by uuid,
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;

-- 2. PERMISSIONS (per-user granular control)
create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  module text not null,
  can_view boolean default false,
  can_add boolean default false,
  can_edit boolean default false,
  can_delete boolean default false,
  can_dispatch boolean default false,
  unique(user_id, module)
);
alter table public.permissions enable row level security;

-- 3. CATEGORIES
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  color text default 'blue',
  created_at timestamptz default now()
);
alter table public.categories enable row level security;

-- 4. CUSTOM FIELDS (per category)
create table if not exists public.custom_fields (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete cascade,
  field_name text not null,
  field_type text not null default 'text',
  dropdown_options jsonb,
  is_required boolean default false,
  sort_order int default 0,
  created_at timestamptz default now()
);
alter table public.custom_fields enable row level security;

-- 5. INVENTORY ITEMS
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  part_no text not null unique,
  description text not null,
  category_id uuid references public.categories(id),
  source text,
  total_qty int default 0,
  in_hand int default 0,
  on_floor int default 0,
  min_threshold int default 5,
  custom_data jsonb default '{}',
  created_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table public.inventory enable row level security;

-- 6. DISPATCH LOG
create table if not exists public.dispatches (
  id uuid primary key default gen_random_uuid(),
  inventory_id uuid references public.inventory(id) on delete cascade not null,
  qty int not null,
  project_name text not null,
  dispatched_by uuid references public.profiles(id),
  notes text,
  dispatched_at timestamptz default now()
);
alter table public.dispatches enable row level security;

-- ============================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================

-- PROFILES
create policy "profiles_select" on public.profiles for select
  using (
    auth.uid() = id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin')
  );

create policy "profiles_insert" on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles for update
  using (auth.uid() = id);

create policy "profiles_superadmin_update" on public.profiles for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

create policy "profiles_superadmin_delete" on public.profiles for delete
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

-- PERMISSIONS
create policy "perms_select" on public.permissions for select
  using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin')
  );

create policy "perms_insert" on public.permissions for insert
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

create policy "perms_update" on public.permissions for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

create policy "perms_delete" on public.permissions for delete
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

-- CATEGORIES
create policy "categories_select" on public.categories
  for select to authenticated using (true);

create policy "categories_insert" on public.categories for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('superadmin','manager')));

create policy "categories_update" on public.categories for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('superadmin','manager')));

create policy "categories_delete" on public.categories for delete
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('superadmin','manager')));

-- CUSTOM FIELDS
create policy "fields_select" on public.custom_fields
  for select to authenticated using (true);

create policy "fields_insert" on public.custom_fields for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

create policy "fields_update" on public.custom_fields for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

create policy "fields_delete" on public.custom_fields for delete
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

-- INVENTORY
create policy "inventory_select" on public.inventory
  for select to authenticated using (true);

create policy "inventory_insert" on public.inventory for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('superadmin','manager')));

create policy "inventory_update" on public.inventory for update
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('superadmin','manager')));

create policy "inventory_delete" on public.inventory for delete
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'superadmin'));

-- DISPATCHES
create policy "dispatch_select" on public.dispatches
  for select to authenticated using (true);

create policy "dispatch_insert" on public.dispatches for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('superadmin','manager','staff')));

-- ============================================================
-- SEED DATA — default categories
-- ============================================================
insert into public.categories (name, description, color) values
  ('MCB',   'Miniature Circuit Breaker',       'blue'),
  ('MCCB',  'Moulded Case Circuit Breaker',    'purple'),
  ('ACB',   'Air Circuit Breaker',             'amber'),
  ('VCB',   'Vacuum Circuit Breaker',          'teal'),
  ('Cable', 'Power & Control Cable',           'green'),
  ('Busbar','Copper / Aluminium Busbar',        'gray'),
  ('CT/PT', 'Current / Potential Transformer', 'coral'),
  ('Relay', 'Protection & Control Relay',      'pink')
on conflict (name) do nothing;

-- ============================================================
-- FUNCTION: auto-update inventory updated_at
-- ============================================================
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists inventory_updated_at on public.inventory;
create trigger inventory_updated_at
  before update on public.inventory
  for each row execute function update_updated_at();

-- ============================================================
-- FUNCTION: safe dispatch (atomic stock deduction)
-- ============================================================
create or replace function dispatch_item(item_id uuid, dispatch_qty int)
returns void as $$
begin
  update public.inventory
  set
    in_hand  = in_hand  - dispatch_qty,
    on_floor = on_floor + dispatch_qty,
    updated_at = now()
  where id = item_id
    and in_hand >= dispatch_qty;

  if not found then
    raise exception 'Insufficient stock or item not found';
  end if;
end;
$$ language plpgsql security definer;

-- ============================================================
-- FUNCTION: create profile on signup (triggered by auth)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'viewer')
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

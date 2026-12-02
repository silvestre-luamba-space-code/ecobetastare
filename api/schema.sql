-- =============================================================================
-- ECO BETA / STARE BEACH LUANDA — Unified Normalized Database Schema (PostgreSQL / Supabase)
-- Connects:
--   1. eco-beta-net (Admin Backoffice)
--   2. eco-beta-portal-do-manager (Manager & Operations Portal)
--   3. eco-beta-portal-do-agente-stare-beach (Field Agent Portal)
--   4. eco-beta-portal-do-participante (Participant Wallet & Recycling Portal)
--   5. praça-online-eco-beta (Marketplace Storefront & Checkout)
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. IDENTITIES, ROLES & SESSIONS
-- -----------------------------------------------------------------------------

create table if not exists public.users (
  id text primary key,
  name text not null,
  role text not null default 'member'
    check (role in ('user', 'member', 'agent', 'admin', 'manager', 'partner', 'staff')),
  role_label text,
  email text,
  phone text,
  nif text,
  status text not null default 'active'
    check (status in ('active', 'inactive', 'suspended')),
  points_balance bigint not null default 0 check (points_balance >= 0),
  points_accumulated bigint not null default 0 check (points_accumulated >= 0),
  points_used bigint not null default 0 check (points_used >= 0),
  total_recyclings integer not null default 0 check (total_recyclings >= 0),
  total_recycled_kg numeric(14, 3) not null default 0 check (total_recycled_kg >= 0),
  tier text not null default 'ECO START',
  school_or_station text,
  joined_at timestamptz,
  access_code_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users
  drop constraint if exists users_role_check;
alter table public.users
  add constraint users_role_check
  check (role in ('user', 'member', 'agent', 'admin', 'manager', 'partner', 'staff'));

create unique index if not exists users_phone_unique_idx
  on public.users (phone) where phone is not null and phone <> '';
create unique index if not exists users_email_unique_idx
  on public.users (lower(email)) where email is not null and email <> '';

create table if not exists public.agents (
  id text primary key,
  user_id text references public.users(id) on delete set null,
  name text not null,
  phone text not null,
  nif text,
  badge_title text,
  badge_role text,
  zone text,
  location text,
  province text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  validations integer not null default 0 check (validations >= 0),
  access_code_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists agents_phone_unique_idx on public.agents (phone);
create index if not exists agents_user_idx on public.agents (user_id) where user_id is not null;

create table if not exists public.agent_sessions (
  token_hash text primary key,
  agent_id text not null references public.agents(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists agent_sessions_expiry_idx
  on public.agent_sessions (expires_at);

create table if not exists public.participant_sessions (
  token_hash text primary key,
  user_id text not null references public.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists participant_sessions_expiry_idx
  on public.participant_sessions (expires_at);

create table if not exists public.manager_sessions (
  token_hash text primary key,
  user_id text not null references public.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists manager_sessions_expiry_idx
  on public.manager_sessions (expires_at);

create table if not exists public.marketplace_admin_sessions (
  token_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists marketplace_admin_sessions_expiry_idx
  on public.marketplace_admin_sessions (expires_at);

create table if not exists public.user_addresses (
  id text primary key,
  user_id text not null references public.users(id) on delete cascade,
  label text not null check (label in ('Casa', 'Serviço', 'Outro')),
  neighborhood text not null,
  street text not null,
  house_number text not null,
  created_at timestamptz not null default now()
);

create index if not exists user_addresses_user_idx
  on public.user_addresses (user_id, created_at desc);

create table if not exists public.agent_applications (
  id text primary key,
  user_id text not null unique references public.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  motivation text not null,
  availability text not null default '',
  reviewed_by text references public.users(id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.agent_applications
  add column if not exists reviewed_by text references public.users(id) on delete set null;
alter table public.agent_applications
  add column if not exists reviewed_at timestamptz;
alter table public.agent_applications
  add column if not exists rejection_reason text;

-- -----------------------------------------------------------------------------
-- 2. PLATFORM & MARKETPLACE SETTINGS
-- -----------------------------------------------------------------------------

create table if not exists public.platform_settings (
  id text primary key default 'platform' check (id = 'platform'),
  points_per_gram numeric(12, 4) not null default 0.5 check (points_per_gram >= 0),
  agent_points_per_gram numeric(12, 4) not null default 0.35
    check (agent_points_per_gram >= 0),
  kwanza_per_point numeric(12, 4) not null default 0.5
    check (kwanza_per_point >= 0),
  accepted_materials jsonb not null default '{"plastico": true, "vidro": true, "metal": true, "papel": true, "organico": false}'::jsonb
    check (jsonb_typeof(accepted_materials) in ('array', 'object')),
  material_labels jsonb not null default '{"plastic": "Plástico (PET / PEAD)", "glass": "Vidro", "metal": "Metal / Latas", "paper": "Papel / Cartão", "organic": "Orgânico"}'::jsonb
    check (jsonb_typeof(material_labels) = 'object'),
  points_per_kg jsonb not null default '{"plastic": 350, "glass": 350, "metal": 400, "paper": 300, "organic": 200}'::jsonb
    check (jsonb_typeof(points_per_kg) = 'object'),
  validation_email boolean not null default true,
  realtime_push boolean not null default true,
  agent_sms_alerts boolean not null default false,
  two_factor_auth boolean not null default true,
  fill_alert_threshold numeric(5, 2) not null default 85 check (fill_alert_threshold >= 50 and fill_alert_threshold <= 99),
  temp_alert_threshold numeric(5, 2) not null default 40 check (temp_alert_threshold >= 0 and temp_alert_threshold <= 100),
  recycling_rate numeric(5, 2) not null default 0 check (recycling_rate >= 0 and recycling_rate <= 100),
  recycling_target numeric(5, 2) not null default 0 check (recycling_target >= 0 and recycling_target <= 100),
  co2_avoided_tonnes numeric(12, 3) not null default 0 check (co2_avoided_tonnes >= 0),
  trees_equivalent integer not null default 0 check (trees_equivalent >= 0),
  updated_at timestamptz not null default now()
);

alter table public.platform_settings
  add column if not exists kwanza_per_point numeric(12, 4) not null default 0.5;
alter table public.platform_settings
  add column if not exists fill_alert_threshold numeric(5, 2) not null default 85;
alter table public.platform_settings
  add column if not exists temp_alert_threshold numeric(5, 2) not null default 40;
alter table public.platform_settings
  add column if not exists recycling_rate numeric(5, 2) not null default 0;
alter table public.platform_settings
  add column if not exists recycling_target numeric(5, 2) not null default 0;
alter table public.platform_settings
  add column if not exists co2_avoided_tonnes numeric(12, 3) not null default 0;
alter table public.platform_settings
  add column if not exists trees_equivalent integer not null default 0;

insert into public.platform_settings (id)
values ('platform')
on conflict (id) do nothing;

create table if not exists public.bank_settings (
  id text primary key default 'platform' check (id = 'platform'),
  bank_name text not null,
  beneficiary text not null,
  iban text not null,
  delivery_fee_kz numeric(14, 2) not null default 0 check (delivery_fee_kz >= 0),
  pickup_location text not null,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. EVENTS, SCHEDULES & DELEGATES
-- -----------------------------------------------------------------------------

create table if not exists public.events (
  id text primary key,
  title text not null,
  subtitle text,
  edition text,
  dates text,
  hours text,
  duration text,
  location text,
  sponsor text,
  partner_ministry text,
  note text,
  multiplier numeric(8, 3) not null default 1 check (multiplier > 0),
  status text not null default 'upcoming' check (status in ('active', 'upcoming', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.events add column if not exists edition text;
alter table public.events add column if not exists duration text;
alter table public.events add column if not exists sponsor text;
alter table public.events add column if not exists partner_ministry text;
alter table public.events add column if not exists note text;

create table if not exists public.schedule_items (
  id text primary key,
  event_id text references public.events(id) on delete cascade,
  agent_id text references public.agents(id) on delete set null,
  time_label text,
  time_range text,
  activity text not null,
  description text not null default '',
  responsible text not null default '',
  completed boolean not null default false,
  photo_proof_done boolean not null default false,
  proof_note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.schedule_items add column if not exists responsible text not null default '';
alter table public.schedule_items add column if not exists photo_proof_done boolean not null default false;

create index if not exists schedule_items_event_order_idx
  on public.schedule_items (event_id, sort_order);

create table if not exists public.event_delegates (
  id text primary key,
  event_id text not null references public.events(id) on delete cascade,
  user_id text references public.users(id) on delete set null,
  name text not null,
  badge_type text not null check (badge_type in ('STARE BEACH MANAGER', 'STARE BEACH TEAM', 'STARE BEACH AGENT')),
  organization text not null default '',
  role_detail text not null default '',
  phone text,
  created_at timestamptz not null default now()
);

create index if not exists event_delegates_event_idx
  on public.event_delegates (event_id);

-- -----------------------------------------------------------------------------
-- 4. ECOPOINTS, ROUTES, ALERTS, INTEGRATIONS & IMPACT DOCUMENTS
-- -----------------------------------------------------------------------------

create table if not exists public.ecopoints (
  id text primary key,
  code text not null unique,
  location text not null,
  zone text not null,
  sede text not null default 'SEDE',
  fill_pct numeric(5, 2) not null default 0 check (fill_pct >= 0 and fill_pct <= 100),
  temperature_c numeric(5, 2) not null default 25,
  connectivity text not null default 'online' check (connectivity in ('online', 'offline')),
  last_collection text not null default '',
  pickup_scheduled boolean not null default false,
  map_x numeric(6, 2) not null default 50,
  map_y numeric(6, 2) not null default 50,
  capacity_kg numeric(10, 2) not null default 500 check (capacity_kg > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ecopoints_sede_idx on public.ecopoints (sede);

create table if not exists public.collection_routes (
  id text primary key,
  code text not null unique,
  sede text not null default 'SEDE',
  vehicle text not null,
  team text not null,
  departure_time text not null,
  stops_count integer not null default 0 check (stops_count >= 0),
  distance_km numeric(8, 2) not null default 0 check (distance_km >= 0),
  fuel_saved_l numeric(8, 2) not null default 0 check (fuel_saved_l >= 0),
  time_saved_min integer not null default 0 check (time_saved_min >= 0),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.collection_route_stops (
  id bigint generated always as identity primary key,
  route_id text not null references public.collection_routes(id) on delete cascade,
  ecopoint_id text references public.ecopoints(id) on delete set null,
  stop_order integer not null check (stop_order > 0),
  ecoponto_code text not null,
  location text not null,
  fill_pct numeric(5, 2) not null default 0,
  estimated_kg numeric(10, 2) not null default 0,
  unique (route_id, stop_order)
);

create table if not exists public.operational_alerts (
  id text primary key,
  ecopoint_id text references public.ecopoints(id) on delete set null,
  ecoponto_code text,
  severity text not null check (severity in ('high', 'medium', 'low')),
  category text not null check (category in ('fill', 'temperature', 'connectivity')),
  title text not null,
  location text not null default '',
  detail text not null default '',
  acknowledged boolean not null default false,
  acknowledged_by text references public.users(id) on delete set null,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists operational_alerts_ack_idx
  on public.operational_alerts (acknowledged, created_at desc);

create table if not exists public.municipal_integrations (
  id text primary key,
  code text not null unique,
  name text not null,
  scope text not null default '',
  status text not null default 'pending' check (status in ('synced', 'pending')),
  last_sync text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.impact_documents (
  id text primary key,
  type text not null check (type in ('PDF', 'XLSX')),
  title text not null,
  subtitle text not null default '',
  published_date text not null default '',
  summary text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. DEPOSITS, RECYCLING LEDGER, POINTS LEDGER & BAG SALES
-- -----------------------------------------------------------------------------

create table if not exists public.deposits (
  id text primary key,
  user_id text references public.users(id) on delete set null,
  agent_id text references public.agents(id) on delete set null,
  event_id text references public.events(id) on delete set null,
  participant_name text not null,
  participant_type text not null default '',
  material text not null,
  description text not null default '',
  estimated_weight_grams integer not null check (estimated_weight_grams > 0),
  weight_grams integer check (weight_grams is null or weight_grams > 0),
  points_earned bigint check (points_earned is null or points_earned >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'validated', 'rejected', 'expired')),
  display_code text not null unique,
  code_hash text,
  location text not null default '',
  proof_image_url text,
  submitted_label text,
  expires_at timestamptz not null,
  validated_by text references public.agents(id) on delete set null,
  validated_at timestamptz,
  validation_note text,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists deposits_status_created_idx
  on public.deposits (status, created_at desc);
create index if not exists deposits_user_created_idx
  on public.deposits (user_id, created_at desc);

create table if not exists public.recycling_transactions (
  id text primary key,
  deposit_id text references public.deposits(id) on delete set null,
  user_id text references public.users(id) on delete set null,
  agent_id text references public.agents(id) on delete set null,
  user_name text not null,
  agent_name text not null default '',
  material text not null,
  weight_grams integer not null check (weight_grams >= 0),
  points bigint not null default 0 check (points >= 0),
  status text not null default 'pending' check (status in ('approved', 'pending', 'rejected')),
  summary_text text not null default '',
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.recycling_transactions
  add column if not exists deposit_id text references public.deposits(id) on delete set null;

create index if not exists recycling_transactions_user_date_idx
  on public.recycling_transactions (user_id, occurred_at desc);
create index if not exists recycling_transactions_status_date_idx
  on public.recycling_transactions (status, occurred_at desc);

create table if not exists public.points_transactions (
  id text primary key,
  user_id text references public.users(id) on delete set null,
  created_by_agent text references public.agents(id) on delete set null,
  type text not null check (type in ('credit', 'debit', 'withdrawal', 'redeem')),
  title text,
  reason text,
  amount bigint not null check (amount >= 0),
  balance_change bigint not null,
  points bigint,
  kwanza_value numeric(14, 2),
  weight_kg numeric(14, 3),
  status text check (status is null or status in ('active', 'used', 'expired')),
  reference_code text,
  reference_type text,
  reference_id text,
  atm_code text,
  atm_pin_hash text,
  created_at timestamptz not null default now()
);

create index if not exists points_transactions_user_date_idx
  on public.points_transactions (user_id, created_at desc);
create index if not exists points_transactions_reference_idx
  on public.points_transactions (reference_type, reference_id);

create table if not exists public.bag_sales (
  id text primary key,
  agent_id text references public.agents(id) on delete set null,
  item_type text not null check (item_type in ('resma', 'sacola', 'passe')),
  item_label text not null,
  quantity integer not null check (quantity > 0),
  unit_price_aoa numeric(14, 2) not null check (unit_price_aoa >= 0),
  total_aoa numeric(14, 2) not null check (total_aoa >= 0),
  commission_aoa numeric(14, 2) not null default 0 check (commission_aoa >= 0),
  buyer_name text not null,
  location text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists bag_sales_agent_date_idx
  on public.bag_sales (agent_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 6. MARKETPLACE CATALOG, REWARDS, ORDERS & PROOFS
-- -----------------------------------------------------------------------------

create table if not exists public.products (
  id text primary key,
  name text not null,
  description text not null default '',
  category text not null default '',
  vendor text not null default '',
  stock integer not null default 0 check (stock >= 0),
  price_points bigint,
  price_money_kz numeric(14, 2),
  normal_price_kz numeric(14, 2),
  unit_cost_kz numeric(14, 2),
  planned_daily_production integer check (
    planned_daily_production is null or planned_daily_production >= 0
  ),
  produced_today integer check (produced_today is null or produced_today >= 0),
  discount_enabled boolean not null default false,
  discount_points_required bigint,
  discount_kz numeric(14, 2),
  rating numeric(3, 2),
  prep_time text,
  delivery_fee_kz numeric(14, 2),
  ingredients text[] not null default '{}',
  allergens text[] not null default '{}',
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_active_category_idx
  on public.products (active, category);

create table if not exists public.rewards (
  id text primary key,
  product_id text references public.products(id) on delete set null,
  title text not null,
  category text not null default '',
  description text not null default '',
  points_cost bigint not null check (points_cost >= 0),
  kwanza_equivalent numeric(14, 2) not null default 0,
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rewards
  add column if not exists product_id text references public.products(id) on delete set null;

create table if not exists public.orders (
  id text primary key,
  order_code text not null unique,
  user_id text references public.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null default '',
  payment_method text not null check (payment_method in ('manual', 'points')),
  payment_status text not null
    check (payment_status in ('pending', 'review', 'approved', 'rejected', 'not_required')),
  status text not null
    check (status in ('awaiting_payment', 'processing', 'confirmed', 'ready', 'delivered', 'cancelled')),
  delivery_type text not null check (delivery_type in ('pickup', 'delivery')),
  points_total bigint not null default 0 check (points_total >= 0),
  subtotal_kz numeric(14, 2),
  delivery_fee_kz numeric(14, 2),
  money_total_kz numeric(14, 2),
  address_street text,
  address_municipality text,
  address_province text,
  address_reference text,
  payment_rejection_reason text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_date_idx on public.orders (user_id, created_at desc);
create index if not exists orders_payment_status_idx on public.orders (payment_status, updated_at desc);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id text not null references public.orders(id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price_money_kz numeric(14, 2),
  unit_price_points bigint,
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.order_proofs (
  id text primary key,
  order_id text not null references public.orders(id) on delete cascade,
  user_id text references public.users(id) on delete set null,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_at timestamptz not null default now()
);

create index if not exists order_proofs_order_idx on public.order_proofs (order_id);

create sequence if not exists public.marketplace_order_code_seq;

-- -----------------------------------------------------------------------------
-- 7. ADMIN NOTIFICATIONS & LIVE LEADERBOARD VIEW
-- -----------------------------------------------------------------------------

create table if not exists public.notifications (
  id text primary key,
  title text not null,
  description text not null default '',
  is_read boolean not null default false,
  target_tab text not null
    check (target_tab in ('dashboard', 'users', 'agents', 'market', 'reports', 'settings')),
  created_at timestamptz not null default now()
);

create index if not exists notifications_unread_date_idx
  on public.notifications (is_read, created_at desc);

-- Clean up deprecated duplicate tables from early prototypes if present.
drop table if exists public.payment_reviews cascade;
drop table if exists public.admin_credentials cascade;
drop table if exists public.community_leaderboard cascade;

create or replace view public.community_leaderboard as
select
  u.id,
  u.name,
  case
    when u.total_recycled_kg >= 50 then 'ECO OURO'
    when u.total_recycled_kg >= 15 then 'ECO PRATA'
    else 'ECO START'
  end as tier,
  u.points_balance,
  u.total_recycled_kg,
  u.id as reference_code,
  case
    when u.total_recycled_kg > 0 then 'Reciclou ' || round(u.total_recycled_kg, 1)::text || ' kg acumulados'
    else 'Participante inscrito no portal'
  end as last_activity
from public.users u
where u.status = 'active'
  and u.role in ('user', 'member')
order by u.points_balance desc;

-- -----------------------------------------------------------------------------
-- 8. ATOMIC DATABASE FUNCTIONS (RPCs)
-- -----------------------------------------------------------------------------

drop function if exists public.create_agent_deposit(
  text, text, text, text, text, text, text, integer, text, text, text, text, timestamptz
);

create or replace function public.create_agent_deposit(
  p_user_id text,
  p_deposit_id text,
  p_agent_id text,
  p_participant_name text,
  p_participant_type text,
  p_material text,
  p_description text,
  p_estimated_weight_grams integer,
  p_display_code text,
  p_code_hash text,
  p_location text,
  p_submitted_label text,
  p_expires_at timestamptz,
  p_participant_phone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  created_deposit public.deposits%rowtype;
  resolved_user_id text;
  resolved_name text := p_participant_name;
begin
  if not exists (
    select 1 from public.agents
    where id = p_agent_id and status = 'active'
  ) then
    raise exception 'Agent account is unavailable.' using errcode = 'P0002';
  end if;

  if p_participant_phone is not null and length(trim(p_participant_phone)) > 0 then
    select id, name into resolved_user_id, resolved_name
    from public.users
    where phone = trim(p_participant_phone)
      and status = 'active'
    limit 1;
  end if;

  if resolved_user_id is null then
    resolved_user_id := p_user_id;
    insert into public.users (id, name, phone, role, role_label, status, joined_at)
    values (
      resolved_user_id,
      p_participant_name,
      nullif(trim(coalesce(p_participant_phone, '')), ''),
      'member',
      p_participant_type,
      'active',
      now()
    );
  end if;

  insert into public.deposits (
    id,
    user_id,
    agent_id,
    participant_name,
    participant_type,
    material,
    description,
    estimated_weight_grams,
    status,
    display_code,
    code_hash,
    location,
    submitted_label,
    expires_at
  )
  values (
    p_deposit_id,
    resolved_user_id,
    p_agent_id,
    resolved_name,
    p_participant_type,
    p_material,
    p_description,
    p_estimated_weight_grams,
    'pending',
    p_display_code,
    p_code_hash,
    p_location,
    p_submitted_label,
    p_expires_at
  )
  returning * into created_deposit;

  return to_jsonb(created_deposit);
end;
$$;

revoke all on function public.create_agent_deposit(
  text, text, text, text, text, text, text, integer, text, text, text, text, timestamptz, text
) from public, anon, authenticated;
grant execute on function public.create_agent_deposit(
  text, text, text, text, text, text, text, integer, text, text, text, text, timestamptz, text
) to service_role;

create or replace function public.validate_agent_deposit(
  p_deposit_id text,
  p_agent_id text,
  p_weight_grams integer,
  p_note text,
  p_points_per_gram numeric,
  p_points_transaction_id text,
  p_recycling_transaction_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  target_deposit public.deposits%rowtype;
  event_multiplier numeric := 1;
  awarded_points bigint;
  validation_time timestamptz := now();
  new_total_kg numeric(14, 3);
  new_tier text;
  agent_name_val text;
begin
  select * into target_deposit
  from public.deposits
  where id = p_deposit_id
  for update;

  if not found
    or target_deposit.status <> 'pending'
    or target_deposit.expires_at <= validation_time
  then
    raise exception 'Deposit not found, expired, or already processed.'
      using errcode = 'P0002';
  end if;
  if target_deposit.agent_id is not null
    and target_deposit.agent_id <> p_agent_id
  then
    raise exception 'Deposit is assigned to another agent.'
      using errcode = '42501';
  end if;
  if target_deposit.user_id is null or not exists (
    select 1 from public.users
    where id = target_deposit.user_id and status = 'active'
  ) then
    raise exception 'Participant account is unavailable.'
      using errcode = '23503';
  end if;
  if p_weight_grams <= 0 or p_weight_grams > 100000 or p_points_per_gram < 0 then
    raise exception 'Invalid weight or points rate.' using errcode = '22023';
  end if;

  select name into agent_name_val
  from public.agents
  where id = p_agent_id;

  if target_deposit.event_id is not null then
    select coalesce(multiplier, 1) into event_multiplier
    from public.events
    where id = target_deposit.event_id and status <> 'inactive';
    if not found then
      event_multiplier := 1;
    end if;
  end if;

  awarded_points := floor(p_weight_grams * p_points_per_gram * event_multiplier)::bigint;

  update public.deposits
  set status = 'validated',
      weight_grams = p_weight_grams,
      points_earned = awarded_points,
      validated_by = p_agent_id,
      validated_at = validation_time,
      validation_note = left(coalesce(p_note, ''), 300),
      agent_id = p_agent_id,
      code_hash = null,
      updated_at = validation_time
  where id = target_deposit.id;

  update public.users
  set points_balance = points_balance + awarded_points,
      points_accumulated = points_accumulated + awarded_points,
      total_recyclings = total_recyclings + 1,
      total_recycled_kg = total_recycled_kg + (p_weight_grams::numeric / 1000),
      updated_at = validation_time
  where id = target_deposit.user_id
  returning total_recycled_kg into new_total_kg;

  new_tier := case
    when new_total_kg >= 50 then 'ECO OURO'
    when new_total_kg >= 15 then 'ECO PRATA'
    else 'ECO START'
  end;

  update public.users
  set tier = new_tier
  where id = target_deposit.user_id;

  insert into public.points_transactions (
    id,
    user_id,
    created_by_agent,
    type,
    title,
    reason,
    amount,
    balance_change,
    points,
    weight_kg,
    status,
    reference_code,
    reference_type,
    reference_id,
    created_at
  )
  values (
    p_points_transaction_id,
    target_deposit.user_id,
    p_agent_id,
    'credit',
    'Pontos de reciclagem',
    'deposit',
    awarded_points,
    awarded_points,
    awarded_points,
    p_weight_grams::numeric / 1000,
    'active',
    target_deposit.display_code,
    'deposit',
    target_deposit.id,
    validation_time
  );

  insert into public.recycling_transactions (
    id,
    deposit_id,
    user_id,
    agent_id,
    user_name,
    agent_name,
    material,
    weight_grams,
    points,
    status,
    summary_text,
    occurred_at,
    created_at
  )
  values (
    p_recycling_transaction_id,
    target_deposit.id,
    target_deposit.user_id,
    p_agent_id,
    target_deposit.participant_name,
    coalesce(agent_name_val, ''),
    target_deposit.material,
    p_weight_grams,
    awarded_points,
    'approved',
    'Recolha validada: ' || target_deposit.material,
    validation_time,
    validation_time
  );

  update public.agents
  set validations = validations + 1,
      updated_at = validation_time
  where id = p_agent_id;

  insert into public.notifications (id, title, description, is_read, target_tab, created_at)
  values (
    'notif-' || gen_random_uuid()::text,
    'Depósito validado',
    target_deposit.participant_name || ' · ' || round((p_weight_grams::numeric / 1000), 2)::text || ' kg (+' || awarded_points::text || ' PTS)',
    false,
    'reports',
    validation_time
  );

  return jsonb_build_object(
    'id', target_deposit.id,
    'participantName', target_deposit.participant_name,
    'material', target_deposit.material,
    'weightGrams', p_weight_grams,
    'pointsEarned', awarded_points,
    'validatedAt', validation_time
  );
end;
$$;

revoke all on function public.validate_agent_deposit(
  text, text, integer, text, numeric, text, text
) from public, anon, authenticated;
grant execute on function public.validate_agent_deposit(
  text, text, integer, text, numeric, text, text
) to service_role;

create or replace function public.review_agent_application(
  p_application_id text,
  p_decision text,
  p_reviewer_id text,
  p_rejection_reason text default '',
  p_new_agent_id text default null,
  p_access_code_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  app_row public.agent_applications%rowtype;
  applicant public.users%rowtype;
  created_agent_id text;
  review_time timestamptz := now();
begin
  if p_decision not in ('approve', 'reject') then
    raise exception 'Invalid decision.' using errcode = '22023';
  end if;

  select * into app_row
  from public.agent_applications
  where id = p_application_id
  for update;

  if not found or app_row.status <> 'pending' then
    raise exception 'Agent application not found or already reviewed.' using errcode = 'P0002';
  end if;

  select * into applicant
  from public.users
  where id = app_row.user_id
  for update;

  if not found then
    raise exception 'Applicant user not found.' using errcode = 'P0002';
  end if;

  if p_decision = 'reject' then
    update public.agent_applications
    set status = 'rejected',
        reviewed_by = p_reviewer_id,
        reviewed_at = review_time,
        rejection_reason = nullif(left(trim(coalesce(p_rejection_reason, '')), 400), ''),
        updated_at = review_time
    where id = app_row.id;

    return jsonb_build_object('applicationId', app_row.id, 'status', 'rejected');
  end if;

  update public.agent_applications
  set status = 'approved',
      reviewed_by = p_reviewer_id,
      reviewed_at = review_time,
      updated_at = review_time
  where id = app_row.id;

  update public.users
  set role = 'agent',
      role_label = 'AGENTE DE VALIDAÇÃO',
      updated_at = review_time
  where id = applicant.id;

  select id into created_agent_id
  from public.agents
  where user_id = applicant.id or (applicant.phone is not null and phone = applicant.phone)
  limit 1;

  if created_agent_id is null then
    created_agent_id := coalesce(p_new_agent_id, 'agent-' || gen_random_uuid()::text);
    insert into public.agents (
      id, user_id, name, phone, nif, badge_title, badge_role, zone, location, province, status, validations, access_code_hash
    )
    values (
      created_agent_id,
      applicant.id,
      upper(applicant.name),
      coalesce(applicant.phone, ''),
      applicant.nif,
      'STARE SCHOOL AGENT',
      'AGENTE REGIONAL',
      coalesce(nullif(app_row.availability, ''), 'Luanda'),
      coalesce(nullif(app_row.availability, ''), 'Luanda'),
      'Luanda',
      'active',
      0,
      coalesce(p_access_code_hash, applicant.access_code_hash)
    );
  else
    update public.agents
    set user_id = applicant.id,
        status = 'active',
        access_code_hash = coalesce(access_code_hash, p_access_code_hash, applicant.access_code_hash),
        updated_at = review_time
    where id = created_agent_id;
  end if;

  return jsonb_build_object(
    'applicationId', app_row.id,
    'status', 'approved',
    'agentId', created_agent_id,
    'userId', applicant.id
  );
end;
$$;

revoke all on function public.review_agent_application(
  text, text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.review_agent_application(
  text, text, text, text, text, text
) to service_role;

create or replace function public.create_marketplace_order(
  p_order_id text,
  p_user_id text,
  p_payment_method text,
  p_delivery_type text,
  p_address jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  buyer public.users%rowtype;
  item jsonb;
  product public.products%rowtype;
  item_quantity integer;
  order_items jsonb := '[]'::jsonb;
  total_points bigint := 0;
  subtotal_kz numeric(14, 2) := 0;
  delivery_fee numeric(14, 2) := 0;
  new_order_code text;
  new_status text;
  new_payment_status text;
begin
  if p_payment_method not in ('manual', 'points')
    or p_delivery_type not in ('pickup', 'delivery')
    or (p_payment_method = 'points' and p_delivery_type <> 'pickup')
    or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) < 1
    or jsonb_array_length(p_items) > 20
  then
    raise exception 'Invalid order details.' using errcode = '22023';
  end if;

  select * into buyer
  from public.users
  where id = p_user_id and status = 'active'
  for update;
  if not found or buyer.role not in ('user', 'member', 'agent') then
    raise exception 'Participant account is unavailable.' using errcode = '42501';
  end if;

  if p_delivery_type = 'delivery' and (
    coalesce(p_address->>'street', '') = ''
    or coalesce(p_address->>'municipality', '') = ''
    or coalesce(p_address->>'province', '') = ''
  ) then
    raise exception 'A complete delivery address is required.' using errcode = '22023';
  end if;

  if p_delivery_type = 'delivery' then
    select delivery_fee_kz into delivery_fee
    from public.bank_settings where id = 'platform';
    if not found then
      raise exception 'Marketplace settings are not configured.' using errcode = 'P0001';
    end if;
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_quantity := (item->>'quantity')::integer;
    if item_quantity < 1 or item_quantity > 50 then
      raise exception 'Invalid product quantity.' using errcode = '22023';
    end if;

    select * into product
    from public.products
    where id = item->>'productId' and active = true
    for update;
    if not found or product.stock < item_quantity then
      raise exception 'Product unavailable or stock insufficient.' using errcode = 'P0002';
    end if;
    if p_payment_method = 'manual' and product.price_money_kz is null then
      raise exception 'Product has no cash price.' using errcode = '22023';
    end if;
    if p_payment_method = 'points' and coalesce(product.price_points, 0) < 1 then
      raise exception 'Product cannot be redeemed with points.' using errcode = '22023';
    end if;

    subtotal_kz := subtotal_kz + coalesce(product.price_money_kz, 0) * item_quantity;
    total_points := total_points + coalesce(product.price_points, 0) * item_quantity;
    update public.products
    set stock = stock - item_quantity, updated_at = now()
    where id = product.id;

    order_items := order_items || jsonb_build_array(jsonb_build_object(
      'productId', product.id,
      'name', product.name,
      'quantity', item_quantity,
      'unitPriceMoneyKz', product.price_money_kz,
      'unitPricePoints', product.price_points,
      'image', product.image_url
    ));
  end loop;

  if p_payment_method = 'points' and buyer.points_balance < total_points then
    raise exception 'Insufficient points balance.' using errcode = 'P0002';
  end if;

  new_order_code := 'MKT-' || lpad(nextval('public.marketplace_order_code_seq')::text, 6, '0');
  new_status := case when p_payment_method = 'points' then 'confirmed' else 'awaiting_payment' end;
  new_payment_status := case when p_payment_method = 'points' then 'not_required' else 'pending' end;

  insert into public.orders (
    id, order_code, user_id, customer_name, customer_phone, payment_method,
    payment_status, status, delivery_type, points_total, subtotal_kz,
    delivery_fee_kz, money_total_kz, address_street, address_municipality,
    address_province, address_reference
  )
  values (
    p_order_id, new_order_code, buyer.id, buyer.name, coalesce(buyer.phone, ''),
    p_payment_method, new_payment_status, new_status, p_delivery_type,
    case when p_payment_method = 'points' then total_points else 0 end,
    case when p_payment_method = 'manual' then subtotal_kz end,
    case when p_payment_method = 'manual' then delivery_fee end,
    case when p_payment_method = 'manual' then subtotal_kz + delivery_fee end,
    p_address->>'street', p_address->>'municipality',
    p_address->>'province', p_address->>'reference'
  );

  for item in select value from jsonb_array_elements(order_items)
  loop
    insert into public.order_items (
      order_id, product_id, product_name, quantity,
      unit_price_money_kz, unit_price_points, image_url
    )
    values (
      p_order_id, item->>'productId', item->>'name', (item->>'quantity')::integer,
      (item->>'unitPriceMoneyKz')::numeric, (item->>'unitPricePoints')::bigint,
      item->>'image'
    );
  end loop;

  if p_payment_method = 'points' then
    update public.users
    set points_balance = points_balance - total_points,
        points_used = points_used + total_points,
        updated_at = now()
    where id = buyer.id;

    insert into public.points_transactions (
      id, user_id, type, title, reason, amount, balance_change, points,
      kwanza_value, status, reference_code, reference_type, reference_id
    )
    values (
      'tx-' || gen_random_uuid()::text, buyer.id, 'redeem',
      'Compra na Praça Online', 'Resgate de pontos na Praça Online',
      total_points, -total_points, total_points, 0, 'active',
      new_order_code, 'marketplace_order', p_order_id
    );
  end if;

  return jsonb_build_object(
    'orderId', p_order_id,
    'orderCode', new_order_code,
    'updatedPointsBalance',
      case when p_payment_method = 'points' then buyer.points_balance - total_points
      else buyer.points_balance end,
    'items', order_items
  );
end;
$$;

revoke all on function public.create_marketplace_order(
  text, text, text, text, jsonb, jsonb
) from public, anon, authenticated;
grant execute on function public.create_marketplace_order(
  text, text, text, text, jsonb, jsonb
) to service_role;

create or replace function public.record_marketplace_order_proof(
  p_order_id text,
  p_user_id text,
  p_proof_id text,
  p_file_name text,
  p_storage_path text,
  p_mime_type text,
  p_size_bytes bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  order_row public.orders%rowtype;
begin
  update public.orders
  set payment_status = 'review', status = 'awaiting_payment',
      payment_rejection_reason = null, updated_at = now()
  where id = p_order_id
    and user_id = p_user_id
    and payment_method = 'manual'
    and payment_status in ('pending', 'rejected')
  returning * into order_row;

  if not found then
    raise exception 'Order does not accept a payment proof.' using errcode = 'P0002';
  end if;

  insert into public.order_proofs (
    id, order_id, user_id, file_name, storage_path, mime_type, size_bytes
  )
  values (
    p_proof_id, p_order_id, p_user_id, p_file_name, p_storage_path,
    p_mime_type, p_size_bytes
  );

  insert into public.notifications (id, title, description, is_read, target_tab)
  values (
    'notif-' || gen_random_uuid()::text,
    'Novo comprovativo · #' || order_row.order_code,
    order_row.customer_name || ' enviou um comprovativo para validação.',
    false,
    'market'
  );
end;
$$;

revoke all on function public.record_marketplace_order_proof(
  text, text, text, text, text, text, bigint
) from public, anon, authenticated;
grant execute on function public.record_marketplace_order_proof(
  text, text, text, text, text, text, bigint
) to service_role;

create or replace function public.review_marketplace_order(
  p_order_id text,
  p_decision text,
  p_reason text,
  p_reviewer text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_decision not in ('approve', 'reject')
    or (p_decision = 'reject' and length(trim(p_reason)) < 5)
  then
    raise exception 'Invalid payment review.' using errcode = '22023';
  end if;

  update public.orders
  set payment_status = case when p_decision = 'approve' then 'approved' else 'rejected' end,
      status = case when p_decision = 'approve' then 'confirmed' else 'awaiting_payment' end,
      payment_rejection_reason = case when p_decision = 'reject' then left(trim(p_reason), 400) else null end,
      reviewed_by = p_reviewer,
      reviewed_at = now(),
      updated_at = now()
  where id = p_order_id and payment_method = 'manual' and payment_status = 'review';
  if not found then
    raise exception 'Order is not awaiting payment review.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.review_marketplace_order(text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.review_marketplace_order(text, text, text, text)
  to service_role;

create or replace function public.credit_marketplace_points(
  p_user_id text,
  p_amount bigint,
  p_reason text,
  p_transaction_id text,
  p_reference_code text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_amount < 50 or p_amount > 100000 or length(trim(p_reason)) < 4 then
    raise exception 'Invalid points credit.' using errcode = '22023';
  end if;
  update public.users
  set points_balance = points_balance + p_amount,
      points_accumulated = points_accumulated + p_amount,
      updated_at = now()
  where id = p_user_id and status = 'active' and role in ('user', 'member', 'agent');
  if not found then
    raise exception 'Participant account is unavailable.' using errcode = 'P0002';
  end if;
  insert into public.points_transactions (
    id, user_id, type, title, reason, amount, balance_change, points,
    status, reference_code, reference_type
  )
  values (
    p_transaction_id, p_user_id, 'credit', left(trim(p_reason), 180),
    left(trim(p_reason), 180), p_amount, p_amount, p_amount, 'active',
    p_reference_code, 'admin_credit'
  );
end;
$$;

revoke all on function public.credit_marketplace_points(text, bigint, text, text, text)
  from public, anon, authenticated;
grant execute on function public.credit_marketplace_points(text, bigint, text, text, text)
  to service_role;

create or replace function public.withdraw_participant_points(
  p_user_id text,
  p_points bigint,
  p_transaction_id text,
  p_reference_code text,
  p_atm_code text,
  p_atm_pin_hash text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  kz_rate numeric(12, 4) := 0.5;
begin
  if p_points < 500 then
    raise exception 'Minimum withdrawal is 500 points.' using errcode = '22023';
  end if;

  select coalesce(kwanza_per_point, 0.5) into kz_rate
  from public.platform_settings
  where id = 'platform';

  update public.users
  set points_balance = points_balance - p_points,
      points_used = points_used + p_points,
      updated_at = now()
  where id = p_user_id
    and status = 'active'
    and points_balance >= p_points;

  if not found then
    raise exception 'Insufficient balance or unavailable account.' using errcode = 'P0002';
  end if;

  insert into public.points_transactions (
    id, user_id, type, title, amount, balance_change, points, kwanza_value,
    weight_kg, status, reference_code, reference_type, atm_code, atm_pin_hash
  )
  values (
    p_transaction_id, p_user_id, 'withdrawal', 'Levantamento ATM Sem Cartão',
    p_points, -p_points, p_points, round(p_points * kz_rate, 2), 0, 'active',
    p_reference_code, 'withdrawal', p_atm_code, p_atm_pin_hash
  );
end;
$$;

revoke all on function public.withdraw_participant_points(
  text, bigint, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.withdraw_participant_points(
  text, bigint, text, text, text, text
) to service_role;

create or replace function public.redeem_participant_reward(
  p_user_id text,
  p_reward_id text,
  p_transaction_id text,
  p_reference_code text,
  p_voucher_code text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_reward public.rewards%rowtype;
  target_product public.products%rowtype;
  kz_rate numeric(12, 4) := 0.5;
  cost_points bigint;
  item_title text;
  kz_equiv numeric(14, 2);
  ref_type text;
begin
  select coalesce(kwanza_per_point, 0.5) into kz_rate
  from public.platform_settings
  where id = 'platform';

  select * into target_reward
  from public.rewards
  where id = p_reward_id and active = true
  for update;

  if found then
    if target_reward.stock <= 0 then
      raise exception 'Reward is unavailable.' using errcode = 'P0002';
    end if;
    cost_points := target_reward.points_cost;
    item_title := target_reward.title;
    kz_equiv := target_reward.kwanza_equivalent;
    ref_type := 'reward';

    update public.rewards
    set stock = stock - 1, updated_at = now()
    where id = target_reward.id;
  else
    select * into target_product
    from public.products
    where id = p_reward_id and active = true and coalesce(price_points, 0) > 0
    for update;

    if not found or target_product.stock <= 0 then
      raise exception 'Reward is unavailable.' using errcode = 'P0002';
    end if;
    cost_points := target_product.price_points;
    item_title := target_product.name;
    kz_equiv := coalesce(target_product.price_money_kz, round(cost_points * kz_rate, 2));
    ref_type := 'product';

    update public.products
    set stock = stock - 1, updated_at = now()
    where id = target_product.id;
  end if;

  update public.users
  set points_balance = points_balance - cost_points,
      points_used = points_used + cost_points,
      updated_at = now()
  where id = p_user_id
    and status = 'active'
    and points_balance >= cost_points;

  if not found then
    raise exception 'Insufficient balance or unavailable account.' using errcode = 'P0002';
  end if;

  insert into public.points_transactions (
    id, user_id, type, title, amount, balance_change, points, kwanza_value,
    weight_kg, status, reference_code, reference_type, reference_id, atm_code
  )
  values (
    p_transaction_id, p_user_id, 'redeem',
    'Praça Online · ' || item_title,
    cost_points, -cost_points,
    cost_points, kz_equiv, 0,
    'active', p_reference_code, ref_type, p_reward_id, p_voucher_code
  );
end;
$$;

revoke all on function public.redeem_participant_reward(
  text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.redeem_participant_reward(
  text, text, text, text, text
) to service_role;

-- -----------------------------------------------------------------------------
-- 9. LEGACY GENERIC KV TABLE (Optional compatibility for /api/v1 smoke checks)
-- -----------------------------------------------------------------------------

create table if not exists public.api_records (
  id uuid primary key,
  app text not null check (app in ('manager', 'agent', 'participant', 'marketplace')),
  resource text not null,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.api_records
  drop constraint if exists api_records_resource_check;
alter table public.api_records
  add constraint api_records_resource_check check (
    resource in (
      'users', 'agents', 'deposits', 'transactions', 'products', 'orders',
      'events', 'rewards', 'settings', 'schedules', 'bag-sales', 'notifications',
      'ecopoints', 'routes', 'alerts', 'integrations', 'documents', 'history'
    )
  );

create index if not exists api_records_scope_created_idx
  on public.api_records (app, resource, created_at desc);

-- -----------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (Server-side secret key accesses all tables)
-- -----------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.agents enable row level security;
alter table public.agent_sessions enable row level security;
alter table public.participant_sessions enable row level security;
alter table public.manager_sessions enable row level security;
alter table public.marketplace_admin_sessions enable row level security;
alter table public.user_addresses enable row level security;
alter table public.agent_applications enable row level security;
alter table public.platform_settings enable row level security;
alter table public.bank_settings enable row level security;
alter table public.events enable row level security;
alter table public.schedule_items enable row level security;
alter table public.event_delegates enable row level security;
alter table public.ecopoints enable row level security;
alter table public.collection_routes enable row level security;
alter table public.collection_route_stops enable row level security;
alter table public.operational_alerts enable row level security;
alter table public.municipal_integrations enable row level security;
alter table public.impact_documents enable row level security;
alter table public.deposits enable row level security;
alter table public.recycling_transactions enable row level security;
alter table public.points_transactions enable row level security;
alter table public.bag_sales enable row level security;
alter table public.products enable row level security;
alter table public.rewards enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_proofs enable row level security;
alter table public.notifications enable row level security;
alter table public.api_records enable row level security;

-- -----------------------------------------------------------------------------
-- 11. PRIVATE STORAGE BUCKET FOR PAYMENT PROOFS
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('order-proofs', 'order-proofs', false)
on conflict (id) do nothing;

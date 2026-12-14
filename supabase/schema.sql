-- ANA · Schéma Supabase (Postgres + Realtime)
-- Copie et exécute ce script dans l'éditeur SQL de ton projet Supabase.

create extension if not exists pgcrypto;

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  deadline timestamptz,
  mobile_money_info text,
  mobile_money_link text,
  admin_pin text not null default '1234',
  menu jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  client_token text not null,
  person_name text not null,
  items jsonb not null default '[]'::jsonb,
  note text,
  paid boolean not null default false,
  amount_given integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_code on public.sessions(code);
create index if not exists idx_orders_session_id on public.orders(session_id);

-- Activer Row Level Security (accès via lien de session)
alter table public.sessions enable row level security;
alter table public.orders enable row level security;

drop policy if exists "sessions_public_all" on public.sessions;
create policy "sessions_public_all"
  on public.sessions
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "orders_public_all" on public.orders;
create policy "orders_public_all"
  on public.orders
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Activer Supabase Realtime sur les deux tables
alter publication supabase_realtime add table public.sessions;
alter publication supabase_realtime add table public.orders;

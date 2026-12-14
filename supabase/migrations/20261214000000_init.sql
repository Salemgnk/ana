-- ANA · Schéma Supabase sécurisé
-- Les tables ne sont PAS accessibles directement par la clé publique :
-- tout passe par des fonctions SECURITY DEFINER qui vérifient le code de session,
-- le jeton du participant ou le PIN organisateur (haché avec bcrypt).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tables

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  deadline timestamptz,
  mobile_money_info text,
  mobile_money_link text,
  admin_pin_hash text not null,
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

create index if not exists idx_orders_session_id on public.orders(session_id);
create index if not exists idx_orders_client_token on public.orders(client_token);

-- RLS activé sans aucune policy = aucun accès direct via l'API REST.
alter table public.sessions enable row level security;
alter table public.orders enable row level security;
revoke all on public.sessions from anon, authenticated;
revoke all on public.orders from anon, authenticated;

-- ---------------------------------------------------------------- helpers internes

create or replace function public._session_json(s public.sessions)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', s.id,
    'code', s.code,
    'title', s.title,
    'status', s.status,
    'deadline', s.deadline,
    'mobile_money_info', s.mobile_money_info,
    'mobile_money_link', s.mobile_money_link,
    'menu', s.menu,
    'created_at', s.created_at
  );
$$;

create or replace function public._order_json(o public.orders, include_token boolean default false)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', o.id,
    'person_name', o.person_name,
    'items', o.items,
    'note', o.note,
    'paid', o.paid,
    'amount_given', o.amount_given,
    'created_at', o.created_at,
    'by_organizer', o.client_token = 'organisateur'
  ) || case when include_token then jsonb_build_object('client_token', o.client_token) else '{}'::jsonb end;
$$;

create or replace function public._get_session(p_code text)
returns public.sessions
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s public.sessions;
begin
  select * into s from public.sessions where code = upper(trim(p_code));
  if not found then
    raise exception 'Session introuvable.' using errcode = 'P0002';
  end if;
  return s;
end;
$$;

create or replace function public._check_admin(p_code text, p_pin text)
returns public.sessions
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  s public.sessions;
begin
  s := public._get_session(p_code);
  if p_pin is null or s.admin_pin_hash <> crypt(p_pin, s.admin_pin_hash) then
    raise exception 'Code PIN incorrect.' using errcode = '28000';
  end if;
  return s;
end;
$$;

-- Recalcule chaque ligne à partir du menu de la session (prix, libellé, piment).
create or replace function public._price_items(p_menu jsonb, p_items jsonb)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  it jsonb;
  m jsonb;
  qty integer;
  result jsonb := '[]'::jsonb;
  prefix text;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Commande invalide.';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    qty := coalesce((it->>'quantity')::integer, 0);
    if qty < 1 or qty > 50 then
      raise exception 'Quantité invalide.';
    end if;

    select e into m
    from jsonb_array_elements(p_menu) e
    where e->>'id' = it->>'menuItemId'
    limit 1;

    if m is null then
      raise exception 'Article inconnu dans le menu.';
    end if;
    if coalesce((m->>'available')::boolean, true) = false then
      raise exception '« % » n''est plus disponible.', m->>'name';
    end if;

    prefix := case m->>'category'
      when 'pain-sucre' then 'Pain sucré · '
      when 'pain-sale' then 'Pain salé · '
      else '' end;

    result := result || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'menuItemId', m->>'id',
      'label', prefix || (m->>'name') || coalesce(' (' || (m->>'variantLabel') || ')', ''),
      'category', m->>'category',
      'spicy', m->'spicy',
      'unitPrice', (m->>'price')::integer,
      'quantity', qty
    )));
  end loop;

  if jsonb_array_length(result) = 0 then
    raise exception 'La commande est vide.';
  end if;
  return result;
end;
$$;

create or replace function public._clean_name(p_name text)
returns text
language plpgsql
immutable
as $$
declare
  n text := left(trim(coalesce(p_name, '')), 40);
begin
  if n = '' then
    raise exception 'Indique ton prénom.';
  end if;
  return n;
end;
$$;

-- ---------------------------------------------------------------- API participant

create or replace function public.get_session(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public._session_json(public._get_session(p_code));
end;
$$;

create or replace function public.get_my_orders(p_code text, p_client_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s public.sessions;
begin
  s := public._get_session(p_code);
  return coalesce((
    select jsonb_agg(public._order_json(o) order by o.created_at desc)
    from public.orders o
    where o.session_id = s.id and o.client_token = p_client_token
  ), '[]'::jsonb);
end;
$$;

create or replace function public.place_order(
  p_code text,
  p_client_token text,
  p_person_name text,
  p_items jsonb,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
  o public.orders;
begin
  s := public._get_session(p_code);
  if s.status <> 'open' or (s.deadline is not null and now() > s.deadline) then
    raise exception 'Les commandes sont clôturées.';
  end if;
  if p_client_token is null or length(p_client_token) < 16 or p_client_token = 'organisateur' then
    raise exception 'Jeton participant invalide.';
  end if;

  insert into public.orders (session_id, client_token, person_name, items, note)
  values (
    s.id,
    p_client_token,
    public._clean_name(p_person_name),
    public._price_items(s.menu, p_items),
    nullif(left(trim(coalesce(p_note, '')), 200), '')
  )
  returning * into o;

  return public._order_json(o);
end;
$$;

create or replace function public.cancel_my_order(p_code text, p_client_token text, p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
begin
  s := public._get_session(p_code);
  if s.status <> 'open' or (s.deadline is not null and now() > s.deadline) then
    raise exception 'Les commandes sont clôturées, demande à l''organisateur.';
  end if;
  delete from public.orders
  where id = p_order_id
    and session_id = s.id
    and client_token = p_client_token
    and paid = false;
  if not found then
    raise exception 'Commande introuvable ou déjà payée.';
  end if;
end;
$$;

-- ---------------------------------------------------------------- API organisateur

create or replace function public.create_session(
  p_title text,
  p_pin text,
  p_menu jsonb,
  p_deadline timestamptz default null,
  p_mobile_money_info text default null,
  p_mobile_money_link text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_code text;
  s public.sessions;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i integer;
begin
  if p_pin is null or length(trim(p_pin)) < 4 then
    raise exception 'Le code PIN doit contenir au moins 4 caractères.';
  end if;
  if p_menu is null or jsonb_typeof(p_menu) <> 'array' or jsonb_array_length(p_menu) = 0 then
    raise exception 'Menu invalide.';
  end if;

  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.sessions where code = v_code);
  end loop;

  insert into public.sessions (code, title, deadline, mobile_money_info, mobile_money_link, admin_pin_hash, menu)
  values (
    v_code,
    coalesce(nullif(left(trim(coalesce(p_title, '')), 60), ''), 'Commande groupée'),
    p_deadline,
    nullif(trim(coalesce(p_mobile_money_info, '')), ''),
    nullif(trim(coalesce(p_mobile_money_link, '')), ''),
    crypt(trim(p_pin), gen_salt('bf')),
    p_menu
  )
  returning * into s;

  return public._session_json(s);
end;
$$;

create or replace function public.admin_get(p_code text, p_pin text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s public.sessions;
begin
  s := public._check_admin(p_code, p_pin);
  return jsonb_build_object(
    'session', public._session_json(s),
    'orders', coalesce((
      select jsonb_agg(public._order_json(o) order by o.created_at desc)
      from public.orders o
      where o.session_id = s.id
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_place_order(
  p_code text,
  p_pin text,
  p_person_name text,
  p_items jsonb,
  p_note text default null,
  p_paid boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
  o public.orders;
begin
  s := public._check_admin(p_code, p_pin);
  insert into public.orders (session_id, client_token, person_name, items, note, paid)
  values (
    s.id,
    'organisateur',
    public._clean_name(p_person_name),
    public._price_items(s.menu, p_items),
    nullif(left(trim(coalesce(p_note, '')), 200), ''),
    coalesce(p_paid, false)
  )
  returning * into o;
  return public._order_json(o);
end;
$$;

create or replace function public.admin_update_order(p_code text, p_pin text, p_order_id uuid, p_patch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
begin
  s := public._check_admin(p_code, p_pin);
  update public.orders set
    paid = case when p_patch ? 'paid' then (p_patch->>'paid')::boolean else paid end,
    amount_given = case when p_patch ? 'amount_given' then (p_patch->>'amount_given')::integer else amount_given end
  where id = p_order_id and session_id = s.id;
end;
$$;

create or replace function public.admin_delete_order(p_code text, p_pin text, p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
begin
  s := public._check_admin(p_code, p_pin);
  delete from public.orders where id = p_order_id and session_id = s.id;
end;
$$;

create or replace function public.admin_clear_orders(p_code text, p_pin text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
begin
  s := public._check_admin(p_code, p_pin);
  delete from public.orders where session_id = s.id;
end;
$$;

create or replace function public.admin_update_session(p_code text, p_pin text, p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  s public.sessions;
begin
  s := public._check_admin(p_code, p_pin);

  if p_patch ? 'new_pin' and length(trim(coalesce(p_patch->>'new_pin', ''))) < 4 then
    raise exception 'Le code PIN doit contenir au moins 4 caractères.';
  end if;

  update public.sessions set
    title = case when p_patch ? 'title'
      then coalesce(nullif(left(trim(coalesce(p_patch->>'title', '')), 60), ''), title) else title end,
    status = case when p_patch ? 'status' and p_patch->>'status' in ('open', 'closed')
      then p_patch->>'status' else status end,
    deadline = case when p_patch ? 'deadline' then (p_patch->>'deadline')::timestamptz else deadline end,
    mobile_money_info = case when p_patch ? 'mobile_money_info'
      then nullif(trim(coalesce(p_patch->>'mobile_money_info', '')), '') else mobile_money_info end,
    mobile_money_link = case when p_patch ? 'mobile_money_link'
      then nullif(trim(coalesce(p_patch->>'mobile_money_link', '')), '') else mobile_money_link end,
    menu = case when p_patch ? 'menu' and jsonb_typeof(p_patch->'menu') = 'array'
      then p_patch->'menu' else menu end,
    admin_pin_hash = case when p_patch ? 'new_pin'
      then crypt(trim(p_patch->>'new_pin'), gen_salt('bf')) else admin_pin_hash end
  where id = s.id
  returning * into s;

  return public._session_json(s);
end;
$$;

-- ---------------------------------------------------------------- temps réel
-- Un simple « ping » sans données est diffusé sur le canal ana:<CODE>.
-- Les clients rechargent ensuite via les fonctions ci-dessus (qui filtrent les données).

create or replace function public._notify_session_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_id uuid;
  v_code text;
begin
  if tg_table_name = 'orders' then
    v_session_id := coalesce(new.session_id, old.session_id);
  else
    v_session_id := coalesce(new.id, old.id);
  end if;

  select code into v_code from public.sessions where id = v_session_id;
  if v_code is not null then
    begin
      perform realtime.send(jsonb_build_object('table', tg_table_name), 'changed', 'ana:' || v_code, false);
    exception when others then
      null; -- le temps réel est un bonus : ne jamais bloquer une commande
    end;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_orders_notify on public.orders;
create trigger trg_orders_notify
  after insert or update or delete on public.orders
  for each row execute function public._notify_session_change();

drop trigger if exists trg_sessions_notify on public.sessions;
create trigger trg_sessions_notify
  after update on public.sessions
  for each row execute function public._notify_session_change();

-- ---------------------------------------------------------------- droits

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.get_session(text) to anon, authenticated;
grant execute on function public.get_my_orders(text, text) to anon, authenticated;
grant execute on function public.place_order(text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.cancel_my_order(text, text, uuid) to anon, authenticated;
grant execute on function public.create_session(text, text, jsonb, timestamptz, text, text) to anon, authenticated;
grant execute on function public.admin_get(text, text) to anon, authenticated;
grant execute on function public.admin_place_order(text, text, text, jsonb, text, boolean) to anon, authenticated;
grant execute on function public.admin_update_order(text, text, uuid, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_order(text, text, uuid) to anon, authenticated;
grant execute on function public.admin_clear_orders(text, text) to anon, authenticated;
grant execute on function public.admin_update_session(text, text, jsonb) to anon, authenticated;

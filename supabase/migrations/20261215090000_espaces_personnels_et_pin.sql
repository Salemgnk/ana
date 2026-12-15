-- ANA · Un espace privé par personne derrière un lien unique, et PIN limité en essais.
--
-- Participant : chaque personne possède un jeton secret gardé sur son téléphone. Lui seul
-- donne accès à ses commandes ; le nom et le numéro WhatsApp n'ouvrent rien.
--
-- Organisateur : les PIN erronés sont comptés. Une exception annulerait la transaction, donc
-- le compteur avec : les fonctions admin renvoient une erreur HTTP via response.status.
--
-- Cette migration peut être appliquée avant la mise en ligne du nouveau site :
-- place_order (sans jeton) reste disponible pour les pages encore ouvertes ou en cache.

-- ---------------------------------------------------------------- espace participant

create or replace function public._check_token(p_client_token text)
returns text
language plpgsql
immutable
set search_path = public
as $$
begin
  -- 32 caractères minimum : exclut aussi la valeur réservée 'organisateur'.
  if p_client_token is null or length(p_client_token) not between 32 and 64 then
    raise exception 'Jeton participant invalide.';
  end if;
  return p_client_token;
end;
$$;

create or replace function public._assert_open(s public.sessions)
returns void
language plpgsql
stable
set search_path = public
as $$
begin
  if s.status <> 'open' or (s.deadline is not null and now() > s.deadline) then
    raise exception 'Les commandes sont clôturées.';
  end if;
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
  perform public._check_token(p_client_token);
  s := public._get_session(p_code);
  return coalesce((
    select jsonb_agg(public._order_json(o) order by o.created_at desc)
    from public.orders o
    where o.session_id = s.id and o.client_token = p_client_token
  ), '[]'::jsonb);
end;
$$;

create or replace function public.place_my_order(
  p_code text,
  p_client_token text,
  p_person_name text,
  p_whatsapp_phone text,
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
  perform public._check_token(p_client_token);
  s := public._get_session(p_code);
  perform public._assert_open(s);

  insert into public.orders (session_id, client_token, person_name, whatsapp_phone, items, note)
  values (
    s.id,
    p_client_token,
    public._clean_name(p_person_name),
    public._clean_phone(p_whatsapp_phone),
    public._price_items(s.menu, p_items),
    nullif(left(trim(coalesce(p_note, '')), 200), '')
  )
  returning * into o;

  return public._order_json(o);
end;
$$;

create or replace function public.update_my_order(
  p_code text,
  p_client_token text,
  p_order_id uuid,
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
  perform public._check_token(p_client_token);
  s := public._get_session(p_code);
  perform public._assert_open(s);

  update public.orders set
    items = public._price_items(s.menu, p_items),
    note = nullif(left(trim(coalesce(p_note, '')), 200), '')
  where id = p_order_id
    and session_id = s.id
    and client_token = p_client_token
    and paid = false
  returning * into o;

  if not found then
    raise exception 'Commande introuvable ou déjà payée.';
  end if;
  return public._order_json(o);
end;
$$;

-- ---------------------------------------------------------------- limitation des essais de PIN

create table if not exists public.pin_failures (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.sessions(id) on delete cascade,
  ip text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_pin_failures_session on public.pin_failures(session_id, created_at);
alter table public.pin_failures enable row level security;
revoke all on public.pin_failures from anon, authenticated;

create or replace function public._client_ip()
returns text
language sql
stable
set search_path = public
as $$
  select coalesce(
    nullif(h->>'cf-connecting-ip', ''),
    nullif(trim(split_part(h->>'x-forwarded-for', ',', 1)), ''),
    'inconnue'
  )
  from (select nullif(current_setting('request.headers', true), '')::jsonb as h) r;
$$;

-- Renvoie null si le PIN est bon, sinon le corps d'erreur à retourner tel quel.
-- 5 erreurs par adresse et 50 par session sur 15 minutes : un curieux se bloque lui-même
-- sans bloquer l'organisateur, et changer d'adresse ne suffit pas à tout essayer.
create or replace function public._admin_error(p_code text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  s public.sessions;
  v_ip text := public._client_ip();
  v_from_ip integer;
  v_total integer;
begin
  s := public._get_session(p_code);
  -- Un essai à la fois par session, sinon des requêtes parallèles passeraient sous la limite.
  perform pg_advisory_xact_lock(hashtextextended(s.id::text, 0));

  select count(*) filter (where ip = v_ip), count(*)
    into v_from_ip, v_total
  from public.pin_failures
  where session_id = s.id and created_at > now() - interval '15 minutes';

  if v_from_ip >= 5 or v_total >= 50 then
    perform set_config('response.status', '429', true);
    return jsonb_build_object(
      'code', 'PIN_LOCKED',
      'message', 'Trop d''essais. Réessaie dans 15 minutes.'
    );
  end if;

  if p_pin is null or s.admin_pin_hash <> crypt(p_pin, s.admin_pin_hash) then
    insert into public.pin_failures (session_id, ip) values (s.id, v_ip);
    perform set_config('response.status', '403', true);
    return jsonb_build_object('code', 'PIN_INCORRECT', 'message', 'Code PIN incorrect.');
  end if;

  delete from public.pin_failures where session_id = s.id and ip = v_ip;
  return null;
end;
$$;

-- ---------------------------------------------------------------- API organisateur

create or replace function public.admin_get(p_code text, p_pin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  s public.sessions;
  v_error jsonb := public._admin_error(p_code, p_pin);
begin
  if v_error is not null then return v_error; end if;
  s := public._get_session(p_code);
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
  p_whatsapp_phone text default null,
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
  v_error jsonb := public._admin_error(p_code, p_pin);
begin
  if v_error is not null then return v_error; end if;
  s := public._get_session(p_code);
  insert into public.orders (session_id, client_token, person_name, whatsapp_phone, items, note, paid)
  values (
    s.id,
    'organisateur',
    public._clean_name(p_person_name),
    left(trim(coalesce(p_whatsapp_phone, '')), 30),
    public._price_items(s.menu, p_items),
    nullif(left(trim(coalesce(p_note, '')), 200), ''),
    coalesce(p_paid, false)
  )
  returning * into o;
  return public._order_json(o);
end;
$$;

-- Ces trois fonctions renvoyaient void : il faut un corps pour pouvoir décrire l'erreur.
drop function if exists public.admin_update_order(text, text, uuid, jsonb);
drop function if exists public.admin_delete_order(text, text, uuid);
drop function if exists public.admin_clear_orders(text, text);

create function public.admin_update_order(p_code text, p_pin text, p_order_id uuid, p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
  v_error jsonb := public._admin_error(p_code, p_pin);
begin
  if v_error is not null then return v_error; end if;
  s := public._get_session(p_code);
  update public.orders set
    paid = case when p_patch ? 'paid' then (p_patch->>'paid')::boolean else paid end,
    amount_given = case when p_patch ? 'amount_given' then (p_patch->>'amount_given')::integer else amount_given end
  where id = p_order_id and session_id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

create function public.admin_delete_order(p_code text, p_pin text, p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
  v_error jsonb := public._admin_error(p_code, p_pin);
begin
  if v_error is not null then return v_error; end if;
  s := public._get_session(p_code);
  delete from public.orders where id = p_order_id and session_id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

create function public.admin_clear_orders(p_code text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.sessions;
  v_error jsonb := public._admin_error(p_code, p_pin);
begin
  if v_error is not null then return v_error; end if;
  s := public._get_session(p_code);
  delete from public.orders where session_id = s.id;
  return jsonb_build_object('ok', true);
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
  v_error jsonb := public._admin_error(p_code, p_pin);
begin
  if v_error is not null then return v_error; end if;
  s := public._get_session(p_code);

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

-- Plus aucune fonction ne l'utilise ; la garder laisserait un contrôle de PIN sans limite.
drop function if exists public._check_admin(text, text);

-- ---------------------------------------------------------------- droits
-- Supabase accorde par défaut l'exécution des nouvelles fonctions à anon : on repart de zéro.

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.get_session(text) to anon, authenticated;
grant execute on function public.get_my_orders(text, text) to anon, authenticated;
grant execute on function public.place_order(text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.place_my_order(text, text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.update_my_order(text, text, uuid, jsonb, text) to anon, authenticated;
grant execute on function public.create_session(text, text, jsonb, timestamptz, text, text) to anon, authenticated;
grant execute on function public.admin_get(text, text) to anon, authenticated;
grant execute on function public.admin_place_order(text, text, text, jsonb, text, text, boolean) to anon, authenticated;
grant execute on function public.admin_update_order(text, text, uuid, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_order(text, text, uuid) to anon, authenticated;
grant execute on function public.admin_clear_orders(text, text) to anon, authenticated;
grant execute on function public.admin_update_session(text, text, jsonb) to anon, authenticated;

-- ANA · Ajout du numéro WhatsApp et suppression de la lecture des commandes côté participant

alter table public.orders
  add column if not exists whatsapp_phone text not null default '';

create or replace function public._order_json(o public.orders, include_token boolean default false)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', o.id,
    'person_name', o.person_name,
    'whatsapp_phone', nullif(o.whatsapp_phone, ''),
    'items', o.items,
    'note', o.note,
    'paid', o.paid,
    'amount_given', o.amount_given,
    'created_at', o.created_at,
    'by_organizer', o.client_token = 'organisateur'
  ) || case when include_token then jsonb_build_object('client_token', o.client_token) else '{}'::jsonb end;
$$;

create or replace function public._clean_phone(p_phone text)
returns text
language plpgsql
immutable
as $$
declare
  cleaned text := left(trim(coalesce(p_phone, '')), 30);
  digits text := regexp_replace(cleaned, '\D', '', 'g');
begin
  if length(digits) < 8 then
    raise exception 'Indique un numéro WhatsApp valide (au moins 8 chiffres).';
  end if;
  return cleaned;
end;
$$;

-- Supprimer les anciens endpoints de lecture/annulation participant
drop function if exists public.get_my_orders(text, text);
drop function if exists public.cancel_my_order(text, text, uuid);
drop function if exists public.place_order(text, text, text, jsonb, text);
drop function if exists public.admin_place_order(text, text, text, jsonb, text, boolean);

create or replace function public.place_order(
  p_code text,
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
  s := public._get_session(p_code);
  if s.status <> 'open' or (s.deadline is not null and now() > s.deadline) then
    raise exception 'Les commandes sont clôturées.';
  end if;

  insert into public.orders (session_id, client_token, person_name, whatsapp_phone, items, note)
  values (
    s.id,
    gen_random_uuid()::text,
    public._clean_name(p_person_name),
    public._clean_phone(p_whatsapp_phone),
    public._price_items(s.menu, p_items),
    nullif(left(trim(coalesce(p_note, '')), 200), '')
  )
  returning * into o;

  return public._order_json(o);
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
begin
  s := public._check_admin(p_code, p_pin);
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

revoke execute on function public.place_order(text, text, text, jsonb, text) from public;
grant execute on function public.place_order(text, text, text, jsonb, text) to anon, authenticated;

revoke execute on function public.admin_place_order(text, text, text, jsonb, text, text, boolean) from public;
grant execute on function public.admin_place_order(text, text, text, jsonb, text, text, boolean) to anon, authenticated;

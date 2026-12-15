-- Vérifie l'isolement des espaces et la limite d'essais du PIN. À lancer sur une base JETABLE
-- où les migrations sont appliquées : psql -v ON_ERROR_STOP=1 -f supabase/tests/espaces_et_pin.sql
begin;
set local role anon;

create function pg_temp.fails(q text, expected text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm like expected then return; end if;
    raise exception 'Erreur inattendue pour % : %', q, sqlerrm;
  end;
  raise exception 'Aurait dû échouer : %', q;
end $$;

do $$
declare
  menu jsonb := '[{"id":"a","category":"jus","name":"Bissap","price":500,"available":true},
                  {"id":"b","category":"jus","name":"Baobab","price":700,"available":true}]';
  kofi text := gen_random_uuid()::text;
  amina text := gen_random_uuid()::text;
  code text;
  o jsonb;
  r jsonb;
begin
  code := create_session('Test', '482913', menu)->>'code';
  o := place_my_order(code, kofi, 'Kofi', '07000000', '[{"menuItemId":"a","quantity":2}]');
  perform place_my_order(code, amina, 'Amina', '07000001', '[{"menuItemId":"b","quantity":1}]');

  -- Chacun ne voit que sa commande
  r := get_my_orders(code, kofi);
  assert jsonb_array_length(r) = 1 and r->0->>'person_name' = 'Kofi', 'Kofi doit voir sa seule commande';
  assert jsonb_array_length(get_my_orders(code, gen_random_uuid()::text)) = 0, 'un inconnu ne voit rien';
  assert not (r->0 ? 'client_token'), 'le jeton ne doit jamais ressortir';
  perform admin_place_order(code, '482913', 'Moussa', '[{"menuItemId":"a","quantity":1}]');
  perform pg_temp.fails(format('select get_my_orders(%L, %L)', code, 'organisateur'), 'Jeton%');

  -- Modification : la sienne uniquement, prix recalculé
  r := update_my_order(code, kofi, (o->>'id')::uuid, '[{"menuItemId":"b","quantity":3,"unitPrice":1}]');
  assert (r->'items'->0->>'unitPrice')::int = 700, 'le prix vient du menu';
  perform pg_temp.fails(format('select update_my_order(%L, %L, %L, %L)', code, amina, o->>'id',
    '[{"menuItemId":"a","quantity":1}]'), '%introuvable%');

  -- Payée ou clôturée : plus modifiable
  perform admin_update_order(code, '482913', (o->>'id')::uuid, '{"paid":true}');
  perform pg_temp.fails(format('select update_my_order(%L, %L, %L, %L)', code, kofi, o->>'id',
    '[{"menuItemId":"a","quantity":1}]'), '%déjà payée%');
  perform admin_update_session(code, '482913', '{"status":"closed"}');
  perform pg_temp.fails(format('select place_my_order(%L, %L, %L, %L, %L)', code, amina, 'A', '07000001',
    '[{"menuItemId":"a","quantity":1}]'), '%clôturées%');

  -- PIN : bloqué après 5 erreurs, même avec le bon PIN, mais pas depuis une autre adresse
  perform set_config('request.headers', '{"cf-connecting-ip":"1.1.1.1"}', true);
  for i in 1..5 loop
    assert admin_delete_order(code, '0000', gen_random_uuid())->>'code' = 'PIN_INCORRECT', 'essai ' || i;
  end loop;
  assert admin_get(code, '482913')->>'code' = 'PIN_LOCKED', 'adresse bloquée';
  perform set_config('request.headers', '{"cf-connecting-ip":"2.2.2.2"}', true);
  assert admin_get(code, '482913') ? 'session', 'organisateur non bloqué';

  -- Les fonctions internes et les tables restent inaccessibles
  perform pg_temp.fails('select _admin_error(''X'', ''Y'')', 'permission denied%');
  perform pg_temp.fails('select * from orders', 'permission denied%');
  perform pg_temp.fails('select * from pin_failures', 'permission denied%');
end $$;
rollback;
\echo 'OK : espaces personnels et PIN'

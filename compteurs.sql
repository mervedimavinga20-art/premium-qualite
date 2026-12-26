-- Espace admin : compter seulement ce qui est créé à partir d'une date de départ.
-- Ne supprime rien. Relancer le script ne change pas la date de départ.
begin;
insert into app_config(key,value) values('stats_depuis',now()::text) on conflict(key) do nothing;

create or replace function admin_stats_v2() returns jsonb language plpgsql security definer stable set search_path=public,auth as $$declare d timestamptz;
begin
 if not is_admin() then raise exception 'interdit';end if;
 select value::timestamptz into d from app_config where key='stats_depuis';
 d:=coalesce(d,'-infinity');
 return jsonb_build_object(
  'since',d,
  'users',(select count(*) from auth.users where created_at>=d),
  'new7',(select count(*) from auth.users where created_at>=d and created_at>now()-interval '7 days'),
  'new30',(select count(*) from auth.users where created_at>=d and created_at>now()-interval '30 days'),
  'shops',(select count(*) from shops where created_at>=d),
  'active7',(select count(*) from shops where created_at>=d and updated_at>now()-interval '7 days'),
  'basic',(select count(*) from shops where created_at>=d and plan='basic' and plan_until>now()),
  'pro',(select count(*) from shops where created_at>=d and plan='premium' and plan_until>now()),
  'rev',(select jsonb_build_object('FC',coalesce(sum(amount),0)) from payment_requests where status='approved' and cur='FC' and created_at>=d),
  'rev30',(select coalesce(sum(amount),0) from payment_requests where status='approved' and cur='FC' and created_at>=d and decided_at>now()-interval '30 days'),
  -- une demande en attente reste toujours visible, même si elle est ancienne
  'requests',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select id,email,plan,months,amount,cur,tx,phone,status,created_at from payment_requests where status='pending' or created_at>=d order by (status='pending') desc,created_at desc limit 50) q),
  'list',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
    select s.name,(select email from members m where m.shop_id=s.id and m.role='owner' limit 1) as email,s.plan,s.plan_until,s.created_at,s.updated_at,
     (select count(*) from members m where m.shop_id=s.id) as members,
     (select coalesce(sum(jsonb_array_length(b->'rows')),0) from jsonb_array_elements(coalesce(s.data->'books','[]')) b) as articles
    from shops s where s.created_at>=d order by s.created_at desc limit 300) q),
  'config',(select jsonb_object_agg(key,value) from app_config where key='mpesa_number' or key like 'price\_%'));
end$$;
revoke all on function admin_stats_v2() from public,anon;
grant execute on function admin_stats_v2() to authenticated;
commit;
select 'compteurs prets' as etat;

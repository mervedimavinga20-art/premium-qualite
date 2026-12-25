-- KIN BRUTE : offre de lancement (1 mois Pro offert aux 10 premiers commercants)
-- A lancer une fois apres abonnements.sql. Aucune donnee supprimee.
begin;

create or replace function admin_gift(s uuid) returns text language plpgsql security definer set search_path=public as $$
declare o members; base timestamptz; rest interval;begin
 if not is_admin() then return 'interdit';end if;
 -- une seule attribution a la fois : la limite de 10 reste exacte
 perform pg_advisory_xact_lock(hashtext('offre_lancement'));
 select * into o from members where shop_id=s and role='owner' limit 1;
 if o.user_id is null then return 'introuvable';end if;
 if exists(select 1 from payment_requests where tx='OFFERT-'||o.user_id) then return 'deja_offert';end if;
 if (select count(*) from payment_requests where tx like 'OFFERT-%')>=10 then return 'complet';end if;
 select max(x.plan_until) into base from shops x join members mo on mo.shop_id=x.id and mo.role='owner'
  where x.plan='premium' and x.plan_until>now() and mo.user_id=o.user_id;
 select (plan_until-now())/2 into rest from shops where id=s and plan='basic' and plan_until>now();
 -- montant 0 : n'entre pas dans les revenus
 insert into payment_requests(shop_id,user_id,email,months,amount,tx,plan,status,decided_at)
  values(s,o.user_id,o.email,1,0,'OFFERT-'||o.user_id,'premium','approved',now());
 update shops set plan='premium',plan_until=coalesce(base,now())+interval '30 days'+coalesce(rest,interval '0') where id=s;
 return 'ok';end$$;

create or replace function admin_stats() returns jsonb language plpgsql security definer stable set search_path=public,auth as $$begin
 if not is_admin() then raise exception 'interdit';end if;
 return jsonb_build_object(
  'users',(select count(*) from auth.users),
  'new7',(select count(*) from auth.users where created_at>now()-interval '7 days'),
  'new30',(select count(*) from auth.users where created_at>now()-interval '30 days'),
  'shops',(select count(*) from shops),
  'active7',(select count(*) from shops where updated_at>now()-interval '7 days'),
  'basic',(select count(*) from shops where plan='basic' and plan_until>now()),
  'pro',(select count(*) from shops where plan='premium' and plan_until>now()),
  'gifts',(select count(*) from payment_requests where tx like 'OFFERT-%'),
  'rev',(select coalesce(jsonb_object_agg(cur,total),'{}') from (select cur,sum(amount) total from payment_requests where status='approved' group by cur) a),
  'rev30',(select coalesce(sum(amount),0) from payment_requests where status='approved' and cur='FC' and decided_at>now()-interval '30 days'),
  'requests',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select id,email,plan,months,amount,cur,tx,phone,status,created_at from payment_requests where tx not like 'OFFERT-%' order by (status='pending') desc,created_at desc limit 50) q),
  'list',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
    select s.id,exists(select 1 from payment_requests g where g.tx=(select 'OFFERT-'||m.user_id from members m where m.shop_id=s.id and m.role='owner' limit 1)) as gifted,s.name,(select email from members m where m.shop_id=s.id and m.role='owner' limit 1) as email,s.plan,s.plan_until,s.created_at,s.updated_at,
     (select count(*) from members m where m.shop_id=s.id) as members,
     (select coalesce(sum(jsonb_array_length(b->'rows')),0) from jsonb_array_elements(coalesce(s.data->'books','[]')) b) as articles
    from shops s order by s.created_at desc limit 300) q),
  'config',(select jsonb_object_agg(key,value) from app_config where key='mpesa_number' or key like 'price\_%'));
end$$;

revoke all on function admin_gift(uuid),admin_stats() from public,anon;
grant execute on function admin_gift(uuid),admin_stats() to authenticated;
commit;
select 'offre prete' as etat;

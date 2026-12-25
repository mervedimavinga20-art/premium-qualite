-- KIN BRUTE : formules Basique / Pro, prix en FC, espace administrateur
-- A lancer une fois (sans danger si relance). Aucune donnee supprimee.
-- Valeurs de shops.plan : 'free', 'basic' (Basique), 'premium' (= Pro, les abonnes actuels restent Pro)
begin;

insert into app_config values
 ('price_basic_1','10000'),('price_basic_3','27000'),('price_basic_12','100000'),
 ('price_pro_1','20000'),('price_pro_3','54000'),('price_pro_12','200000')
on conflict(key) do nothing;

alter table shops add column if not exists created_at timestamptz default now();
alter table payment_requests add column if not exists plan text not null default 'premium';
-- les anciennes demandes etaient en dollars, les nouvelles sont en FC
alter table payment_requests add column if not exists cur text not null default 'USD';
alter table payment_requests alter column cur set default 'FC';

-- abonnement payant actif (Basique ou Pro) sur une boutique du meme proprietaire
create or replace function is_paid(s uuid) returns boolean language sql security definer stable set search_path=public as $$
 select exists(select 1 from shops x join members mo on mo.shop_id=x.id and mo.role='owner'
  where x.plan in ('basic','premium') and x.plan_until>now() and mo.user_id in (select user_id from members where shop_id=s and role='owner'))$$;

create or replace function plan_info(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$
declare pro timestamptz; bas timestamptz;begin
 if not is_member(s) then return null;end if;
 select max(x.plan_until) filter (where x.plan='premium'),max(x.plan_until) filter (where x.plan='basic') into pro,bas
  from shops x join members mo on mo.shop_id=x.id and mo.role='owner'
  where mo.user_id in (select user_id from members where shop_id=s and role='owner');
 if pro>now() then return jsonb_build_object('plan','premium','until',pro);end if;
 if bas>now() then return jsonb_build_object('plan','basic','until',bas);end if;
 return jsonb_build_object('plan','free','until',coalesce(pro,bas));end$$;

create or replace function shop_guard() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; paid boolean;
begin
 if tg_op='INSERT' and auth.uid() is not null then new.plan:='free'; new.plan_until:=null; end if;
 if tg_op='UPDATE' and auth.uid() is not null and not is_admin() then new.plan:=old.plan; new.plan_until:=old.plan_until; end if;
 paid:=coalesce(new.plan in ('basic','premium') and new.plan_until>now(),false) or (tg_op='UPDATE' and is_paid(new.id));
 if not paid then
  select coalesce(sum(jsonb_array_length(b->'rows')),0) into n from jsonb_array_elements(coalesce(new.data->'books','[]'::jsonb)) b;
  if n>50 then raise exception 'limite_gratuite'; end if;
 end if;
 return new;
end$$;

create or replace function delete_shop(s uuid) returns text language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid();n int;sh shops;begin
 if u is null or not exists(select 1 from members where shop_id=s and user_id=u and role='owner') then return 'interdit';end if;
 select count(*) into n from members where user_id=u and role='owner';
 if n<2 then return 'derniere';end if;
 select * into sh from shops where id=s;
 if sh.plan in ('basic','premium') and sh.plan_until>now() then return 'premium_active';end if;
 delete from shops where id=s;return 'ok';end$$;

-- le montant est toujours calcule par le serveur
drop function if exists request_payment(uuid,int,text,text);
create or replace function request_payment(s uuid,m int,t text,p text,pl text default 'premium') returns text language plpgsql security definer set search_path=public as $$
declare a numeric;begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role='owner') then return 'interdit';end if;
 if m is null or m not in (1,3,12) or pl is null or pl not in ('basic','premium') or t is null or length(trim(t))<4 or length(trim(t))>40 or length(coalesce(p,''))>20 then return 'invalide';end if;
 if pl='basic' and is_premium(s) then return 'pro_actif';end if;
 if (select count(*) from payment_requests where user_id=auth.uid() and status='pending')>=3 then return 'trop_de_demandes';end if;
 if exists(select 1 from payment_requests where lower(tx)=lower(trim(t))) then return 'tx_utilise';end if;
 select value::numeric into a from app_config where key='price_'||(case pl when 'basic' then 'basic' else 'pro' end)||'_'||m;
 if a is null then return 'invalide';end if;
 insert into payment_requests(shop_id,email,months,amount,tx,phone,plan) values(s,(select email from auth.users where id=auth.uid()),m,a,trim(t),left(p,20),pl);
 return 'ok';end$$;

create or replace function approve_payment(rid bigint) returns text language plpgsql security definer set search_path=public as $$
declare r payment_requests; base timestamptz; rest interval:=interval '0'; days int;begin
 if not is_admin() then return 'interdit';end if;
 update payment_requests set status='approved',decided_at=now() where id=rid and status='pending' returning * into r;
 if r.id is null then return 'introuvable';end if;
 days:=case when r.months=12 then 365 else r.months*30 end;
 -- prolonge la meme formule si elle est encore active
 select max(x.plan_until) into base from shops x join members mo on mo.shop_id=x.id and mo.role='owner'
  where x.plan=r.plan and x.plan_until>now() and mo.user_id in (select user_id from members where shop_id=r.shop_id and role='owner');
 -- passage Basique -> Pro : la moitie du temps Basique restant est ajoutee
 if r.plan='premium' then
  select coalesce((plan_until-now())/2,interval '0') into rest from shops where id=r.shop_id and plan='basic' and plan_until>now();
  rest:=coalesce(rest,interval '0');
 end if;
 update shops set plan=case when r.plan='basic' and plan='premium' and plan_until>now() then 'premium' else r.plan end,
  plan_until=greatest(coalesce(base,now()),now())+make_interval(days=>days)+rest where id=r.shop_id;
 return 'ok';end$$;

-- ---------- Espace administrateur ----------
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
  'rev',(select coalesce(jsonb_object_agg(cur,total),'{}') from (select cur,sum(amount) total from payment_requests where status='approved' group by cur) a),
  'rev30',(select coalesce(sum(amount),0) from payment_requests where status='approved' and cur='FC' and decided_at>now()-interval '30 days'),
  'requests',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select id,email,plan,months,amount,cur,tx,phone,status,created_at from payment_requests order by (status='pending') desc,created_at desc limit 50) q),
  'list',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
    select s.name,(select email from members m where m.shop_id=s.id and m.role='owner' limit 1) as email,s.plan,s.plan_until,s.created_at,s.updated_at,
     (select count(*) from members m where m.shop_id=s.id) as members,
     (select coalesce(sum(jsonb_array_length(b->'rows')),0) from jsonb_array_elements(coalesce(s.data->'books','[]')) b) as articles
    from shops s order by s.created_at desc limit 300) q),
  'config',(select jsonb_object_agg(key,value) from app_config where key='mpesa_number' or key like 'price\_%'));
end$$;

create or replace function admin_set_config(k text,v text) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 v:=trim(v);
 if k ~ '^price_(basic|pro)_(1|3|12)$' then
  if v is null or v !~ '^[1-9][0-9]{2,8}$' then return 'invalide';end if;
 elsif k='mpesa_number' then
  if v is null or v !~ '^\+?[0-9]{9,15}$' then return 'invalide';end if;
 else return 'invalide';end if;
 insert into app_config values(k,v) on conflict(key) do update set value=excluded.value;
 return 'ok';end$$;

revoke all on function is_paid(uuid),plan_info(uuid),delete_shop(uuid),request_payment(uuid,int,text,text,text),approve_payment(bigint),admin_stats(),admin_set_config(text,text) from public,anon;
grant execute on function is_paid(uuid),plan_info(uuid),delete_shop(uuid),request_payment(uuid,int,text,text,text),approve_payment(bigint),admin_stats(),admin_set_config(text,text) to authenticated;
commit;
select 'abonnements prets' as etat;

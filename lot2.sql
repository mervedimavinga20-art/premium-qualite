-- Lot 2 : bonus annuel (1 an Pro payé = 6 mois offerts), gestion des abonnements,
-- liste des nouveaux inscrits et annonces. Peut être relancé sans risque.
begin;

create or replace function approve_payment(rid bigint) returns text language plpgsql security definer set search_path=public as $$
declare r payment_requests; base timestamptz; rest interval:=interval '0'; duree interval;begin
 if not is_admin() then return 'interdit';end if;
 update payment_requests set status='approved',decided_at=now() where id=rid and status='pending' returning * into r;
 if r.id is null then return 'introuvable';end if;
 duree:=make_interval(days=>case when r.months=12 then 365 else r.months*30 end);
 -- bonus : 1 an Pro réellement payé = 6 mois offerts
 if r.plan='premium' and r.months=12 and r.amount>0 then duree:=duree+interval '6 months';end if;
 select max(x.plan_until) into base from shops x join members mo on mo.shop_id=x.id and mo.role='owner'
  where x.plan=r.plan and x.plan_until>now() and mo.user_id in (select user_id from members where shop_id=r.shop_id and role='owner');
 if r.plan='premium' then
  select coalesce((plan_until-now())/2,interval '0') into rest from shops where id=r.shop_id and plan='basic' and plan_until>now();
  rest:=coalesce(rest,interval '0');
 end if;
 update shops set plan=case when r.plan='basic' and plan='premium' and plan_until>now() then 'premium' else r.plan end,
  plan_until=greatest(coalesce(base,now()),now())+duree+rest where id=r.shop_id;
 return 'ok';end$$;

-- un abonnement couvre toutes les boutiques du même propriétaire
create or replace function admin_set_sub(s uuid,a text) returns text language plpgsql security definer set search_path=public as $$
declare base timestamptz; fin timestamptz;begin
 if not is_admin() then return 'interdit';end if;
 if not exists(select 1 from shops where id=s) then return 'introuvable';end if;
 if a not in ('1m','1y','vie','retirer') or a is null then return 'invalide';end if;
 if a='retirer' then
  update shops set plan='free',plan_until=null where id=s or id in (select shop_id from members where role='owner' and user_id in (select user_id from members where shop_id=s and role='owner'));
  return 'ok';
 end if;
 select max(x.plan_until) into base from shops x join members mo on mo.shop_id=x.id and mo.role='owner'
  where x.plan='premium' and x.plan_until>now() and mo.user_id in (select user_id from members where shop_id=s and role='owner');
 base:=greatest(coalesce(base,now()),now());
 fin:=case a when '1m' then base+interval '30 days' when '1y' then base+interval '365 days' else timestamptz '2099-12-31 12:00+00' end;
 update shops set plan='premium',plan_until=fin where id=s;
 return 'ok';end$$;

create or replace function admin_shops() returns jsonb language plpgsql security definer stable set search_path=public as $$declare d timestamptz;begin
 if not is_admin() then raise exception 'interdit';end if;
 select value::timestamptz into d from app_config where key='stats_depuis';
 d:=coalesce(d,'-infinity');
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
  select s.id,s.name,(select email from members m where m.shop_id=s.id and m.role='owner' limit 1) as email,s.plan,s.plan_until,s.created_at,s.updated_at,
   (select count(*) from members m where m.shop_id=s.id) as members,
   (select coalesce(sum(jsonb_array_length(b->'rows')),0) from jsonb_array_elements(coalesce(s.data->'books','[]')) b) as articles
  from shops s where s.created_at>=d order by s.created_at desc limit 300) q);end$$;

create or replace function admin_users() returns jsonb language plpgsql security definer stable set search_path=public,auth as $$declare d timestamptz;begin
 if not is_admin() then raise exception 'interdit';end if;
 select value::timestamptz into d from app_config where key='stats_depuis';
 d:=coalesce(d,'-infinity');
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
  select u.email,u.created_at,(select s.name from members m join shops s on s.id=m.shop_id where m.user_id=u.id limit 1) as shop
  from auth.users u where u.created_at>=d order by u.created_at desc limit 20) q);end$$;

-- annonces affichées dans l'appli : une seule active à la fois
create table if not exists announcements(id bigserial primary key,body text not null check(length(body) between 3 and 280),active boolean not null default true,created_at timestamptz not null default now());
alter table announcements enable row level security;
revoke all on announcements from anon,authenticated;
grant select on announcements to authenticated;
drop policy if exists an_sel on announcements;
create policy an_sel on announcements for select to authenticated using(active);

create or replace function admin_announce(t text) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 t:=trim(coalesce(t,''));
 update announcements set active=false where active;
 if t='' then return 'ok';end if;
 if length(t)<3 or length(t)>280 then raise exception 'message de 3 a 280 caracteres';end if;
 insert into announcements(body) values(t);
 return 'ok';end$$;

revoke all on function approve_payment(bigint),admin_set_sub(uuid,text),admin_shops(),admin_users(),admin_announce(text) from public,anon;
grant execute on function approve_payment(bigint),admin_set_sub(uuid,text),admin_shops(),admin_users(),admin_announce(text) to authenticated;
commit;
select 'lot2 pret' as etat;

-- KIN BRUTE : codes promo (reduction en % ou jours Pro offerts)
-- A lancer une fois apres abonnements.sql. Aucune donnee supprimee.
begin;

create table if not exists promo_codes(code text primary key,kind text not null check(kind in ('percent','days')),value int not null,max_uses int not null,expires date,active boolean not null default true,created_at timestamptz not null default now());
create table if not exists promo_uses(code text not null references promo_codes on delete cascade,user_id uuid not null references auth.users on delete cascade,shop_id uuid,payment_id bigint,at timestamptz not null default now(),primary key(code,user_id));
-- aucune regle : seules les fonctions ci-dessous y accedent
alter table promo_codes enable row level security;
alter table promo_uses enable row level security;
alter table payment_requests add column if not exists promo text;

-- '' si le code est utilisable par cet utilisateur, sinon la raison
create or replace function promo_state(c text) returns text language plpgsql security definer stable set search_path=public as $$
declare p promo_codes;begin
 select * into p from promo_codes where code=upper(trim(c));
 if p.code is null or not p.active then return 'code_invalide';end if;
 if p.expires is not null and p.expires<(now() at time zone 'Africa/Kinshasa')::date then return 'code_expire';end if;
 if exists(select 1 from promo_uses where code=p.code and user_id=auth.uid()) then return 'code_deja';end if;
 if (select count(*) from promo_uses where code=p.code)>=p.max_uses then return 'code_epuise';end if;
 return '';end$$;

create or replace function promo_check(s uuid,c text) returns jsonb language plpgsql security definer stable set search_path=public as $$
declare e text;p promo_codes;begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role='owner') then return jsonb_build_object('err','interdit');end if;
 e:=promo_state(c);
 if e<>'' then return jsonb_build_object('err',e);end if;
 select * into p from promo_codes where code=upper(trim(c));
 return jsonb_build_object('err','','code',p.code,'kind',p.kind,'value',p.value);end$$;

create or replace function promo_redeem(s uuid,c text) returns text language plpgsql security definer set search_path=public as $$
declare e text;p promo_codes;base timestamptz;rest interval;begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role='owner') then return 'interdit';end if;
 c:=upper(trim(c));
 perform pg_advisory_xact_lock(hashtext('promo:'||coalesce(c,'')));
 e:=promo_state(c);
 if e<>'' then return e;end if;
 select * into p from promo_codes where code=c;
 if p.kind<>'days' then return 'code_invalide';end if;
 insert into promo_uses(code,user_id,shop_id) values(p.code,auth.uid(),s);
 select max(x.plan_until) into base from shops x join members mo on mo.shop_id=x.id and mo.role='owner'
  where x.plan='premium' and x.plan_until>now() and mo.user_id=auth.uid();
 select (plan_until-now())/2 into rest from shops where id=s and plan='basic' and plan_until>now();
 perform set_config('pq.grant','1',true);
 update shops set plan='premium',plan_until=coalesce(base,now())+make_interval(days=>p.value)+coalesce(rest,interval '0') where id=s;
 perform set_config('pq.grant','',true);
 return 'ok';end$$;

create or replace function shop_guard() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; paid boolean;
begin
 if tg_op='INSERT' and auth.uid() is not null then new.plan:='free'; new.plan_until:=null; end if;
 -- pq.grant : pose uniquement par promo_redeem, le temps d'attribuer les jours offerts
 if tg_op='UPDATE' and auth.uid() is not null and not is_admin() and coalesce(current_setting('pq.grant',true),'')<>'1' then new.plan:=old.plan; new.plan_until:=old.plan_until; end if;
 paid:=coalesce(new.plan in ('basic','premium') and new.plan_until>now(),false) or (tg_op='UPDATE' and is_paid(new.id));
 if not paid then
  select coalesce(sum(jsonb_array_length(b->'rows')),0) into n from jsonb_array_elements(coalesce(new.data->'books','[]'::jsonb)) b;
  if n>50 then raise exception 'limite_gratuite'; end if;
 end if;
 return new;
end$$;

-- le montant reduit est calcule ici, jamais par le telephone
drop function if exists request_payment(uuid,int,text,text,text);
create or replace function request_payment(s uuid,m int,t text,p text,pl text default 'premium',pr text default null) returns text language plpgsql security definer set search_path=public as $$
declare a numeric;e text;pc promo_codes;pid bigint;begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role='owner') then return 'interdit';end if;
 if m is null or m not in (1,3,12) or pl is null or pl not in ('basic','premium') or t is null or length(trim(t))<4 or length(trim(t))>40 or length(coalesce(p,''))>20 then return 'invalide';end if;
 if pl='basic' and is_premium(s) then return 'pro_actif';end if;
 if (select count(*) from payment_requests where user_id=auth.uid() and status='pending')>=3 then return 'trop_de_demandes';end if;
 if exists(select 1 from payment_requests where lower(tx)=lower(trim(t))) then return 'tx_utilise';end if;
 select value::numeric into a from app_config where key='price_'||(case pl when 'basic' then 'basic' else 'pro' end)||'_'||m;
 if a is null then return 'invalide';end if;
 pr:=nullif(upper(trim(pr)),'');
 if pr is not null then
  perform pg_advisory_xact_lock(hashtext('promo:'||pr));
  e:=promo_state(pr);
  if e<>'' then return e;end if;
  select * into pc from promo_codes where code=pr;
  if pc.kind<>'percent' then return 'code_invalide';end if;
  a:=round(a*(100-pc.value)/100);
 end if;
 insert into payment_requests(shop_id,email,months,amount,tx,phone,plan,promo) values(s,(select email from auth.users where id=auth.uid()),m,a,trim(t),left(p,20),pl,pr) returning id into pid;
 if pr is not null then insert into promo_uses(code,user_id,shop_id,payment_id) values(pr,auth.uid(),s,pid);end if;
 return 'ok';end$$;

-- une demande refusee libere le code
create or replace function reject_payment(rid bigint) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 update payment_requests set status='rejected',decided_at=now() where id=rid and status='pending';
 if found then delete from promo_uses where payment_id=rid;end if;
 return 'ok';end$$;

create or replace function admin_promos() returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not is_admin() then raise exception 'interdit';end if;
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select c.code,c.kind,c.value,c.max_uses,c.expires,c.active,(select count(*) from promo_uses u where u.code=c.code) as used from promo_codes c order by c.created_at desc limit 100) q);end$$;

create or replace function admin_promo_add(c text,k text,v int,mx int,ex date default null) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 c:=upper(trim(c));
 if c is null or c !~ '^[A-Z0-9]{3,20}$' or k is null or k not in ('percent','days') or v is null or v<1 or v>90 or mx is null or mx<1 or mx>100000 then return 'invalide';end if;
 insert into promo_codes(code,kind,value,max_uses,expires) values(c,k,v,mx,ex) on conflict do nothing;
 return case when found then 'ok' else 'existe' end;end$$;

create or replace function admin_promo_toggle(c text,en boolean) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 update promo_codes set active=en where code=c;return 'ok';end$$;

revoke all on function promo_state(text) from public,anon,authenticated;
revoke all on function promo_check(uuid,text),promo_redeem(uuid,text),request_payment(uuid,int,text,text,text,text),reject_payment(bigint),admin_promos(),admin_promo_add(text,text,int,int,date),admin_promo_toggle(text,boolean) from public,anon;
grant execute on function promo_check(uuid,text),promo_redeem(uuid,text),request_payment(uuid,int,text,text,text,text),reject_payment(bigint),admin_promos(),admin_promo_add(text,text,int,int,date),admin_promo_toggle(text,boolean) to authenticated;
commit;
select 'promo pret' as etat;

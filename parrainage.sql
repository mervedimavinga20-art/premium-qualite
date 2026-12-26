-- KIN BRUTE : parrainage, 15 % du premier paiement de chaque invite (un seul niveau)
-- A lancer une fois apres abonnements.sql. Aucune donnee supprimee.
begin;
create table if not exists ref_codes(user_id uuid primary key references auth.users on delete cascade,code text not null unique,phone text not null default '');
create table if not exists referrals(user_id uuid primary key references auth.users on delete cascade,parrain uuid not null references auth.users on delete cascade,created_at timestamptz not null default now());
create table if not exists commissions(id bigserial primary key,parrain uuid not null references auth.users on delete cascade,filleul uuid not null unique,payment_id bigint,amount numeric not null,cur text not null default 'FC',status text not null default 'due' check(status in ('due','paid')),created_at timestamptz not null default now(),paid_at timestamptz);
-- aucune regle : acces uniquement par les fonctions
alter table ref_codes enable row level security;
alter table referrals enable row level security;
alter table commissions enable row level security;

create or replace function my_referral() returns jsonb language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid();r ref_codes;begin
 if u is null then raise exception 'interdit';end if;
 loop
  select * into r from ref_codes where user_id=u;
  exit when r.user_id is not null;
  insert into ref_codes(user_id,code) values(u,'KB'||upper(substr(md5(random()::text||u::text),1,6))) on conflict do nothing;
 end loop;
 return jsonb_build_object('code',r.code,'phone',r.phone,
  'invited',(select count(*) from referrals where parrain=u),
  'paying',(select count(*) from commissions where parrain=u),
  'due',(select coalesce(sum(amount),0) from commissions where parrain=u and status='due'),
  'paid',(select coalesce(sum(amount),0) from commissions where parrain=u and status='paid'));end$$;

create or replace function set_ref_phone(p text) returns text language plpgsql security definer set search_path=public as $$begin
 p:=trim(p);
 if p is null or p !~ '^\+?[0-9]{9,15}$' then return 'invalide';end if;
 update ref_codes set phone=p where user_id=auth.uid();return 'ok';end$$;

-- rattache un NOUVEAU compte (moins de 7 jours) a son parrain
create or replace function set_referrer(c text) returns text language plpgsql security definer set search_path=public,auth as $$
declare u uuid:=auth.uid();p uuid;begin
 if u is null then return 'interdit';end if;
 select user_id into p from ref_codes where code=upper(trim(c));
 if p is null or p=u then return 'invalide';end if;
 if not exists(select 1 from auth.users where id=u and created_at>now()-interval '7 days') then return 'ancien';end if;
 if exists(select 1 from payment_requests where user_id=u and status='approved') then return 'ancien';end if;
 if exists(select 1 from referrals where user_id=p and parrain=u) then return 'invalide';end if;
 insert into referrals(user_id,parrain) values(u,p) on conflict do nothing;
 return 'ok';end$$;

-- commission creee quand TOI tu approuves le premier paiement (les offres a 0 FC ne comptent pas)
create or replace function referral_commission() returns trigger language plpgsql security definer set search_path=public as $$begin
 if new.status='approved' and old.status is distinct from 'approved' and new.amount>0 then
  insert into commissions(parrain,filleul,payment_id,amount,cur)
   select parrain,user_id,new.id,round(new.amount*0.15),new.cur from referrals where user_id=new.user_id
   on conflict(filleul) do nothing;
 end if;
 return new;end$$;
drop trigger if exists referral_commission_t on payment_requests;
create trigger referral_commission_t after update of status on payment_requests for each row execute function referral_commission();

create or replace function admin_commissions() returns jsonb language plpgsql security definer stable set search_path=public,auth as $$begin
 if not is_admin() then raise exception 'interdit';end if;
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
  select c.id,c.amount,c.cur,c.status,c.created_at,(select email from auth.users where id=c.parrain) as email,
   (select phone from ref_codes where user_id=c.parrain) as phone,(select email from auth.users where id=c.filleul) as filleul
  from commissions c order by (c.status='due') desc,c.created_at desc limit 100) q);end$$;

create or replace function admin_commission_paid(cid bigint) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 update commissions set status='paid',paid_at=now() where id=cid and status='due';
 return case when found then 'ok' else 'introuvable' end;end$$;

revoke all on function referral_commission() from public,anon,authenticated;
revoke all on function my_referral(),set_ref_phone(text),set_referrer(text),admin_commissions(),admin_commission_paid(bigint) from public,anon;
grant execute on function my_referral(),set_ref_phone(text),set_referrer(text),admin_commissions(),admin_commission_paid(bigint) to authenticated;
commit;
select 'parrainage pret' as etat;

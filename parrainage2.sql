-- Parrainage : bonus tous les 10 invités abonnés (5 % de leurs 10 premiers paiements).
-- Avec les 15 % par invité, le parrain atteint 20 %. Aucune donnée supprimée.
begin;
alter table commissions add column if not exists palier int not null default 0;
alter table commissions alter column filleul drop not null;
create unique index if not exists commissions_palier on commissions(parrain,palier) where palier>0;

create or replace function referral_bonus() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; b numeric;begin
 if new.palier<>0 then return new;end if;
 perform pg_advisory_xact_lock(hashtext(new.parrain::text));
 select count(*) into n from commissions where parrain=new.parrain and palier=0;
 if n%10=0 then
  -- commission = 15 %, donc bonus de 5 % = un tiers des 10 dernières commissions
  select round(sum(amount)/3) into b from (select amount from commissions where parrain=new.parrain and palier=0 and cur=new.cur order by id desc limit 10) x;
  insert into commissions(parrain,filleul,amount,cur,palier) values(new.parrain,null,b,new.cur,n/10) on conflict(parrain,palier) where palier>0 do nothing;
 end if;
 return new;end$$;
drop trigger if exists referral_bonus_t on commissions;
create trigger referral_bonus_t after insert on commissions for each row execute function referral_bonus();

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
  'paying',(select count(*) from commissions where parrain=u and palier=0),
  'due',(select coalesce(sum(amount),0) from commissions where parrain=u and status='due'),
  'paid',(select coalesce(sum(amount),0) from commissions where parrain=u and status='paid'));end$$;

create or replace function admin_commissions() returns jsonb language plpgsql security definer stable set search_path=public,auth as $$begin
 if not is_admin() then raise exception 'interdit';end if;
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (
  select c.id,c.amount,c.cur,c.status,c.palier,c.created_at,(select email from auth.users where id=c.parrain) as email,
   (select phone from ref_codes where user_id=c.parrain) as phone,(select email from auth.users where id=c.filleul) as filleul
  from commissions c order by (c.status='due') desc,c.created_at desc limit 100) q);end$$;

revoke all on function referral_bonus() from public,anon,authenticated;
revoke all on function my_referral(),admin_commissions() from public,anon;
grant execute on function my_referral(),admin_commissions() to authenticated;
commit;
select 'bonus parrain pret' as etat;

-- Publicité : bannières gérées par l'administrateur, montrées aux comptes Gratuit.
begin;
create table if not exists ads(id bigserial primary key,
 title text not null check(length(title) between 2 and 60),
 body text not null default '' check(length(body)<=140),
 link text not null check(link ~ '^https://[^\s]+$' and length(link)<=300),
 until date not null, active boolean not null default true,
 clicks int not null default 0, created_at timestamptz not null default now());
alter table ads enable row level security;
revoke all on ads from anon,authenticated;
grant select(id,title,body,link,until,active) on ads to authenticated;
drop policy if exists ads_sel on ads;
create policy ads_sel on ads for select to authenticated using(active and until>=(now() at time zone 'Africa/Kinshasa')::date);

create or replace function ad_click(a bigint) returns void language sql security definer set search_path=public as $$
 update ads set clicks=clicks+1 where id=a and active$$;
create or replace function admin_ads() returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not is_admin() then raise exception 'interdit';end if;
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select id,title,body,link,until,active,clicks from ads order by created_at desc limit 50) q);end$$;
create or replace function admin_ad_add(t text,b text,l text,u date) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 if u is null or u<(now() at time zone 'Africa/Kinshasa')::date then return 'date';end if;
 if length(trim(coalesce(t,''))) not between 2 and 60 or length(coalesce(b,''))>140 or coalesce(l,'') !~ '^https://[^\s]+$' or length(l)>300 then return 'invalide';end if;
 insert into ads(title,body,link,until) values(trim(t),trim(coalesce(b,'')),l,u);return 'ok';end$$;
create or replace function admin_ad_toggle(a bigint) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 update ads set active=not active where id=a;return 'ok';end$$;
revoke all on function ad_click(bigint),admin_ads(),admin_ad_add(text,text,text,date),admin_ad_toggle(bigint) from public,anon;
grant execute on function ad_click(bigint),admin_ads(),admin_ad_add(text,text,text,date),admin_ad_toggle(bigint) to authenticated;
commit;
select 'publicite prete' as etat;

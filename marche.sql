-- KIN BRUTE MARCHÉ : boutiques visibles par les clients et commandes.
-- Ajoute seulement (aucune donnée supprimée). À lancer une fois dans SQL Editor,
-- après premium-catalog.sql et notif.sql.
alter table catalogs add column if not exists market boolean not null default false;
alter table catalogs add column if not exists area text not null default '';
alter table catalogs add column if not exists delivery boolean not null default true;

create table if not exists orders(
 id bigint generated always as identity primary key,
 shop_id uuid not null references shops on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 name text not null, phone text not null, addr text not null default '', note text not null default '',
 mode text not null check(mode in ('pickup','delivery')),
 items jsonb not null, total numeric not null, cur text not null,
 status text not null default 'new' check(status in ('new','accepted','ready','done','refused','cancelled')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists orders_shop on orders(shop_id,created_at desc);
create index if not exists orders_phone on orders(phone,created_at desc);
-- aucun accès direct : tout passe par les fonctions ci-dessous
alter table orders enable row level security;
revoke all on orders from anon,authenticated;

-- Clients (sans compte)
create or replace function market_list(q text default '') returns jsonb language sql security definer stable set search_path=public as $$
 with l as (select c.* from catalogs c where c.market and is_premium(c.shop_id)
   and (coalesce(q,'')='' or strpos(lower(c.name||' '||c.area),lower(left(q,60)))>0
     or exists(select 1 from jsonb_array_elements(c.items) i where strpos(lower(i->>'n'),lower(left(q,60)))>0))
   order by c.updated_at desc limit 100)
 select coalesce(jsonb_agg(jsonb_build_object('sl',slug,'n',name,'a',area,'d',delivery,'k',jsonb_array_length(items),
   'im',(select coalesce(jsonb_agg(x.i),'[]') from (select i->>'i' i from jsonb_array_elements(items) i where coalesce(i->>'i','')<>'' limit 3) x))),'[]') from l$$;

create or replace function market_shop(sl text) returns jsonb language sql security definer stable set search_path=public as $$
 select jsonb_build_object('sl',c.slug,'n',c.name,'ph',c.phone,'a',c.area,'d',c.delivery,'cu',c.cur,'it',c.items)
 from catalogs c where c.slug=lower(sl) and c.market and is_premium(c.shop_id) limit 1$$;

-- les prix sont relus dans le catalogue : ceux envoyés par le téléphone sont ignorés
create or replace function place_order(sl text,nm text,ph text,ad text,md text,nt text,lines jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare c catalogs; l jsonb; it jsonb; q int; res jsonb:='[]'; tot numeric:=0; tk uuid; p text;
begin
 select * into c from catalogs where slug=lower(sl) and market and is_premium(shop_id);
 if not found then return jsonb_build_object('e','boutique');end if;
 p:=regexp_replace(coalesce(ph,''),'\D','','g');
 if left(p,1)='0' then p:='243'||substr(p,2);end if;
 nm:=trim(coalesce(nm,''));ad:=trim(coalesce(ad,''));
 if length(nm)<2 or length(p)<9 or length(p)>15 or md not in ('pickup','delivery') or (md='delivery' and (length(ad)<4 or not c.delivery))
   or jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 40 then return jsonb_build_object('e','invalide');end if;
 perform pg_advisory_xact_lock(hashtext(p));
 -- anti-spam
 if (select count(*) from orders where phone=p and created_at>now()-interval '1 hour')>=5
  or (select count(*) from orders where phone=p and shop_id=c.shop_id and status='new')>=3
  or (select count(*) from orders where shop_id=c.shop_id and created_at>now()-interval '1 hour')>=60 then return jsonb_build_object('e','limite');end if;
 for l in select * from jsonb_array_elements(lines) loop
  if coalesce(l->>'q','') !~ '^[0-9]{1,3}$' or (l->>'q')::int<1 then return jsonb_build_object('e','invalide');end if;
  q:=(l->>'q')::int;
  select i into it from jsonb_array_elements(c.items) i where i->>'n'=l->>'n' limit 1;
  if it is null or coalesce(it->>'s','0')<>'1' then return jsonb_build_object('e','rupture','n',left(l->>'n',80));end if;
  res:=res||jsonb_build_object('n',it->>'n','q',q,'p',(it->>'p')::numeric);
  tot:=tot+q*(it->>'p')::numeric;
 end loop;
 insert into orders(shop_id,name,phone,addr,note,mode,items,total,cur)
  values(c.shop_id,left(nm,60),p,left(ad,200),left(trim(coalesce(nt,'')),200),md,res,round(tot,2),coalesce(c.cur,'FC')) returning token into tk;
 return jsonb_build_object('t',tk);
end$$;

create or replace function track_orders(tk uuid[]) returns jsonb language sql security definer stable set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('t',o.token,'s',o.status,'it',o.items,'tot',o.total,'cu',o.cur,'m',o.mode,'at',o.created_at,
   'shop',coalesce(c.name,''),'ph',coalesce(c.phone,'')) order by o.created_at desc),'[]')
 from orders o left join catalogs c on c.shop_id=o.shop_id where o.token=any(tk[1:30])$$;

create or replace function cancel_order(tk uuid) returns text language plpgsql security definer set search_path=public as $$begin
 update orders set status='cancelled',updated_at=now() where token=tk and status='new';
 return case when found then 'ok' else 'trop_tard' end;end$$;

-- Commerçant
create or replace function market_get(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager')) then return null;end if;
 return coalesce((select jsonb_build_object('pub',true,'on',market,'area',area,'d',delivery) from catalogs where shop_id=s),jsonb_build_object('pub',false,'on',false,'area','','d',true));end$$;

create or replace function set_market(s uuid,o boolean,ar text,dl boolean) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager')) then return 'interdit';end if;
 if o and not is_premium(s) then return 'premium';end if;
 update catalogs set market=coalesce(o,false),area=left(trim(coalesce(ar,'')),60),delivery=coalesce(dl,true) where shop_id=s;
 return case when found then 'ok' else 'nocat' end;end$$;

create or replace function shop_orders(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid()) then return '[]';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'n',name,'ph',phone,'ad',addr,'nt',note,'m',mode,'it',items,'tot',total,'cu',cur,'s',status,'at',created_at) order by created_at desc),'[]')
  from (select * from orders where shop_id=s order by created_at desc limit 100) x);end$$;

create or replace function set_order_status(oid bigint,st text) returns text language plpgsql security definer set search_path=public as $$begin
 update orders o set status=st,updated_at=now() where o.id=oid
  and exists(select 1 from members m where m.shop_id=o.shop_id and m.user_id=auth.uid())
  and ((o.status='new' and st in ('accepted','refused')) or (o.status='accepted' and st in ('ready','refused')) or (o.status='ready' and st in ('done','refused')));
 return case when found then 'ok' else 'interdit' end;end$$;

revoke all on function market_list(text),market_shop(text),place_order(text,text,text,text,text,text,jsonb),track_orders(uuid[]),cancel_order(uuid),market_get(uuid),set_market(uuid,boolean,text,boolean),shop_orders(uuid),set_order_status(bigint,text) from public,anon,authenticated;
grant execute on function market_list(text),market_shop(text),place_order(text,text,text,text,text,text,jsonb),track_orders(uuid[]),cancel_order(uuid) to anon,authenticated;
grant execute on function market_get(uuid),set_market(uuid,boolean,text,boolean),shop_orders(uuid),set_order_status(bigint,text) to authenticated;

-- notification au propriétaire à chaque nouvelle commande
create or replace function notify_order() returns trigger language plpgsql security definer set search_path=public as $$
declare secret text;
begin
 begin
  if exists(select 1 from push_subs where shop_id=new.shop_id) then
   select hook_secret into secret from notif_conf where id=1;
   perform net.http_post(url:='https://cjrgqnbqeslrcdluasll.supabase.co/functions/v1/notify-sale',
    headers:=jsonb_build_object('Content-Type','application/json','x-hook-secret',secret),
    body:=jsonb_build_object('action','order','shop',new.shop_id,'total',new.total,'currency',new.cur,'name',new.name,'n',jsonb_array_length(new.items)));
  end if;
 exception when others then raise warning 'notify_order: %',sqlerrm; -- ne bloque jamais une commande
 end;
 return new;end$$;
revoke all on function notify_order() from public,anon,authenticated;
drop trigger if exists notify_order on orders;
create trigger notify_order after insert on orders for each row execute function notify_order();

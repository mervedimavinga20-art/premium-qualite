-- KIN BRUTE, espace client lot 2 : frais et livraison offerte, délai, pack, cadeau, avis.
-- Aucune donnée supprimée. Nécessite marche.sql et accueil.sql. Peut être relancé sans risque.
alter table shops add column if not exists market_fee numeric not null default 0;
alter table shops add column if not exists market_free numeric not null default 0;  -- 0 = pas de livraison offerte
alter table shops add column if not exists market_delay text not null default '';
alter table shops add column if not exists gift_from numeric not null default 0;    -- 0 = pas de cadeau
alter table shops add column if not exists gift_item text not null default '';
alter table orders add column if not exists fee numeric not null default 0;

-- Avis : un seul par commande terminée. Pour retirer un avis abusif (administrateur) :
--   delete from reviews where id = 123;
create table if not exists reviews(
 id bigint generated always as identity primary key,
 order_id bigint not null unique references orders on delete cascade,
 shop_id uuid not null references shops on delete cascade,
 name text not null, stars smallint not null check(stars between 1 and 5),
 body text not null default '', img text not null default '',
 at timestamptz not null default now());
create index if not exists reviews_shop on reviews(shop_id,at desc);
alter table reviews enable row level security;
revoke all on reviews from anon,authenticated;

create or replace function market_shop(mid uuid) returns jsonb language sql security definer stable set search_path=public as $$
 select jsonb_build_object('id',s.market_id,'n',coalesce(nullif(c.name,''),shop_label(s)),'ph',coalesce(c.phone,''),'a',s.market_area,
   'd',coalesce(c.delivery,true),'cu',coalesce(c.cur,'FC'),'it',coalesce(c.items,'[]'),
   'fee',s.market_fee,'free',s.market_free,'dt',s.market_delay,'gf',s.gift_from,
   'gi',case when exists(select 1 from jsonb_array_elements(coalesce(c.items,'[]')) i where i->>'n'=s.gift_item and i->>'s'='1') then s.gift_item else '' end,
   'nr',(select count(*) from reviews r where r.shop_id=s.id),
   'st',(select round(avg(stars),1) from reviews r where r.shop_id=s.id))
 from shops s left join catalogs c on c.shop_id=s.id where s.market_id=mid and s.market_visible$$;

-- prix, pack, frais et cadeau sont tous recalculés ici : le téléphone du client n'est jamais cru
create or replace function place_order(mid uuid,nm text,ph text,ad text,md text,nt text,lines jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare c catalogs; s shops; l jsonb; it jsonb; q int; u numeric; res jsonb:='[]'; tot numeric:=0; f numeric:=0; tk uuid; p text;
begin
 select c2.* into c from catalogs c2 join shops s2 on s2.id=c2.shop_id where s2.market_id=mid and s2.market_visible;
 if not found then return jsonb_build_object('e','boutique');end if;
 select * into s from shops where id=c.shop_id;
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
  u:=(it->>'p')::numeric;
  if coalesce(it->>'pq','') ~ '^[0-9]{1,3}$' and coalesce(it->>'pp','') ~ '^[0-9]+(\.[0-9]+)?$' then
   if (it->>'pq')::int>=2 and q>=(it->>'pq')::int and (it->>'pp')::numeric>0 and (it->>'pp')::numeric<u then u:=(it->>'pp')::numeric;end if;
  end if;
  res:=res||jsonb_build_object('n',it->>'n','q',q,'p',u);
  tot:=tot+q*u;
 end loop;
 if s.gift_from>0 and tot>=s.gift_from and exists(select 1 from jsonb_array_elements(c.items) i where i->>'n'=s.gift_item and i->>'s'='1') then
  res:=res||jsonb_build_object('n',s.gift_item,'q',1,'p',0,'g',true);
 end if;
 if md='delivery' and not (s.market_free>0 and tot>=s.market_free) then f:=s.market_fee;end if;
 insert into orders(shop_id,name,phone,addr,note,mode,items,total,cur,fee)
  values(c.shop_id,left(nm,60),p,left(ad,200),left(trim(coalesce(nt,'')),200),md,res,round(tot+f,2),coalesce(c.cur,'FC'),f) returning token into tk;
 return jsonb_build_object('t',tk);
end$$;

create or replace function track_orders(tk uuid[]) returns jsonb language sql security definer stable set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('t',o.token,'s',o.status,'it',o.items,'tot',o.total,'fee',o.fee,'cu',o.cur,'m',o.mode,'at',o.created_at,
   'shop',coalesce(c.name,''),'ph',coalesce(c.phone,''),'rv',exists(select 1 from reviews r where r.order_id=o.id)) order by o.created_at desc),'[]')
 from orders o left join catalogs c on c.shop_id=o.shop_id where o.token=any(tk[1:30])$$;

create or replace function add_review(tk uuid,st int,body text,img text) returns text language plpgsql security definer set search_path=public as $$
declare o orders;
begin
 select * into o from orders where token=tk;
 if not found then return 'invalide';end if;
 if o.status<>'done' then return 'pas_terminee';end if;
 if st is null or st not between 1 and 5 or length(coalesce(body,''))>400
  or not (coalesce(img,'')='' or (length(img)<=140000 and img ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')) then return 'invalide';end if;
 insert into reviews(order_id,shop_id,name,stars,body,img)
  values(o.id,o.shop_id,left(split_part(o.name,' ',1),30),st,trim(coalesce(body,'')),coalesce(img,'')) on conflict(order_id) do nothing;
 return case when found then 'ok' else 'deja' end;
end$$;

create or replace function market_reviews(mid uuid) returns jsonb language sql security definer stable set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('n',name,'st',stars,'b',body,'p',img,'at',at) order by at desc),'[]')
 from (select r.* from reviews r join shops s on s.id=r.shop_id where s.market_id=mid and s.market_visible order by r.at desc limit 12) x$$;

-- Commerçant : lecture seule de ses avis, réglages des offres
create or replace function shop_reviews(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid()) then return '[]';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('n',name,'st',stars,'b',body,'p',img,'at',at) order by at desc),'[]')
  from (select * from reviews where shop_id=s order by at desc limit 20) x);end$$;

create or replace function market_get(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager')) then return null;end if;
 return (select jsonb_build_object('pub',c.shop_id is not null,'on',x.market_visible,'area',x.market_area,'d',coalesce(c.delivery,true),
   'fee',x.market_fee,'free',x.market_free,'dt',x.market_delay,'gf',x.gift_from,'gi',x.gift_item,'cu',coalesce(c.cur,'FC'),
   'names',(select coalesce(jsonb_agg(i->>'n'),'[]') from jsonb_array_elements(coalesce(c.items,'[]')) i))
  from shops x left join catalogs c on c.shop_id=x.id where x.id=s);end$$;

create or replace function set_offers(s uuid,fee numeric,free numeric,dt text,gf numeric,gi text) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager')) then return 'interdit';end if;
 if coalesce(fee,0) not between 0 and 100000000 or coalesce(free,0) not between 0 and 100000000 or coalesce(gf,0) not between 0 and 100000000 then return 'invalide';end if;
 update shops set market_fee=coalesce(fee,0),market_free=coalesce(free,0),market_delay=left(trim(coalesce(dt,'')),60),
   gift_from=coalesce(gf,0),gift_item=left(coalesce(gi,''),200) where id=s;
 return 'ok';end$$;

create or replace function shop_orders(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid()) then return '[]';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'n',name,'ph',phone,'ad',addr,'nt',note,'m',mode,'it',items,'tot',total,'fee',fee,'cu',cur,'s',status,'at',created_at) order by created_at desc),'[]')
  from (select * from orders where shop_id=s order by created_at desc limit 100) x);end$$;

revoke all on function add_review(uuid,int,text,text),market_reviews(uuid),shop_reviews(uuid),set_offers(uuid,numeric,numeric,text,numeric,text) from public,anon,authenticated;
grant execute on function add_review(uuid,int,text,text),market_reviews(uuid) to anon,authenticated;
grant execute on function shop_reviews(uuid),set_offers(uuid,numeric,numeric,text,numeric,text) to authenticated;

-- KIN BRUTE MARCHÉ (version 2) : toutes les boutiques, discussion et commandes.
-- Script complet : à lancer en entier dans SQL Editor, même si la première version a déjà été lancée.
-- Aucune donnée supprimée. Nécessite premium-catalog.sql et notif.sql.
alter table catalogs add column if not exists market boolean not null default false;
alter table catalogs add column if not exists area text not null default '';
alter table catalogs add column if not exists delivery boolean not null default true;

alter table shops add column if not exists market_visible boolean not null default true;
alter table shops add column if not exists market_area text not null default '';
alter table shops add column if not exists market_id uuid not null default gen_random_uuid();
create unique index if not exists shops_market_id on shops(market_id);
-- anciennes signatures (fonctions seulement, pas de données)
drop function if exists market_shop(text);
drop function if exists place_order(text,text,text,text,text,text,jsonb);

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

-- Clients (sans compte) : toutes les boutiques non masquées
create or replace function shop_label(s shops) returns text language sql immutable as $$
 select left(coalesce(nullif(trim(s.data->'brand'->>'name'),''),nullif(trim(s.name),''),'Boutique'),80)$$;

create or replace function market_list(q text default '') returns jsonb language sql security definer stable set search_path=public as $$
 with l as (select s.market_id id,coalesce(nullif(c.name,''),shop_label(s)) n,s.market_area a,coalesce(c.delivery,true) d,
     coalesce(jsonb_array_length(c.items),0) k,is_premium(s.id) pro,c.items
   from shops s left join catalogs c on c.shop_id=s.id where s.market_visible),
 f as (select * from l where coalesce(q,'')='' or strpos(lower(n||' '||a),lower(left(q,60)))>0
     or exists(select 1 from jsonb_array_elements(coalesce(items,'[]')) i where strpos(lower(i->>'n'),lower(left(q,60)))>0)
   order by pro desc,(k>0) desc,n limit 200)
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'n',n,'a',a,'d',d,'k',k,'pro',pro,
   'im',(select coalesce(jsonb_agg(x.i),'[]') from (select i->>'i' i from jsonb_array_elements(coalesce(items,'[]')) i where coalesce(i->>'i','')<>'' limit 3) x))
   order by pro desc,(k>0) desc,n),'[]') from f$$;

create or replace function market_shop(mid uuid) returns jsonb language sql security definer stable set search_path=public as $$
 select jsonb_build_object('id',s.market_id,'n',coalesce(nullif(c.name,''),shop_label(s)),'ph',coalesce(c.phone,''),'a',s.market_area,
   'd',coalesce(c.delivery,true),'cu',coalesce(c.cur,'FC'),'it',coalesce(c.items,'[]'))
 from shops s left join catalogs c on c.shop_id=s.id where s.market_id=mid and s.market_visible$$;

-- les prix sont relus dans le catalogue : ceux envoyés par le téléphone sont ignorés
create or replace function place_order(mid uuid,nm text,ph text,ad text,md text,nt text,lines jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare c catalogs; l jsonb; it jsonb; q int; res jsonb:='[]'; tot numeric:=0; tk uuid; p text;
begin
 select c2.* into c from catalogs c2 join shops s2 on s2.id=c2.shop_id where s2.market_id=mid and s2.market_visible;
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
 return (select jsonb_build_object('pub',c.shop_id is not null,'on',x.market_visible,'area',x.market_area,'d',coalesce(c.delivery,true))
   from shops x left join catalogs c on c.shop_id=x.id where x.id=s);end$$;

create or replace function set_market(s uuid,o boolean,ar text,dl boolean) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager')) then return 'interdit';end if;
 update shops set market_visible=coalesce(o,true),market_area=left(trim(coalesce(ar,'')),60) where id=s;
 update catalogs set delivery=coalesce(dl,true) where shop_id=s;
 return 'ok';end$$;

create or replace function shop_orders(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid()) then return '[]';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'n',name,'ph',phone,'ad',addr,'nt',note,'m',mode,'it',items,'tot',total,'cu',cur,'s',status,'at',created_at) order by created_at desc),'[]')
  from (select * from orders where shop_id=s order by created_at desc limit 100) x);end$$;

create or replace function set_order_status(oid bigint,st text) returns text language plpgsql security definer set search_path=public as $$begin
 update orders o set status=st,updated_at=now() where o.id=oid
  and exists(select 1 from members m where m.shop_id=o.shop_id and m.user_id=auth.uid())
  and ((o.status='new' and st in ('accepted','refused')) or (o.status='accepted' and st in ('ready','refused')) or (o.status='ready' and st in ('done','refused')));
 return case when found then 'ok' else 'interdit' end;end$$;

-- Discussion client <-> boutique
create table if not exists market_chats(
 id bigint generated always as identity primary key,
 shop_id uuid not null references shops on delete cascade,
 token uuid not null unique, name text not null,
 created_at timestamptz not null default now(), last_at timestamptz not null default now(),
 shop_unread int not null default 0, client_unread int not null default 0, blocked boolean not null default false);
create index if not exists market_chats_shop on market_chats(shop_id,last_at desc);
create table if not exists market_msgs(
 id bigint generated always as identity primary key,
 chat_id bigint not null references market_chats on delete cascade,
 from_shop boolean not null, body text not null default '', img text not null default '',
 at timestamptz not null default now());
create index if not exists market_msgs_chat on market_msgs(chat_id,id);
alter table market_chats enable row level security;
alter table market_msgs enable row level security;
revoke all on market_chats,market_msgs from anon,authenticated;

-- petite photo JPEG encodée, rien d'autre
create or replace function chat_ok(body text,img text) returns boolean language sql immutable as $$
 select length(coalesce(body,''))<=800 and (trim(coalesce(body,''))<>'' or coalesce(img,'')<>'')
  and (coalesce(img,'')='' or (length(img)<=260000 and img ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'))$$;

create or replace function chat_send(mid uuid,tk uuid,nm text,body text,img text) returns jsonb language plpgsql security definer set search_path=public as $$
declare c market_chats; s shops; i bigint;
begin
 if tk is null or not chat_ok(body,img) then return jsonb_build_object('e','invalide');end if;
 perform pg_advisory_xact_lock(hashtext(tk::text));
 select * into c from market_chats where token=tk;
 if not found then
  select * into s from shops where market_id=mid and market_visible;
  if not found then return jsonb_build_object('e','boutique');end if;
  if length(trim(coalesce(nm,'')))<2 then return jsonb_build_object('e','nom');end if;
  if (select count(*) from market_chats where shop_id=s.id and created_at>now()-interval '1 hour')>=40
   or (select count(*) from market_chats where created_at>now()-interval '1 hour')>=300 then return jsonb_build_object('e','limite');end if;
  insert into market_chats(shop_id,token,name) values(s.id,tk,left(trim(nm),60)) returning * into c;
 end if;
 if c.blocked then return jsonb_build_object('e','bloque');end if;
 if (select count(*) from market_msgs where chat_id=c.id and not from_shop and at>now()-interval '1 minute')>=12
  or (select count(*) from market_msgs where chat_id=c.id and not from_shop and at>now()-interval '1 day')>=200
  or (coalesce(img,'')<>'' and (select count(*) from market_msgs where chat_id=c.id and not from_shop and market_msgs.img<>'' and at>now()-interval '1 day')>=15)
  then return jsonb_build_object('e','limite');end if;
 insert into market_msgs(chat_id,from_shop,body,img) values(c.id,false,trim(coalesce(body,'')),coalesce(img,'')) returning id into i;
 update market_chats set last_at=now(),shop_unread=shop_unread+1 where id=c.id;
 return jsonb_build_object('ok',i);
end$$;

create or replace function chat_msgs(c bigint,after bigint) returns jsonb language sql security definer stable set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('i',id,'s',from_shop,'b',body,'p',img,'at',at) order by id),'[]')
 from (select * from market_msgs where chat_id=c and id>coalesce(after,0) order by id desc limit 60) x$$;

create or replace function chat_get(tk uuid,after bigint) returns jsonb language plpgsql security definer set search_path=public as $$
declare c market_chats;
begin
 select * into c from market_chats where token=tk;
 if not found then return jsonb_build_object('msgs','[]'::jsonb);end if;
 update market_chats set client_unread=0 where id=c.id and client_unread>0;
 return jsonb_build_object('msgs',chat_msgs(c.id,after));
end$$;

create or replace function chat_list(tk uuid[]) returns jsonb language sql security definer stable set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('t',c.token,'id',s.market_id,'n',coalesce(nullif(k.name,''),shop_label(s)),'u',c.client_unread,'at',c.last_at,
   'last',(select case when m.body='' then '📷 Photo' else left(m.body,80) end from market_msgs m where m.chat_id=c.id order by m.id desc limit 1)) order by c.last_at desc),'[]')
 from market_chats c join shops s on s.id=c.shop_id left join catalogs k on k.shop_id=s.id where c.token=any(tk[1:50])$$;

create or replace function shop_chats(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid()) then return '[]';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'n',c.name,'u',c.shop_unread,'at',c.last_at,'x',c.blocked,
   'last',(select case when m.body='' then '📷 Photo' else left(m.body,80) end from market_msgs m where m.chat_id=c.id order by m.id desc limit 1)) order by c.last_at desc),'[]')
  from (select * from market_chats where shop_id=s order by last_at desc limit 100) c);end$$;

create or replace function shop_chat_get(s uuid,c bigint,after bigint) returns jsonb language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid()) or not exists(select 1 from market_chats where id=c and shop_id=s) then return '[]';end if;
 update market_chats set shop_unread=0 where id=c and shop_unread>0;
 return chat_msgs(c,after);end$$;

create or replace function shop_chat_send(s uuid,c bigint,body text,img text) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid()) or not exists(select 1 from market_chats where id=c and shop_id=s) then return 'interdit';end if;
 if not chat_ok(body,img) then return 'invalide';end if;
 insert into market_msgs(chat_id,from_shop,body,img) values(c,true,trim(coalesce(body,'')),coalesce(img,''));
 update market_chats set last_at=now(),client_unread=client_unread+1,shop_unread=0 where id=c;
 return 'ok';end$$;

create or replace function shop_chat_block(s uuid,c bigint,b boolean) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager')) then return 'interdit';end if;
 update market_chats set blocked=b where id=c and shop_id=s;return 'ok';end$$;

revoke all on function shop_label(shops),chat_msgs(bigint,bigint),chat_ok(text,text) from public,anon,authenticated;
revoke all on function market_list(text),market_shop(uuid),place_order(uuid,text,text,text,text,text,jsonb),track_orders(uuid[]),cancel_order(uuid),market_get(uuid),set_market(uuid,boolean,text,boolean),shop_orders(uuid),set_order_status(bigint,text),
 chat_send(uuid,uuid,text,text,text),chat_get(uuid,bigint),chat_list(uuid[]),shop_chats(uuid),shop_chat_get(uuid,bigint,bigint),shop_chat_send(uuid,bigint,text,text),shop_chat_block(uuid,bigint,boolean) from public,anon,authenticated;
grant execute on function market_list(text),market_shop(uuid),place_order(uuid,text,text,text,text,text,jsonb),track_orders(uuid[]),cancel_order(uuid),chat_send(uuid,uuid,text,text,text),chat_get(uuid,bigint),chat_list(uuid[]) to anon,authenticated;
grant execute on function market_get(uuid),set_market(uuid,boolean,text,boolean),shop_orders(uuid),set_order_status(bigint,text),shop_chats(uuid),shop_chat_get(uuid,bigint,bigint),shop_chat_send(uuid,bigint,text,text),shop_chat_block(uuid,bigint,boolean) to authenticated;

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

-- notification à la boutique pour un message client (au plus une par minute et par discussion)
create or replace function notify_chat() returns trigger language plpgsql security definer set search_path=public as $$
declare secret text; c market_chats;
begin
 begin
  if new.from_shop then return new;end if;
  select * into c from market_chats where id=new.chat_id;
  if exists(select 1 from market_msgs where chat_id=new.chat_id and not from_shop and id<>new.id and at>now()-interval '1 minute') then return new;end if;
  if exists(select 1 from push_subs where shop_id=c.shop_id) then
   select hook_secret into secret from notif_conf where id=1;
   perform net.http_post(url:='https://cjrgqnbqeslrcdluasll.supabase.co/functions/v1/notify-sale',
    headers:=jsonb_build_object('Content-Type','application/json','x-hook-secret',secret),
    body:=jsonb_build_object('action','msg','shop',c.shop_id,'name',c.name,'text',case when new.body='' then '📷 Photo' else left(new.body,80) end));
  end if;
 exception when others then raise warning 'notify_chat: %',sqlerrm;
 end;
 return new;end$$;
revoke all on function notify_chat() from public,anon,authenticated;
drop trigger if exists notify_chat on market_msgs;
create trigger notify_chat after insert on market_msgs for each row execute function notify_chat();

-- publier ses articles et recevoir les notifications : ouvert aussi aux comptes Gratuit
create or replace function publish_catalog(s uuid,sl text,nm text,ph text,cu text,it jsonb) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager')) then return 'interdit';end if;
 sl:=lower(coalesce(sl,''));if sl !~ '^[a-z0-9-]{3,40}$' then return 'invalide';end if;
 if jsonb_typeof(it)<>'array' or jsonb_array_length(it)>500 or length(it::text)>400000 then return 'invalide';end if;
 insert into catalogs(shop_id,slug,name,phone,cur,items,updated_at) values(s,sl,left(nm,80),left(ph,30),left(cu,5),it,now())
 on conflict(shop_id) do update set slug=excluded.slug,name=excluded.name,phone=excluded.phone,cur=excluded.cur,items=excluded.items,updated_at=now();
 return 'ok';
exception when unique_violation then return 'slug_pris';end$$;

create or replace function save_push(s uuid,e text,k text,a text) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role='owner') then raise exception 'interdit';end if;
 if length(e)>1000 or length(k)>200 or length(a)>100 or e !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/' then raise exception 'invalide';end if;
 insert into push_subs(endpoint,shop_id,user_id,p256dh,auth) values(e,s,auth.uid(),k,a)
  on conflict(endpoint,shop_id) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,at=now();
 delete from push_subs where shop_id=s and endpoint not in(select endpoint from push_subs where shop_id=s order by at desc limit 10);
 return 'ok';end$$;

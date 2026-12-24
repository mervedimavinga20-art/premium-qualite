-- Notifications de vente. Ajoute seulement, ne supprime aucune donnée.
create extension if not exists pg_net;

-- clés (créées par la fonction) et secret interne : illisibles par les utilisateurs
create table if not exists notif_conf(id int primary key check(id=1),vapid_public text,vapid_private text,hook_secret text not null);
insert into notif_conf(id,hook_secret) values(1,gen_random_uuid()::text||gen_random_uuid()::text) on conflict(id) do nothing;
alter table notif_conf enable row level security;
revoke all on notif_conf from anon,authenticated;
grant all on notif_conf to service_role;

create table if not exists push_subs(endpoint text not null,shop_id uuid not null references shops on delete cascade,user_id uuid not null,p256dh text not null,auth text not null,at timestamptz not null default now(),primary key(endpoint,shop_id));
alter table push_subs enable row level security;
revoke all on push_subs from anon,authenticated;
grant all on push_subs to service_role;

create or replace function save_push(s uuid,e text,k text,a text) returns text language plpgsql security definer set search_path=public as $$begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role='owner') then raise exception 'interdit';end if;
 if not is_premium(s) then return 'premium';end if;
 if length(e)>1000 or length(k)>200 or length(a)>100 or e !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/' then raise exception 'invalide';end if;
 insert into push_subs(endpoint,shop_id,user_id,p256dh,auth) values(e,s,auth.uid(),k,a)
  on conflict(endpoint,shop_id) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,at=now();
 delete from push_subs where shop_id=s and endpoint not in(select endpoint from push_subs where shop_id=s order by at desc limit 10);
 return 'ok';end$$;
create or replace function drop_push(e text) returns void language sql security definer set search_path=public as $$delete from push_subs where endpoint=e and user_id=auth.uid()$$;
revoke all on function save_push(uuid,text,text,text),drop_push(text) from public,anon;
grant execute on function save_push(uuid,text,text,text),drop_push(text) to authenticated;

create or replace function notify_sale() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; total numeric; item text; q1 numeric; secret text; who text;
begin
 begin
  if not exists(select 1 from push_subs p join members m on m.shop_id=p.shop_id and m.user_id=p.user_id and m.role='owner' where p.shop_id=new.id) or not is_premium(new.id) then return new;end if;
  with o as (select e->>'id' id,(e->>'sold')::numeric sold from jsonb_array_elements(coalesce(old.data->'moves','[]')) e),
  s as (select e,coalesce((e->>'sold')::numeric,0)-coalesce(o.sold,0) q from jsonb_array_elements(coalesce(new.data->'moves','[]')) e
        left join o on o.id=e->>'id' where coalesce(e->>'date','')>=to_char(now()-interval '7 days','YYYY-MM-DD'))
  select count(*) filter(where coalesce(e->>'aid','')<>''),
         sum(q*coalesce((e->>'price')::numeric,0)),
         max(coalesce(e->>'item',(select r->>'desc' from jsonb_array_elements(coalesce(new.data->'books','[]')) b,jsonb_array_elements(b->'rows') r where r->>'id'=e->>'aid' limit 1))) filter(where coalesce(e->>'aid','')<>''),
         max(q) filter(where coalesce(e->>'aid','')<>'')
    into n,total,item,q1 from s where q>0;
  if coalesce(n,0)=0 then return new;end if;
  select hook_secret into secret from notif_conf where id=1;
  select email into who from members where shop_id=new.id and user_id=auth.uid();
  perform net.http_post(url:='https://cjrgqnbqeslrcdluasll.supabase.co/functions/v1/notify-sale',
   headers:=jsonb_build_object('Content-Type','application/json','x-hook-secret',secret),
   body:=jsonb_build_object('action','sale','shop',new.id,'n',n,'total',round(total,2),'item',left(item,60),'qty',q1,'by',split_part(coalesce(who,''),'@',1),'currency',coalesce(new.data->'set'->>'monnaie','$')));
 exception when others then raise warning 'notify_sale: %',sqlerrm; -- ne bloque jamais une vente
 end;
 return new;end$$;
drop trigger if exists notify_sale on shops;
create trigger notify_sale after update of data on shops for each row execute function notify_sale();

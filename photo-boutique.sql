-- KIN BRUTE : photo de profil des boutiques dans l'espace client.
-- Aucune table ni donnée modifiée : deux fonctions de lecture sont mises à jour.
create or replace function shop_photo(s shops) returns text language sql immutable as $$
 select case when s.data->'brand'->>'logo' ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$'
   and length(s.data->'brand'->>'logo')<=60000 then s.data->'brand'->>'logo' else '' end$$;
revoke all on function shop_photo(shops) from public,anon,authenticated;

create or replace function market_list(q text default '') returns jsonb language sql security definer stable set search_path=public as $$
 with l as (select s.market_id id,coalesce(nullif(c.name,''),shop_label(s)) n,s.market_area a,coalesce(c.delivery,true) d,
     coalesce(jsonb_array_length(c.items),0) k,is_premium(s.id) pro,c.items,shop_photo(s) lg
   from shops s left join catalogs c on c.shop_id=s.id where s.market_visible),
 f as (select * from l where coalesce(q,'')='' or strpos(lower(n||' '||a),lower(left(q,60)))>0
     or exists(select 1 from jsonb_array_elements(coalesce(items,'[]')) i where strpos(lower(i->>'n'),lower(left(q,60)))>0)
   order by pro desc,(k>0) desc,n limit 200)
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'n',n,'a',a,'d',d,'k',k,'pro',pro,'lg',case when k>0 then lg else '' end,
   'im',(select coalesce(jsonb_agg(x.i),'[]') from (select i->>'i' i from jsonb_array_elements(coalesce(items,'[]')) i where coalesce(i->>'i','')<>'' limit 3) x))
   order by pro desc,(k>0) desc,n),'[]') from f$$;

create or replace function market_shop(mid uuid) returns jsonb language sql security definer stable set search_path=public as $$
 select jsonb_build_object('id',s.market_id,'n',coalesce(nullif(c.name,''),shop_label(s)),'ph',coalesce(c.phone,''),'a',s.market_area,
   'd',coalesce(c.delivery,true),'cu',coalesce(c.cur,'FC'),'it',coalesce(c.items,'[]'),'lg',shop_photo(s),
   'fee',s.market_fee,'free',s.market_free,'dt',s.market_delay,'gf',s.gift_from,
   'gi',case when exists(select 1 from jsonb_array_elements(coalesce(c.items,'[]')) i where i->>'n'=s.gift_item and i->>'s'='1') then s.gift_item else '' end,
   'nr',(select count(*) from reviews r where r.shop_id=s.id),
   'st',(select round(avg(stars),1) from reviews r where r.shop_id=s.id))
 from shops s left join catalogs c on c.shop_id=s.id where s.market_id=mid and s.market_visible$$;

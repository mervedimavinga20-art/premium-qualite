-- KIN BRUTE : accueil client (fil d'articles) et 5 photos gratuites.
-- Aucune table créée, modifiée ou supprimée. Nécessite marche.sql.
create or replace function market_feed(q text default '', cat text default '') returns jsonb
language sql security definer stable set search_path=public as $$
 with a as (
  select s.market_id id, coalesce(nullif(c.name,''),shop_label(s)) sh, coalesce(c.cur,'FC') cu,
    is_premium(s.id) pro, c.updated_at at, i
  from shops s join catalogs c on c.shop_id=s.id
   cross join lateral jsonb_array_elements(c.items) i
  where s.market_visible and coalesce(i->>'s','0')='1'
    and (coalesce(cat,'')='' or i->>'k'=cat)
    and (coalesce(q,'')='' or strpos(lower(i->>'n'),lower(left(q,60)))>0)),
 l as (select * from a order by (coalesce(i->>'i','')<>'') desc, pro desc, at desc, i->>'n' limit 60)
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'sh',sh,'cu',cu,'n',i->>'n','p',i->'p',
   'i',coalesce(i->>'i',''),'pr',coalesce(i->>'pr','0')='1')
   order by (coalesce(i->>'i','')<>'') desc, pro desc, at desc, i->>'n'),'[]') from l$$;
revoke all on function market_feed(text,text) from public;
grant execute on function market_feed(text,text) to anon, authenticated;

-- 5 photos gratuites par boutique (illimité en Pro). Aucune photo existante n'est supprimée.
create or replace function photo_ok(s uuid) returns boolean language sql security definer volatile set search_path=public as $$
 select exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager'))
  and (is_premium(s) or (select count(*) from storage.objects where bucket_id='catalog' and name like s::text||'/%')<5)$$;
revoke all on function photo_ok(uuid) from public,anon;
grant execute on function photo_ok(uuid) to authenticated;
drop policy if exists cat_img_ins on storage.objects;
create policy cat_img_ins on storage.objects for insert to authenticated
 with check(bucket_id='catalog' and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' then photo_ok(((storage.foldername(name))[1])::uuid) else false end);

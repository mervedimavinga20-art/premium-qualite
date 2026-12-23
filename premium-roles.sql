-- KIN BRUTE : droits du vendeur (relançable sans danger). Aucune table ni donnée supprimée.
begin;
create or replace function can_manage(s uuid) returns boolean language sql security definer stable set search_path=public as
$$select exists(select 1 from members where shop_id=s and user_id=auth.uid() and role in ('owner','manager'))$$;

drop policy if exists shops_sel on shops;create policy shops_sel on shops for select using(can_manage(id));
drop policy if exists shops_upd on shops;create policy shops_upd on shops for update using(can_manage(id)) with check(can_manage(id));

drop policy if exists cat_img_ins on storage.objects;
create policy cat_img_ins on storage.objects for insert to authenticated
 with check(bucket_id='catalog' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and can_manage(((storage.foldername(name))[1])::uuid) and is_premium(((storage.foldername(name))[1])::uuid));
drop policy if exists cat_img_upd on storage.objects;
create policy cat_img_upd on storage.objects for update to authenticated
 using(bucket_id='catalog' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and can_manage(((storage.foldername(name))[1])::uuid));
drop policy if exists cat_img_del on storage.objects;
create policy cat_img_del on storage.objects for delete to authenticated
 using(bucket_id='catalog' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and can_manage(((storage.foldername(name))[1])::uuid));

create or replace function my_shop_names() returns table(id uuid,name text) language sql security definer stable set search_path=public as
$$select s.id,s.name from shops s join members m on m.shop_id=s.id where m.user_id=auth.uid()$$;

-- Ce que reçoit le vendeur : sans prix d'achat, dépenses, revendeurs ni paiements aux revendeurs
create or replace function seller_get(s uuid) returns jsonb language plpgsql security definer stable set search_path=public as $$
declare sh shops; me members; d jsonb;begin
 select * into me from members where shop_id=s and user_id=auth.uid();
 if me.user_id is null then raise exception 'interdit';end if;
 select * into sh from shops where id=s; d:=sh.data;
 return jsonb_build_object('name',sh.name,'rev',sh.rev,'data',jsonb_build_object(
  'brand',coalesce(d->'brand','{}'),'set',coalesce(d->'set','{}'),
  'books',(select coalesce(jsonb_agg(b||jsonb_build_object('rows',
     (select coalesce(jsonb_agg((r-'cost'-'exp')||'{"cost":0,"exp":0}' order by j),'[]') from jsonb_array_elements(coalesce(b->'rows','[]')) with ordinality y(r,j))) order by i),'[]')
     from jsonb_array_elements(coalesce(d->'books','[]')) with ordinality x(b,i)),
  'moves',(select coalesce(jsonb_agg(case when m->>'rid'='shop' then m else jsonb_build_object('id',m->'id','rid','x','aid',m->'aid','item','','date','','given',m->'given','ret',m->'ret','sold',0,'price',0) end order by i),'[]')
     from jsonb_array_elements(coalesce(d->'moves','[]')) with ordinality x(m,i)),
  'pays',(select coalesce(jsonb_agg(p order by i),'[]') from jsonb_array_elements(coalesce(d->'pays','[]')) with ordinality x(p,i) where p->>'rid' like 'c:%'),
  'resellers','[]'::jsonb,'clients',coalesce(d->'clients','[]'),'cbl',coalesce(d->'cbl','[]'),
  'closures',(select coalesce(jsonb_agg(c),'[]') from jsonb_array_elements(coalesce(d->'closures','[]')) c where lower(c->>'scope')=lower(me.email))));
end$$;

-- Le vendeur ne peut qu'AJOUTER : ventes, clients, fidélité, clôture de sa caisse
create or replace function seller_push(s uuid,p jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare me members; d jsonb; x jsonb; r jsonb; refused int:=0; changed boolean:=false;
 q numeric; pr numeric; c text; bal numeric; sales jsonb:='{}'; pct numeric;
begin
 select * into me from members where shop_id=s and user_id=auth.uid();
 if me.user_id is null then raise exception 'interdit';end if;
 if pg_column_size(p)>200000 then raise exception 'trop_grand';end if;
 select data into d from shops where id=s for update;
 d:=jsonb_build_object('moves','[]'::jsonb,'clients','[]'::jsonb,'cbl','[]'::jsonb,'closures','[]'::jsonb)||d;

 for x in select * from jsonb_array_elements(coalesce(p->'clients','[]')) loop
  continue when exists(select 1 from jsonb_array_elements(d->'clients') e where e->>'id'=x->>'id');
  if coalesce(x->>'id','')='' or coalesce(trim(x->>'name'),'')='' then refused:=refused+1;continue;end if;
  d:=jsonb_set(d,'{clients}',d->'clients'||jsonb_build_object('id',x->>'id','name',left(x->>'name',80),'phone',left(coalesce(x->>'phone',''),30)));changed:=true;
 end loop;

 -- articles d'abord, remises fidélité ensuite
 for x in select e from jsonb_array_elements(coalesce(p->'moves','[]')) e order by (coalesce(e->>'aid','')='') loop
  continue when exists(select 1 from jsonb_array_elements(d->'moves') e where e->>'id'=x->>'id');
  q:=(x->>'sold')::numeric; pr:=(x->>'price')::numeric; c:=coalesce(x->>'cid','');
  if coalesce(x->>'id','')='' or x->>'rid'<>'shop' or q is null or pr is null or q<=0
     or (c<>'' and not exists(select 1 from jsonb_array_elements(d->'clients') e where e->>'id'=c)) then refused:=refused+1;continue;end if;
  if coalesce(x->>'aid','')<>'' then
   select e into r from jsonb_array_elements(d->'books') b,jsonb_array_elements(b->'rows') e where e->>'id'=x->>'aid' limit 1;
   if r is null or pr<coalesce((r->>'price')::numeric,0) then refused:=refused+1;continue;end if;
   x:=x||jsonb_build_object('item',r->>'desc','given',q,'ret',0);
   sales:=jsonb_set(sales,array[c],to_jsonb(coalesce((sales->>c)::numeric,0)+q*pr));
  else
   select coalesce(sum((e->>'amount')::numeric),0) into bal from jsonb_array_elements(d->'cbl') e where e->>'cid'=c;
   if c='' or q<>1 or pr>=0 or -pr>bal+0.01 or -pr>coalesce((sales->>c)::numeric,0)+0.01 then refused:=refused+1;continue;end if;
   d:=jsonb_set(d,'{cbl}',d->'cbl'||jsonb_build_object('id',x->>'id','cid',c,'amount',pr,'date',x->>'date'));
   sales:=jsonb_set(sales,array[c],to_jsonb((sales->>c)::numeric+pr));
   x:=x||'{"given":0,"ret":0,"aid":""}';
  end if;
  x:=x||jsonb_build_object('by',me.email,'credit',coalesce((x->>'credit')::boolean,false));
  d:=jsonb_set(d,'{moves}',jsonb_build_array(x)||(d->'moves'));changed:=true;
 end loop;

 -- cashback gagné : plafonné au pourcentage des ventes acceptées dans cet envoi
 pct:=coalesce(nullif(d->'set'->>'loyaltyPct','')::numeric,0);
 for x in select * from jsonb_array_elements(coalesce(p->'cbl','[]')) loop
  c:=coalesce(x->>'cid','');q:=(x->>'amount')::numeric;
  continue when q is null or q<=0 or exists(select 1 from jsonb_array_elements(d->'cbl') e where e->>'id'=x->>'id');
  if c='' or q>coalesce((sales->>c)::numeric,0)*pct/100+0.01 then refused:=refused+1;continue;end if;
  d:=jsonb_set(d,'{cbl}',d->'cbl'||jsonb_build_object('id',x->>'id','cid',c,'amount',q,'date',x->>'date'));
  sales:=jsonb_set(sales,array[c],to_jsonb((sales->>c)::numeric-q*100/pct));changed:=true;
 end loop;

 for x in select * from jsonb_array_elements(coalesce(p->'closures','[]')) loop
  continue when exists(select 1 from jsonb_array_elements(d->'closures') e where e->>'id'=x->>'id' or (e->>'date'=x->>'date' and lower(e->>'scope')=lower(me.email)));
  d:=jsonb_set(d,'{closures}',d->'closures'||(x||jsonb_build_object('scope',me.email,'by',me.email)));changed:=true;
 end loop;

 if changed then update shops set data=d,rev=rev+1,updated_at=now() where id=s;end if;
 if refused>0 then insert into journal(shop_id,action,detail) values(s,'refus',refused||' opération(s) vendeur refusée(s)');end if;
 return jsonb_build_object('refused',refused);
end$$;
revoke all on function seller_get(uuid),seller_push(uuid,jsonb),my_shop_names() from public,anon;
grant execute on function seller_get(uuid),seller_push(uuid,jsonb),my_shop_names() to authenticated;
-- un vendeur ne voit que sa propre fiche, pas les emails de l'équipe
drop policy if exists mem_sel on members;
create policy mem_sel on members for select using (user_id = auth.uid() or can_manage(shop_id));
commit;

-- KIN BRUTE : ventes vendeur securisees (a executer apres premium-roles.sql)
-- Ne supprime et ne modifie aucune donnee : remplace seulement la fonction d'envoi.
begin;

-- nombre fini, sinon null (refuse NaN, Infinity, texte)
create or replace function pq_num(t text) returns numeric language sql immutable set search_path=public as $$
 select case when length(t)<=20 and t ~ '^-?[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]{1,2})?$' then t::numeric end $$;

-- date AAAA-MM-JJ valide et non future, sinon date du serveur (Kinshasa)
create or replace function pq_date(t text) returns text language plpgsql stable set search_path=public as $$
declare today date:=(now() at time zone 'Africa/Kinshasa')::date;
begin
 if t ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and t::date between date '2020-01-01' and today then return t;end if;
 return today::text;
exception when others then return today::text;
end$$;
revoke all on function pq_num(text),pq_date(text) from public,anon,authenticated;

create or replace function seller_push(s uuid,p jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare me members; d jsonb; x jsonb; r jsonb; m jsonb; refused int:=0; changed boolean:=false;
 q numeric; pr numeric; c text; i text; a text; dt text; bal numeric; stock numeric; sales jsonb:='{}'; pct numeric;
begin
 select * into me from members where shop_id=s and user_id=auth.uid();
 if me.user_id is null then raise exception 'interdit';end if;
 if pg_column_size(p)>200000 then raise exception 'trop_grand';end if;
 select data into d from shops where id=s for update;
 d:=jsonb_build_object('moves','[]'::jsonb,'clients','[]'::jsonb,'cbl','[]'::jsonb,'closures','[]'::jsonb)||d;

 for x in select * from jsonb_array_elements(coalesce(p->'clients','[]')) loop
  i:=coalesce(x->>'id','');
  continue when exists(select 1 from jsonb_array_elements(d->'clients') e where e->>'id'=i);
  if i='' or length(i)>40 or coalesce(trim(x->>'name'),'')='' then refused:=refused+1;continue;end if;
  d:=jsonb_set(d,'{clients}',d->'clients'||jsonb_build_object('id',i,'name',left(x->>'name',80),'phone',left(coalesce(x->>'phone',''),30)));changed:=true;
 end loop;

 -- articles d'abord, remises fidelite ensuite
 for x in select e from jsonb_array_elements(coalesce(p->'moves','[]')) e order by (coalesce(e->>'aid','')='') loop
  i:=coalesce(x->>'id','');
  continue when exists(select 1 from jsonb_array_elements(d->'moves') e where e->>'id'=i);
  q:=pq_num(x->>'sold'); pr:=pq_num(x->>'price'); c:=coalesce(x->>'cid',''); a:=coalesce(x->>'aid','');
  if i='' or length(i)>40 or x->>'rid' is distinct from 'shop' or q is null or pr is null or q<=0
     or (c<>'' and not exists(select 1 from jsonb_array_elements(d->'clients') e where e->>'id'=c)) then refused:=refused+1;continue;end if;
  dt:=pq_date(x->>'date');
  m:=jsonb_build_object('id',i,'date',dt,'rid','shop','cid',c,'ret',0,'by',me.email,
     'credit',coalesce(x->>'credit','')='true',
     'pm',case when x->>'pm' in ('momo','credit') then x->>'pm' else 'cash' end);
  if a<>'' then
   select e into r from jsonb_array_elements(d->'books') b,jsonb_array_elements(b->'rows') e where e->>'id'=a limit 1;
   -- le prix doit etre exactement celui de l'article
   if r is null or pr is distinct from coalesce(pq_num(r->>'price'),0) then refused:=refused+1;continue;end if;
   select coalesce(pq_num(r->>'qty'),0)-coalesce(sum(coalesce(pq_num(e->>'given'),0)-coalesce(pq_num(e->>'ret'),0)),0)
     into stock from jsonb_array_elements(d->'moves') e where e->>'aid'=a;
   if q>stock then refused:=refused+1;continue;end if;
   m:=m||jsonb_build_object('aid',a,'item',r->>'desc','given',q,'sold',q,'price',pr);
   sales:=jsonb_set(sales,array[c],to_jsonb(coalesce((sales->>c)::numeric,0)+q*pr));
  else
   select coalesce(sum(pq_num(e->>'amount')),0) into bal from jsonb_array_elements(d->'cbl') e where e->>'cid'=c;
   if c='' or q<>1 or pr>=0 or -pr>bal+0.01 or -pr>coalesce((sales->>c)::numeric,0)+0.01 then refused:=refused+1;continue;end if;
   d:=jsonb_set(d,'{cbl}',d->'cbl'||jsonb_build_object('id',i,'cid',c,'amount',pr,'date',dt));
   sales:=jsonb_set(sales,array[c],to_jsonb((sales->>c)::numeric+pr));
   m:=m||jsonb_build_object('aid','','item',left(coalesce(x->>'item',''),80),'given',0,'sold',1,'price',pr);
  end if;
  d:=jsonb_set(d,'{moves}',jsonb_build_array(m)||(d->'moves'));changed:=true;
 end loop;

 -- cashback gagne : plafonne au pourcentage des ventes acceptees dans cet envoi
 pct:=coalesce(pq_num(d->'set'->>'loyaltyPct'),0);
 for x in select * from jsonb_array_elements(coalesce(p->'cbl','[]')) loop
  c:=coalesce(x->>'cid','');i:=coalesce(x->>'id','');q:=pq_num(x->>'amount');
  continue when q is null or q<=0 or exists(select 1 from jsonb_array_elements(d->'cbl') e where e->>'id'=i);
  if i='' or length(i)>40 or c='' or pct<=0 or q>coalesce((sales->>c)::numeric,0)*pct/100+0.01 then refused:=refused+1;continue;end if;
  d:=jsonb_set(d,'{cbl}',d->'cbl'||jsonb_build_object('id',i,'cid',c,'amount',q,'date',pq_date(x->>'date')));
  sales:=jsonb_set(sales,array[c],to_jsonb((sales->>c)::numeric-q*100/pct));changed:=true;
 end loop;

 for x in select * from jsonb_array_elements(coalesce(p->'closures','[]')) loop
  i:=coalesce(x->>'id','');dt:=pq_date(x->>'date');
  continue when exists(select 1 from jsonb_array_elements(d->'closures') e where e->>'id'=i or (e->>'date'=dt and lower(e->>'scope')=lower(me.email)));
  if i='' or length(i)>40 or pq_num(x->>'counted') is null then refused:=refused+1;continue;end if;
  m:=jsonb_build_object('id',i,'date',dt,'scope',me.email,'by',me.email);
  foreach a in array array['cash','momo','credit','debt','exp','counted','gap','at'] loop
   m:=m||jsonb_build_object(a,coalesce(pq_num(x->>a),0));
  end loop;
  d:=jsonb_set(d,'{closures}',d->'closures'||m);changed:=true;
 end loop;

 if changed then update shops set data=d,rev=rev+1,updated_at=now() where id=s;end if;
 if refused>0 then insert into journal(shop_id,action,detail) values(s,'refus',refused||' opération(s) vendeur refusée(s)');end if;
 return jsonb_build_object('refused',refused);
end$$;
revoke all on function seller_push(uuid,jsonb) from public,anon;
grant execute on function seller_push(uuid,jsonb) to authenticated;
commit;
select 'ventes securisees' as etat;

-- Chat, lot 2 : vocaux, reponses, reactions, suppression, message epingle.
-- Ajoute seulement : aucune table ni donnee n'est supprimee. Peut etre relance.
alter table messages add column if not exists audio text;
alter table messages add column if not exists reply_to bigint references messages(id) on delete set null;
alter table messages add column if not exists deleted boolean not null default false;
alter table messages drop constraint if exists msg_audio;
alter table messages add constraint msg_audio check(audio is null or (split_part(audio,'/',1)=shop_id::text and audio ~ '^[0-9a-f-]+/[0-9a-f-]+\.(webm|m4a|ogg)$'));

-- on ne repond qu'a un message de la meme boutique
create or replace function check_reply() returns trigger language plpgsql security definer set search_path=public as $$begin
 new.deleted:=false;
 if new.reply_to is not null and not exists(select 1 from messages where id=new.reply_to and shop_id=new.shop_id) then new.reply_to:=null;end if;
 return new;end$$;
drop trigger if exists chk_reply on messages;
create trigger chk_reply before insert on messages for each row execute function check_reply();

create table if not exists chat_reactions(message_id bigint not null references messages(id) on delete cascade,shop_id uuid not null references shops on delete cascade,user_id uuid not null default auth.uid(),emoji text not null check(emoji in ('','👍','✅','❤️','😂')),primary key(message_id,user_id));
alter table chat_reactions enable row level security;
drop policy if exists rx_sel on chat_reactions;
create policy rx_sel on chat_reactions for select using(is_member(shop_id));
drop policy if exists rx_ins on chat_reactions;
create policy rx_ins on chat_reactions for insert with check(user_id=auth.uid() and is_member(shop_id) and exists(select 1 from messages m where m.id=message_id and m.shop_id=chat_reactions.shop_id));
drop policy if exists rx_upd on chat_reactions;
create policy rx_upd on chat_reactions for update using(user_id=auth.uid() and is_member(shop_id)) with check(user_id=auth.uid() and is_member(shop_id) and exists(select 1 from messages m where m.id=message_id and m.shop_id=chat_reactions.shop_id));

create table if not exists chat_pins(shop_id uuid primary key references shops on delete cascade,message_id bigint references messages(id) on delete set null,at timestamptz not null default now());
alter table chat_pins enable row level security;
drop policy if exists pin_sel on chat_pins;
create policy pin_sel on chat_pins for select using(is_member(shop_id));

-- epingler : proprietaire ou gerant
create or replace function chat_pin(s uuid,m bigint) returns text language plpgsql security definer set search_path=public as $$begin
 if not coalesce(can_manage(s),false) then return 'interdit';end if;
 if m is not null and not exists(select 1 from messages where id=m and shop_id=s and not deleted) then return 'introuvable';end if;
 insert into chat_pins(shop_id,message_id,at) values(s,m,now()) on conflict(shop_id) do update set message_id=excluded.message_id,at=excluded.at;
 return 'ok';end$$;
revoke all on function chat_pin(uuid,bigint) from public,anon;
grant execute on function chat_pin(uuid,bigint) to authenticated;

-- supprimer : seulement son propre message
create or replace function chat_delete(m bigint) returns text language plpgsql security definer set search_path=public as $$declare s uuid;begin
 update messages set body='Message supprimé',image=null,audio=null,deleted=true
  where id=m and user_id=auth.uid() and is_member(shop_id) returning shop_id into s;
 if s is null then return 'interdit';end if;
 update chat_pins set message_id=null where shop_id=s and message_id=m;
 update chat_reactions set emoji='' where message_id=m;
 return 'ok';end$$;
revoke all on function chat_delete(bigint) from public,anon;
grant execute on function chat_delete(bigint) to authenticated;

do $$begin alter publication supabase_realtime add table chat_reactions;exception when others then null;end$$;
do $$begin alter publication supabase_realtime add table chat_pins;exception when others then null;end$$;

-- messages vocaux : espace prive, 1 Mo maximum
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('voice','voice',false,1048576,array['audio/webm','audio/mp4','audio/ogg']) on conflict(id) do nothing;
drop policy if exists voice_sel on storage.objects;
create policy voice_sel on storage.objects for select to authenticated using(bucket_id='voice' and exists(select 1 from public.members m where m.user_id=auth.uid() and m.shop_id::text=split_part(objects.name,'/',1)));
drop policy if exists voice_ins on storage.objects;
create policy voice_ins on storage.objects for insert to authenticated with check(bucket_id='voice' and exists(select 1 from public.members m where m.user_id=auth.uid() and m.shop_id::text=split_part(objects.name,'/',1) and public.is_premium(m.shop_id)));
-- effacer le fichier d'un message que l'on supprime
drop policy if exists chat_file_del on storage.objects;
create policy chat_file_del on storage.objects for delete to authenticated using(bucket_id in ('chat','voice') and owner_id=auth.uid()::text);


-- Annonce plein ecran + suppression d'un code promo.
create table if not exists popups(id bigserial primary key,
 title text not null check(length(title) between 2 and 40),
 big text not null default '' check(length(big)<=14),
 detail text not null default '' check(length(detail)<=90),
 code text, starts date not null, until date not null,
 active boolean not null default true, created_at timestamptz not null default now());
alter table popups enable row level security;
revoke all on popups from anon,authenticated;
grant select(id,title,big,detail,code,starts,until,active) on popups to authenticated;

-- une annonce liee a un code disparait si le code n'est plus utilisable
create or replace function popup_code_ok(c text) returns boolean language sql security definer stable set search_path=public as $$
 select c is null or exists(select 1 from promo_codes p where p.code=c and p.active
  and (p.expires is null or p.expires>=(now() at time zone 'Africa/Kinshasa')::date)
  and (select count(*) from promo_uses u where u.code=p.code)<p.max_uses)$$;
revoke all on function popup_code_ok(text) from public,anon;
grant execute on function popup_code_ok(text) to authenticated;
drop policy if exists popups_sel on popups;
create policy popups_sel on popups for select to authenticated using(active
 and (now() at time zone 'Africa/Kinshasa')::date between starts and until and popup_code_ok(code));

create or replace function admin_popups() returns jsonb language plpgsql security definer stable set search_path=public as $$begin
 if not is_admin() then raise exception 'interdit';end if;
 return (select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select id,title,big,detail,code,starts,until,active from popups order by created_at desc limit 30) q);end$$;
create or replace function admin_popup_add(t text,b text,d text,c text,st date,u date) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 c:=nullif(upper(trim(coalesce(c,''))),'');
 if st is null or u is null or u<st or u<(now() at time zone 'Africa/Kinshasa')::date then return 'date';end if;
 if length(trim(coalesce(t,''))) not between 2 and 40 or length(coalesce(b,''))>14 or length(coalesce(d,''))>90 then return 'invalide';end if;
 if c is not null and not popup_code_ok(c) then return 'code';end if;
 insert into popups(title,big,detail,code,starts,until) values(trim(t),trim(coalesce(b,'')),trim(coalesce(d,'')),c,st,u);return 'ok';end$$;
create or replace function admin_popup_toggle(a bigint) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 update popups set active=not active where id=a;return 'ok';end$$;
create or replace function admin_popup_delete(a bigint) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 delete from popups where id=a;return 'ok';end$$;

-- on ne supprime qu'un code jamais utilise : sinon l'historique serait perdu
create or replace function admin_promo_delete(c text) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 perform pg_advisory_xact_lock(hashtext('promo:'||coalesce(c,'')));
 if exists(select 1 from promo_uses where code=c) then return 'utilise';end if;
 delete from promo_codes where code=c;
 return case when found then 'ok' else 'introuvable' end;end$$;

revoke all on function admin_popups(),admin_popup_add(text,text,text,text,date,date),admin_popup_toggle(bigint),admin_popup_delete(bigint),admin_promo_delete(text) from public,anon;
grant execute on function admin_popups(),admin_popup_add(text,text,text,text,date,date),admin_popup_toggle(bigint),admin_popup_delete(bigint),admin_promo_delete(text) to authenticated;
select 'chat et annonce prets' as resultat;

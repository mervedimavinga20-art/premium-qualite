-- Chat : photos et « vu ». Ajoute seulement, ne supprime aucune donnée.
alter table messages add column if not exists image text;
alter table messages drop constraint if exists msg_image;
alter table messages add constraint msg_image check(image is null or (split_part(image,'/',1)=shop_id::text and image ~ '^[0-9a-f-]+/[0-9a-f-]+\.jpg$'));

create table if not exists chat_reads(shop_id uuid not null references shops on delete cascade,user_id uuid not null default auth.uid(),email text,last_id bigint not null default 0,at timestamptz not null default now(),primary key(shop_id,user_id));
alter table chat_reads enable row level security;
drop policy if exists cr_sel on chat_reads;
create policy cr_sel on chat_reads for select using(is_member(shop_id));
drop policy if exists cr_ins on chat_reads;
create policy cr_ins on chat_reads for insert with check(is_member(shop_id) and user_id=auth.uid());
drop policy if exists cr_upd on chat_reads;
create policy cr_upd on chat_reads for update using(user_id=auth.uid() and is_member(shop_id)) with check(user_id=auth.uid() and is_member(shop_id));
create or replace function stamp_read() returns trigger language plpgsql security definer set search_path=public as $$begin
 select email into new.email from members where shop_id=new.shop_id and user_id=auth.uid();
 new.at:=now();return new;end$$;
drop trigger if exists stamp_cr on chat_reads;
create trigger stamp_cr before insert or update on chat_reads for each row execute function stamp_read();
do $$begin alter publication supabase_realtime add table chat_reads;exception when others then null;end$$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('chat','chat',false,1048576,array['image/jpeg'])
 on conflict(id) do update set public=false,file_size_limit=1048576,allowed_mime_types=array['image/jpeg'];
drop policy if exists chat_img_sel on storage.objects;
create policy chat_img_sel on storage.objects for select to authenticated using(bucket_id='chat' and exists(select 1 from public.members m where m.user_id=auth.uid() and m.shop_id::text=split_part(objects.name,'/',1)));
drop policy if exists chat_img_ins on storage.objects;
create policy chat_img_ins on storage.objects for insert to authenticated with check(bucket_id='chat' and exists(select 1 from public.members m where m.user_id=auth.uid() and m.shop_id::text=split_part(objects.name,'/',1) and public.is_premium(m.shop_id)));

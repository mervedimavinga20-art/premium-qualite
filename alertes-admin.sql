-- KIN BRUTE : alerte sur le telephone de l'administrateur a chaque inscription
-- A lancer une fois apres notif.sql. Aucune donnee supprimee.
begin;
create table if not exists admin_subs(endpoint text primary key,user_id uuid not null references auth.users on delete cascade,p256dh text not null,auth text not null);
alter table admin_subs enable row level security;

create or replace function admin_save_push(e text,k text,a text) returns text language plpgsql security definer set search_path=public as $$begin
 if not is_admin() then return 'interdit';end if;
 if e is null or e !~ '^https://' or length(e)>1000 or length(coalesce(k,''))>200 or length(coalesce(a,''))>100 then return 'invalide';end if;
 insert into admin_subs values(e,auth.uid(),k,a) on conflict(endpoint) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth;
 return 'ok';end$$;
revoke all on function admin_save_push(text,text,text) from public,anon;
grant execute on function admin_save_push(text,text,text) to authenticated;

create or replace function notify_signup() returns trigger language plpgsql security definer set search_path=public as $$
declare secret text;begin
 begin
  if exists(select 1 from admin_subs) then
   select hook_secret into secret from notif_conf where id=1;
   perform net.http_post(url:='https://cjrgqnbqeslrcdluasll.supabase.co/functions/v1/notify-sale',
    headers:=jsonb_build_object('Content-Type','application/json','x-hook-secret',secret),
    body:=jsonb_build_object('action','signup','email',new.email));
  end if;
 exception when others then raise warning 'notify_signup: %',sqlerrm; -- ne bloque jamais une inscription
 end;
 return new;end$$;
revoke all on function notify_signup() from public,anon,authenticated;
drop trigger if exists notify_signup_t on auth.users;
create trigger notify_signup_t after insert on auth.users for each row execute function notify_signup();
commit;
select 'alertes admin pretes' as etat;

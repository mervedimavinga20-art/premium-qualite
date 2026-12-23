-- Retirer un membre de l'équipe (propriétaire uniquement, jamais le propriétaire lui-même)
create or replace function remove_member(s uuid,mail text) returns text language plpgsql security definer set search_path=public as $$
declare n int;begin
 if not exists(select 1 from members where shop_id=s and user_id=auth.uid() and role='owner') then raise exception 'interdit';end if;
 delete from members where shop_id=s and lower(email)=lower(mail) and role<>'owner';
 get diagnostics n=row_count;
 if n=0 then return 'inconnu';end if;
 insert into journal(shop_id,action,detail) values(s,'retrait',mail);
 return 'ok';
end$$;
revoke all on function remove_member(uuid,text) from public,anon;
grant execute on function remove_member(uuid,text) to authenticated;

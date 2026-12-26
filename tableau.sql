-- Tableau de bord admin : inscriptions et revenus par jour (14 derniers jours). Lecture seule.
begin;
create or replace function admin_series() returns jsonb language plpgsql security definer stable set search_path=public,auth as $$declare depuis timestamptz;
begin
 if not is_admin() then raise exception 'interdit';end if;
 select value::timestamptz into depuis from app_config where key='stats_depuis';
 depuis:=coalesce(depuis,'-infinity');
 return (select jsonb_agg(jsonb_build_object('d',j,
   'users',(select count(*) from auth.users where created_at>=depuis and (created_at at time zone 'Africa/Kinshasa')::date=j),
   'rev',(select coalesce(sum(amount),0) from payment_requests where status='approved' and cur='FC' and created_at>=depuis and (decided_at at time zone 'Africa/Kinshasa')::date=j)) order by j)
  from (select (now() at time zone 'Africa/Kinshasa')::date-n as j from generate_series(0,13) n) jours);
end$$;
revoke all on function admin_series() from public,anon;
grant execute on function admin_series() to authenticated;
commit;
select 'tableau pret' as etat;

-- Ne pas journaliser un enregistrement qui ne change rien
create or replace function public.journaliser()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(old) = to_jsonb(new) then
    return new;
  end if;
  insert into public.journal (table_nom, action, ligne_id, avant, apres)
  values (
    tg_table_name, tg_op,
    coalesce((to_jsonb(new) ->> 'id')::uuid, (to_jsonb(old) ->> 'id')::uuid),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

revoke execute on function public.journaliser() from public, anon, authenticated;
delete from public.journal where action = 'UPDATE' and avant = apres;

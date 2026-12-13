-- 0063: seletor de loja do administrador master.
-- minha_organizacao() passa a respeitar o cabeçalho x-loja-id SOMENTE para perfis admin_master,
-- e somente quando o id informado é uma organização existente. Os demais perfis não mudam.
create or replace function public.minha_organizacao()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare
  base uuid;
  pap text;
  h text;
begin
  select organizacao_id, papel into base, pap from public.perfis where id = auth.uid() and ativo;
  if pap = 'admin_master' then
    begin
      h := (current_setting('request.headers', true)::json) ->> 'x-loja-id';
    exception when others then
      h := null;
    end;
    if h is not null and h ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      if exists (select 1 from public.organizacoes o where o.id = h::uuid) then
        return h::uuid;
      end if;
    end if;
  end if;
  return base;
end $$;

-- Lista de lojas para o seletor (somente administrador master).
create or replace function public.listar_lojas()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if (select papel from public.perfis where id = auth.uid() and ativo) is distinct from 'admin_master' then
    raise exception 'Somente o administrador master pode listar as lojas';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'ativa', o.ativa) order by o.nome), '[]'::jsonb)
          from public.organizacoes o);
end $$;

grant execute on function public.listar_lojas() to authenticated;
notify pgrst, 'reload schema';

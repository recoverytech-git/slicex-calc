-- 0041: simulações de veículos que nunca entraram no estoque (sem dados do cliente).
-- Todos salvam; consulta e exclusão só para administrador, proprietário e gerente.
create table if not exists public.simulacoes_veiculo (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  placa text not null,
  km integer,
  observacoes text,
  dados jsonb not null default '{}'::jsonb,
  fotos text[] not null default '{}',
  criado_por uuid,
  criado_por_nome text,
  criado_em timestamptz not null default now()
);
create index if not exists simulacoes_veiculo_placa_idx on public.simulacoes_veiculo (organizacao_id, placa, criado_em desc);

alter table public.simulacoes_veiculo enable row level security;

drop policy if exists sim_insert on public.simulacoes_veiculo;
create policy sim_insert on public.simulacoes_veiculo for insert to authenticated
  with check (organizacao_id = (select organizacao_id from public.perfis where id = auth.uid()));

drop policy if exists sim_select on public.simulacoes_veiculo;
create policy sim_select on public.simulacoes_veiculo for select to authenticated
  using (
    organizacao_id = (select organizacao_id from public.perfis where id = auth.uid())
    and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario', 'gerente')
  );

drop policy if exists sim_delete on public.simulacoes_veiculo;
create policy sim_delete on public.simulacoes_veiculo for delete to authenticated
  using (
    organizacao_id = (select organizacao_id from public.perfis where id = auth.uid())
    and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario', 'gerente')
  );

grant insert, select, delete on public.simulacoes_veiculo to authenticated;

-- Consulta de placa para QUALQUER perfil: devolve só se existe no estoque e quantas simulações há (sem dados do cliente).
create or replace function public.verificar_placa_simulacao(p_placa text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  org uuid;
  pl text := upper(regexp_replace(coalesce(p_placa, ''), '[^A-Za-z0-9]', '', 'g'));
  no_estoque boolean;
  n int;
  ultima timestamptz;
begin
  select organizacao_id into org from public.perfis where id = auth.uid();
  if org is null then raise exception 'Conta sem organização'; end if;
  select exists (
    select 1 from public.veiculos
    where organizacao_id = org and upper(regexp_replace(coalesce(placa, ''), '[^A-Za-z0-9]', '', 'g')) = pl
  ) into no_estoque;
  select count(*), max(criado_em) into n, ultima
  from public.simulacoes_veiculo
  where organizacao_id = org and upper(regexp_replace(placa, '[^A-Za-z0-9]', '', 'g')) = pl;
  return jsonb_build_object('placa', pl, 'no_estoque', no_estoque, 'simulacoes', n, 'ultima', ultima);
end $$;

revoke all on function public.verificar_placa_simulacao(text) from public;
grant execute on function public.verificar_placa_simulacao(text) to authenticated;

notify pgrst, 'reload schema';

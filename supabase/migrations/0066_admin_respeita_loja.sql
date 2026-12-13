-- 0066: o administrador master passa a respeitar a loja escolhida no seletor.
-- Antes, as exceções "or meu_papel() = 'admin_master'" liberavam os veículos e as vendas de TODAS as lojas.
-- Agora a regra é: o veículo precisa pertencer à loja escolhida (minha_organizacao()), e o papel precisa permitir a ação.
-- Para os demais perfis, minha_organizacao() é a própria loja, então nada muda para eles.

create or replace function public.pode_ver_veiculo(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.veiculos v
    where v.id = p_veiculo and v.organizacao_id = public.minha_organizacao())
$$;

create or replace function public.pode_ler_gestao(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.veiculos v
    where v.id = p_veiculo and v.organizacao_id = public.minha_organizacao()
      and public.meu_papel() in ('proprietario', 'gerente', 'admin_master'))
$$;

create or replace function public.pode_gerir_veiculo(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.veiculos v
    where v.id = p_veiculo and v.organizacao_id = public.minha_organizacao()
      and public.meu_papel() in ('proprietario', 'admin_master'))
$$;

create or replace function public.pode_editar_veiculo(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.veiculos v
    where v.id = p_veiculo and v.organizacao_id = public.minha_organizacao()
      and public.meu_papel() in ('proprietario', 'gerente', 'admin_master'))
$$;

create or replace function public.pode_cadastrar_fotos(p_veiculo uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.veiculos v
    where v.id = p_veiculo and v.organizacao_id = public.minha_organizacao()
      and public.meu_papel() in ('proprietario', 'gerente', 'vendedor', 'admin_master'))
$$;

-- Regras diretas da tabela de veículos com exceção de administrador
drop policy if exists veiculos_delete_admin on public.veiculos;
create policy veiculos_delete_admin on public.veiculos for delete to authenticated
  using (public.meu_papel() = 'admin_master' and organizacao_id = public.minha_organizacao());

drop policy if exists veiculos_insert_proprietario on public.veiculos;
create policy veiculos_insert_proprietario on public.veiculos for insert to authenticated
  with check (public.meu_papel() in ('proprietario', 'admin_master') and organizacao_id = public.minha_organizacao());

drop policy if exists veiculos_update_proprietario on public.veiculos;
create policy veiculos_update_proprietario on public.veiculos for update to authenticated
  using (public.meu_papel() in ('proprietario', 'admin_master') and organizacao_id = public.minha_organizacao())
  with check (public.meu_papel() in ('proprietario', 'admin_master') and organizacao_id = public.minha_organizacao());

notify pgrst, 'reload schema';

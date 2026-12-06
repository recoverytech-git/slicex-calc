-- 0050: permissões por usuário (o que o gerente e o vendedor podem ver).
-- Administrador e lojista veem tudo sempre. Demais perfis seguem a caixa marcada; sem registro vale o padrão.
create table if not exists public.permissoes_usuario (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  chave text not null,
  ativo boolean not null default false,
  primary key (usuario_id, chave)
);
alter table public.permissoes_usuario enable row level security;

drop policy if exists perm_select on public.permissoes_usuario;
create policy perm_select on public.permissoes_usuario for select to authenticated
  using (usuario_id = auth.uid() or exists (
    select 1 from public.perfis alvo
    where alvo.id = permissoes_usuario.usuario_id
      and alvo.organizacao_id = public.minha_organizacao()
      and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario')));

drop policy if exists perm_write on public.permissoes_usuario;
create policy perm_write on public.permissoes_usuario for all to authenticated
  using (exists (
    select 1 from public.perfis alvo
    where alvo.id = permissoes_usuario.usuario_id
      and alvo.organizacao_id = public.minha_organizacao()
      and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario')))
  with check (exists (
    select 1 from public.perfis alvo
    where alvo.id = permissoes_usuario.usuario_id
      and alvo.organizacao_id = public.minha_organizacao()
      and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario')));

grant select, insert, update, delete on public.permissoes_usuario to authenticated;

-- Verifica a permissão do usuário logado
create or replace function public.tem_permissao(p_chave text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario') then true
    else coalesce(
      (select ativo from public.permissoes_usuario where usuario_id = auth.uid() and chave = p_chave),
      p_chave = 'ver_veiculo_parado')
  end
$$;
grant execute on function public.tem_permissao(text) to authenticated;

notify pgrst, 'reload schema';

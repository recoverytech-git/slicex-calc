-- 0049: alertas no sino de notificações.
-- 1) veículo parado: para todos os perfis da organização
-- 2) J.E.T diário em alta: somente administrador e lojista (valor financeiro)
-- Limites por organização (padrão: 60 dias e R$ 100,00 por dia). Cada alerta é criado uma vez por veículo e por dia.
create table if not exists public.configuracoes_alertas (
  organizacao_id uuid primary key references public.organizacoes(id) on delete cascade,
  dias_parado integer not null default 60,
  jet_diario_limite numeric(12,2) not null default 100,
  atualizado_em timestamptz not null default now()
);
alter table public.configuracoes_alertas enable row level security;
drop policy if exists cfg_alertas_select on public.configuracoes_alertas;
create policy cfg_alertas_select on public.configuracoes_alertas for select to authenticated
  using (organizacao_id = public.minha_organizacao());
drop policy if exists cfg_alertas_write on public.configuracoes_alertas;
create policy cfg_alertas_write on public.configuracoes_alertas for all to authenticated
  using (organizacao_id = public.minha_organizacao() and (select papel from public.perfis where id = auth.uid()) in ('admin_master','proprietario'))
  with check (organizacao_id = public.minha_organizacao() and (select papel from public.perfis where id = auth.uid()) in ('admin_master','proprietario'));
grant select, insert, update on public.configuracoes_alertas to authenticated;

alter table public.notificacoes add column if not exists vista boolean not null default false;
alter table public.notificacoes add column if not exists vista_em timestamptz;
alter table public.notificacoes add column if not exists chave text;
create unique index if not exists notificacoes_chave_uq on public.notificacoes (usuario_id, chave) where chave is not null;

create or replace function public.gerar_alertas_org()
returns void language plpgsql security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  dias_lim integer := 60;
  jet_lim numeric := 100;
  hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD');
begin
  if org is null then return; end if;
  select c.dias_parado, c.jet_diario_limite into dias_lim, jet_lim
  from public.configuracoes_alertas c where c.organizacao_id = org;

  insert into public.notificacoes (usuario_id, titulo, mensagem, link_ref, chave)
  select p.id,
         'Veículo parado há ' || d.dias || ' dias',
         coalesce(d.modelo, 'Veículo') || ' · ' || coalesce(d.placa, '—') || ' · revise preço ou giro',
         d.id,
         'parado:' || d.id || ':' || hoje
  from public.perfis p
  join lateral (
    select v.id, v.modelo, v.placa,
           greatest(now()::date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0) as dias
    from public.veiculos v
    where v.organizacao_id = org and v.status not in ('vendido', 'retirado')
  ) d on true
  where p.organizacao_id = org and d.dias >= dias_lim
  on conflict do nothing;

  insert into public.notificacoes (usuario_id, titulo, mensagem, link_ref, chave)
  select p.id,
         'J.E.T diário em alta',
         coalesce(d.modelo, 'Veículo') || ' · ' || coalesce(d.placa, '—') || ' · juros do dia acima do limite',
         d.id,
         'jet:' || d.id || ':' || hoje
  from public.perfis p
  join lateral (
    select v.id, v.modelo, v.placa, (f.total_juros / 30.0) as diario
    from public.veiculos v
    join public.veiculo_financiamentos f on f.veiculo_id = v.id
    where v.organizacao_id = org and f.quantidade_parcelas = 1 and v.status not in ('vendido', 'retirado')
  ) d on true
  where p.organizacao_id = org and p.papel in ('admin_master', 'proprietario') and d.diario >= jet_lim
  on conflict do nothing;
end $$;

grant execute on function public.gerar_alertas_org() to authenticated;
notify pgrst, 'reload schema';

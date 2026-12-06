-- 0051: alertas do sino seguem as permissões por usuário (página de permissões).
-- Administrador e lojista recebem sempre. Demais perfis seguem a caixa marcada; sem registro vale o padrão.
create or replace function public.usuario_tem_permissao(p_usuario uuid, p_chave text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when (select papel from public.perfis where id = p_usuario) in ('admin_master', 'proprietario') then true
    else coalesce(
      (select ativo from public.permissoes_usuario where usuario_id = p_usuario and chave = p_chave),
      p_chave = 'ver_veiculo_parado')
  end
$$;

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
    and public.usuario_tem_permissao(p.id, 'ver_veiculo_parado')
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
  where p.organizacao_id = org and d.diario >= jet_lim
    and public.usuario_tem_permissao(p.id, 'ver_juros_jet')
  on conflict do nothing;
end $$;

notify pgrst, 'reload schema';

-- 0068: "Todas as lojas" também no comparativo entre meses e nos alertas do sino.

-- Comparativo entre meses: soma todas as lojas no modo "Todas as lojas"; senão, só a loja escolhida.
create or replace function public.comparativo_mensal()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  atual_ini date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  ant_ini date := (date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '1 month')::date;
  res jsonb;
begin
  if org is null then return null; end if;
  if not public.usuario_tem_permissao(auth.uid(), 'ver_comparativo_meses') then
    raise exception 'Sem permissão para o comparativo entre meses';
  end if;
  with base as (
    select (data_venda at time zone 'America/Sao_Paulo')::date as d, valor_venda, investimento_total, juros_total, resultado_final
    from public.v_vendas_resultado
    where (organizacao_id = org or (public.meu_papel() = 'admin_master' and public.loja_todas()))
  ), agg as (
    select case when d >= atual_ini then 'atual' else 'anterior' end as periodo,
           count(*) as vendas,
           coalesce(sum(valor_venda), 0) as receita,
           coalesce(sum(investimento_total), 0) as investimento,
           coalesce(sum(juros_total), 0) as juros,
           coalesce(sum(resultado_final), 0) as resultado
    from base
    where d >= ant_ini
    group by 1
  )
  select jsonb_object_agg(periodo, to_jsonb(agg) - 'periodo') into res from agg;
  return coalesce(res, '{}'::jsonb);
end $$;

-- Alertas do sino: cada veículo é comparado com as configurações e os usuários da própria loja.
create or replace function public.gerar_alertas_org()
returns void language plpgsql security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD');
begin
  if org is null then return; end if;

  insert into public.notificacoes (usuario_id, titulo, mensagem, link_ref, chave)
  select p.id,
         'Veículo parado há ' || d.dias || ' dias',
         coalesce(d.modelo, 'Veículo') || ' · ' || coalesce(d.placa, '—') || ' · revise preço ou giro',
         d.id,
         'parado:' || d.id || ':' || hoje
  from public.perfis p
  join lateral (
    select v.id, v.modelo, v.placa, v.organizacao_id,
           greatest(now()::date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0) as dias,
           coalesce(c.dias_parado, 60) as dias_lim
    from public.veiculos v
    left join public.configuracoes_alertas c on c.organizacao_id = v.organizacao_id
    where v.status not in ('vendido', 'retirado')
      and (v.organizacao_id = org or (public.meu_papel() = 'admin_master' and public.loja_todas()))
  ) d on true
  where p.organizacao_id = d.organizacao_id
    and d.dias >= d.dias_lim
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
    select v.id, v.modelo, v.placa, v.organizacao_id,
           (f.total_juros / 30.0) as diario,
           coalesce(c.jet_diario_limite, 100) as jet_lim
    from public.veiculos v
    join public.veiculo_financiamentos f on f.veiculo_id = v.id
    left join public.configuracoes_alertas c on c.organizacao_id = v.organizacao_id
    where f.quantidade_parcelas = 1
      and v.status not in ('vendido', 'retirado')
      and (v.organizacao_id = org or (public.meu_papel() = 'admin_master' and public.loja_todas()))
  ) d on true
  where p.organizacao_id = d.organizacao_id
    and d.diario >= d.jet_lim
    and public.usuario_tem_permissao(p.id, 'ver_juros_jet')
  on conflict do nothing;
end $$;

notify pgrst, 'reload schema';

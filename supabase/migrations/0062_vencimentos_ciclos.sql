-- 0062: vencimentos de 1 parcela a cada 30 dias desde a aquisição, até a venda (ou ~13 meses para o estoque).
create or replace function public.vencimentos_estoque()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  res jsonb;
begin
  if org is null then return null; end if;
  if (select papel from public.perfis where id = auth.uid()) not in ('admin_master', 'proprietario')
     and not public.usuario_tem_permissao(auth.uid(), 'ver_valores_financeiros') then
    raise exception 'Sem permissão para os vencimentos do estoque';
  end if;

  with b0 as (
    select v.id, v.placa, v.modelo, v.status,
           coalesce(v.data_aquisicao::date, v.criado_em::date) as aquis,
           coalesce(v.preco_compra, 0) as compra,
           coalesce(v.valor_fipe, 0) as fipe,
           coalesce(v.preco_venda_pretendido, 0) as pretendido,
           vd.data_venda::date as venda,
           f.id as fid,
           coalesce(f.quantidade_parcelas, 0) as parcelas,
           coalesce(pg.total, 0) as juros_pago,
           case when f.quantidade_parcelas = 1
                then (coalesce(f.total_juros, 0) / 30.0) * greatest(current_date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0)
                else coalesce(f.total_juros, 0) end as juros_hoje,
           case when f.quantidade_parcelas = 1
                then (coalesce(f.total_juros, 0) / 30.0) * greatest(coalesce(vd.data_venda::date, current_date) - coalesce(v.data_aquisicao::date, v.criado_em::date), 0)
                else coalesce(f.total_juros, 0) end as jet_ate,
           case when f.quantidade_parcelas = 1 then coalesce(f.total_juros, 0) else 0 end as juros_30
    from public.veiculos v
    left join public.veiculo_vendas vd on vd.veiculo_id = v.id
    left join public.veiculo_financiamentos f on f.veiculo_id = v.id
    left join (select veiculo_id, sum(valor) as total from public.pagamentos_juros_veiculo group by veiculo_id) pg on pg.veiculo_id = v.id
    where v.organizacao_id = org
      and v.status in ('em_preparacao', 'disponivel', 'reservado', 'vendido')
  ), base as (
    select b0.*, (b0.jet_ate - b0.juros_pago) as saldo_juros from b0
  ), venc as (
    -- 1 parcela: um vencimento a cada 30 dias. Venda: até o primeiro vencimento depois da venda (que vira abatido).
    select b.id, b.placa, b.modelo, b.status, b.venda,
           (b.aquis + 30 * k) as vencimento, b.juros_30 as juros, k as parcela
    from base b
    cross join lateral generate_series(1, greatest(1,
      case when b.venda is not null
           then ceil((b.venda - b.aquis)::numeric / 30)::int + 1
           else ceil(((current_date + 400) - b.aquis)::numeric / 30)::int end)) as k
    where b.parcelas = 1
    union all
    select b.id, b.placa, b.modelo, b.status, b.venda,
           (b.aquis + 30 * p.parcela_numero) as vencimento, p.juros, p.parcela_numero
    from base b
    join public.veiculo_financiamento_parcelas p on p.financiamento_id = b.fid
    where b.parcelas > 1
  )
  select jsonb_build_object(
    'hoje', current_date,
    'veiculos', (select coalesce(jsonb_agg(to_jsonb(base) order by base.placa), '[]'::jsonb) from base),
    'vencimentos', (select coalesce(jsonb_agg(to_jsonb(venc) order by venc.vencimento), '[]'::jsonb) from venc)
  ) into res;
  return res;
end $$;

grant execute on function public.vencimentos_estoque() to authenticated;
notify pgrst, 'reload schema';

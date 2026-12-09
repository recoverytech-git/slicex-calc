-- 0059: vencimentos do estoque. Cada veículo vence 30 dias após a aquisição (1 parcela).
-- Financiamentos com mais de 1 parcela: cada parcela vence 30 × n dias após a aquisição, com o juros da própria parcela.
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

  with base as (
    select v.id, v.placa, v.modelo, v.status,
           coalesce(v.data_aquisicao::date, v.criado_em::date) as aquis,
           coalesce(v.preco_compra, 0) as compra,
           coalesce(v.valor_fipe, 0) as fipe,
           coalesce(v.preco_venda_pretendido, 0) as pretendido,
           f.id as fid,
           coalesce(f.quantidade_parcelas, 0) as parcelas,
           case when f.quantidade_parcelas = 1
                then (coalesce(f.total_juros, 0) / 30.0) * greatest(current_date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0)
                else coalesce(f.total_juros, 0) end as juros_hoje
    from public.veiculos v
    left join public.veiculo_financiamentos f on f.veiculo_id = v.id
    where v.organizacao_id = org
      and v.status in ('em_preparacao', 'disponivel', 'reservado')
  ), venc as (
    select b.id, b.placa, b.modelo, (b.aquis + 30) as vencimento, coalesce(f2.total_juros, 0) as juros, 1 as parcela
    from base b
    left join public.veiculo_financiamentos f2 on f2.id = b.fid
    where b.parcelas = 1
    union all
    select b.id, b.placa, b.modelo, (b.aquis + 30 * p.parcela_numero) as vencimento, p.juros, p.parcela_numero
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

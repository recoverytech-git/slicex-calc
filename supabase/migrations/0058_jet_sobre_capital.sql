-- 0058: J.E.T sobre o capital e carteira (veículos em preparação, disponíveis e reservados).
-- Regra: juros de 1 parcela = juros do mês ÷ 30 × dias desde a aquisição (igual ao estoque e às vendas).
-- Acesso: administrador, lojista e quem tiver a permissão "valores financeiros".
create or replace function public.jet_sobre_capital()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  res jsonb;
begin
  if org is null then return null; end if;
  if (select papel from public.perfis where id = auth.uid()) not in ('admin_master', 'proprietario')
     and not public.usuario_tem_permissao(auth.uid(), 'ver_valores_financeiros') then
    raise exception 'Sem permissão para a tabela de J.E.T sobre o capital';
  end if;

  select jsonb_build_object('hoje', current_date, 'veiculos', coalesce(jsonb_agg(to_jsonb(x) order by x.placa), '[]'::jsonb))
  into res
  from (
    select v.id, v.placa, v.modelo, v.status,
           coalesce(v.preco_compra, 0) as compra,
           coalesce(c.total, 0) as custos,
           coalesce(f.quantidade_parcelas, 0) as parcelas,
           case when f.quantidade_parcelas = 1 then coalesce(f.total_juros, 0) / 30.0 else 0 end as diario,
           case when f.quantidade_parcelas = 1
                then greatest(current_date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0)
                else 0 end as dias,
           case when f.quantidade_parcelas = 1
                then (coalesce(f.total_juros, 0) / 30.0) * greatest(current_date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0)
                else coalesce(f.total_juros, 0) end as juros_hoje,
           coalesce(v.valor_fipe, 0) as fipe,
           coalesce(v.preco_venda_pretendido, 0) as pretendido
    from public.veiculos v
    left join (select veiculo_id, sum(valor) as total from public.veiculo_custos group by veiculo_id) c on c.veiculo_id = v.id
    left join public.veiculo_financiamentos f on f.veiculo_id = v.id
    where v.organizacao_id = org
      and v.status in ('em_preparacao', 'disponivel', 'reservado')
  ) x;

  return res;
end $$;

grant execute on function public.jet_sobre_capital() to authenticated;
notify pgrst, 'reload schema';

-- 0048: juros diário do estoque desde o 1º dia (juros do mês ÷ 30 × dias), a mesma regra do juros_efetivo_venda.
-- Financiamento de 1 parcela: o capital usa só o juros acumulado (o contrato não é somado de novo).
-- Demais financiamentos: sem alteração.
create or replace function public.juros_diario_veiculo(p_veiculo uuid, p_ate timestamptz default now())
returns numeric language sql stable as $$
  select case when f.quantidade_parcelas = 1 then
           greatest(p_ate::date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0)
           * (coalesce(f.total_juros, 0) / 30.0)
         else 0 end
  from public.veiculos v
  join public.veiculo_financiamentos f on f.veiculo_id = v.id
  where v.id = p_veiculo
$$;

notify pgrst, 'reload schema';

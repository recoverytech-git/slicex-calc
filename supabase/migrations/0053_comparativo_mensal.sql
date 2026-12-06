-- 0053: comparativo entre o mês atual e o anterior (vendas, receita, investimento, juros, resultado).
-- Calculado sobre a mesma visão de vendas usada nos fechamentos. Visível pela permissão "comparativo entre meses".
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
    where organizacao_id = org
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

grant execute on function public.comparativo_mensal() to authenticated;
notify pgrst, 'reload schema';

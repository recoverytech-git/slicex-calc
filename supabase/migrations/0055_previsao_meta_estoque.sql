-- 0055: previsão de meta considerando o estoque atual e o realizado no mês.
-- 1) realizado no mês em curso; 2) estoque disponível com o valor que cada veículo deve gerar;
-- 3) ritmo de vendas (média dos últimos 3 meses fechados); 4) simulação mês a mês até a meta.
create or replace function public.previsao_meta(p_tipo text, p_meta numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  atual_ini date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  n_hist integer := 0;
  ritmo_qtd numeric := 0;
  media_valor numeric := 0;
  valor_hist_unit numeric := 0;
  atual numeric := 0;
  estoque_n integer := 0;
  estoque_valor numeric := 0;
  unit_estoque numeric := 0;
  stock_left numeric;
  acumulado numeric;
  vendidos numeric;
  flow_stock numeric;
  k integer := 0;
  meses integer;
  data_previa date;
begin
  if org is null then return null; end if;
  if not public.usuario_tem_permissao(auth.uid(), 'ver_previsao_meta') then
    raise exception 'Sem permissão para a previsão de meta';
  end if;
  if p_tipo not in ('receita', 'lucro', 'quantidade') then
    raise exception 'Tipo de meta inválido';
  end if;
  if p_meta is null or p_meta <= 0 then
    raise exception 'Informe uma meta maior que zero';
  end if;

  -- 3) ritmo: média dos últimos 3 meses fechados
  select count(*), coalesce(avg(t.veiculos_vendidos), 0),
         coalesce(avg(case p_tipo when 'receita' then t.receita when 'lucro' then t.resultado_liquido else t.veiculos_vendidos::numeric end), 0)
  into n_hist, ritmo_qtd, media_valor
  from (select * from public.fechamentos_mensais where organizacao_id = org order by mes desc limit 3) t;
  if ritmo_qtd > 0 then valor_hist_unit := media_valor / ritmo_qtd; end if;

  -- 2) estoque disponível (não vendido e não retirado) com o valor esperado por veículo
  with st as (
    select v.id, v.preco_venda_pretendido, v.preco_compra, coalesce(c.total, 0) as custos,
           f.quantidade_parcelas, f.total_juros
    from public.veiculos v
    left join (select veiculo_id, sum(valor) as total from public.veiculo_custos group by veiculo_id) c on c.veiculo_id = v.id
    left join public.veiculo_financiamentos f on f.veiculo_id = v.id
    where v.organizacao_id = org and v.status not in ('vendido', 'retirado')
  )
  select count(*)::int,
         coalesce(sum(case p_tipo
           when 'receita' then coalesce(st.preco_venda_pretendido, 0)
           when 'lucro' then coalesce(st.preco_venda_pretendido, 0)
             - (coalesce(st.preco_compra, 0) + st.custos
                + case when st.quantidade_parcelas = 1 then 0 else coalesce(st.total_juros, 0) end
                + coalesce(public.juros_diario_veiculo(st.id, now()), 0))
           else 1 end), 0)
  into estoque_n, estoque_valor
  from st;
  if estoque_n > 0 then unit_estoque := estoque_valor / estoque_n; end if;

  -- 1) realizado no mês em curso
  select case p_tipo
           when 'receita' then coalesce(sum(valor_venda), 0)
           when 'lucro' then coalesce(sum(resultado_final), 0)
           else count(*)::numeric
         end into atual
  from public.v_vendas_resultado
  where organizacao_id = org
    and (data_venda at time zone 'America/Sao_Paulo')::date >= atual_ini;

  -- 4) simulação mês a mês até a meta
  stock_left := estoque_n;
  acumulado := atual;
  if acumulado >= p_meta then
    meses := 0;
  else
    loop
      exit when k >= 120;
      k := k + 1;
      vendidos := ritmo_qtd;
      flow_stock := least(stock_left, vendidos);
      stock_left := stock_left - flow_stock;
      acumulado := acumulado + flow_stock * unit_estoque + (vendidos - flow_stock) * valor_hist_unit;
      exit when acumulado >= p_meta;
    end loop;
    meses := case when acumulado >= p_meta then k else null end;
  end if;
  if meses is not null then
    data_previa := (atual_ini + make_interval(months => meses))::date;
  end if;

  return jsonb_build_object(
    'tipo', p_tipo, 'meta', p_meta, 'atual', atual,
    'falta', greatest(p_meta - atual, 0),
    'estoque_unidades', estoque_n,
    'estoque_valor', round(estoque_valor, 2),
    'ritmo_unidades', round(ritmo_qtd, 1),
    'ritmo_mensal', round(media_valor, 2),
    'base_meses', n_hist,
    'meses_necessarios', meses,
    'data_prevista', case when data_previa is null then null else to_char(data_previa, 'YYYY-MM') end
  );
end $$;

grant execute on function public.previsao_meta(text, numeric) to authenticated;
notify pgrst, 'reload schema';

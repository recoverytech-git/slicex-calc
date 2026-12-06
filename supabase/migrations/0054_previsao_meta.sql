-- 0054: previsão de meta. Ritmo = média dos últimos 3 meses fechados; atual = mês em curso.
-- Tipos: receita (R$), lucro (resultado líquido em R$) e quantidade (veículos vendidos).
create or replace function public.previsao_meta(p_tipo text, p_meta numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  atual_ini date := date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
  n integer;
  media numeric;
  atual numeric;
  falta numeric;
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

  select count(*), coalesce(avg(valor), 0) into n, media
  from (
    select case p_tipo when 'receita' then receita when 'lucro' then resultado_liquido else veiculos_vendidos::numeric end as valor
    from public.fechamentos_mensais
    where organizacao_id = org
    order by mes desc
    limit 3
  ) t;

  select case p_tipo
           when 'receita' then coalesce(sum(valor_venda), 0)
           when 'lucro' then coalesce(sum(resultado_final), 0)
           else count(*)::numeric
         end into atual
  from public.v_vendas_resultado
  where organizacao_id = org
    and (data_venda at time zone 'America/Sao_Paulo')::date >= atual_ini;

  falta := greatest(p_meta - atual, 0);
  if falta = 0 then
    meses := 0;
  elsif media <= 0 then
    meses := null;
  else
    meses := ceil(falta / media)::integer;
  end if;
  if meses is not null then
    data_previa := (atual_ini + make_interval(months => meses))::date;
  end if;

  return jsonb_build_object(
    'tipo', p_tipo, 'meta', p_meta, 'atual', atual, 'falta', falta,
    'ritmo_mensal', round(media, 2), 'base_meses', n,
    'meses_necessarios', meses,
    'data_prevista', case when data_previa is null then null else to_char(data_previa, 'YYYY-MM') end
  );
end $$;

grant execute on function public.previsao_meta(text, numeric) to authenticated;
notify pgrst, 'reload schema';

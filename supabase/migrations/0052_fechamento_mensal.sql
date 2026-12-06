-- 0052: fechamento mensal automático (resumo de cada mês, travado).
-- Gerado para os meses anteriores com vendas. Recalcular: só administrador e lojista.
-- Leitura: administrador e lojista; demais perfis conforme a permissão "fechamento mensal".
create table if not exists public.fechamentos_mensais (
  id uuid primary key default gen_random_uuid(),
  organizacao_id uuid not null references public.organizacoes(id) on delete cascade,
  mes date not null,
  veiculos_vendidos integer not null default 0,
  receita numeric(14,2) not null default 0,
  despesas_venda numeric(14,2) not null default 0,
  descontos numeric(14,2) not null default 0,
  custo_compra numeric(14,2) not null default 0,
  custos_total numeric(14,2) not null default 0,
  juros_total numeric(14,2) not null default 0,
  investimento_total numeric(14,2) not null default 0,
  resultado_liquido numeric(14,2) not null default 0,
  margem_pct numeric(8,2) not null default 0,
  gerado_em timestamptz not null default now(),
  unique (organizacao_id, mes)
);
alter table public.fechamentos_mensais enable row level security;

drop policy if exists fech_select on public.fechamentos_mensais;
create policy fech_select on public.fechamentos_mensais for select to authenticated
  using (organizacao_id = public.minha_organizacao()
    and (public.usuario_tem_permissao(auth.uid(), 'ver_fechamento_mensal')));
grant select on public.fechamentos_mensais to authenticated;

create or replace function public.gerar_fechamento_mensal(p_mes date, p_forcar boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  ini date := date_trunc('month', p_mes)::date;
  fim date := (date_trunc('month', p_mes) + interval '1 month')::date;
  r record;
begin
  if org is null then return; end if;
  if not p_forcar and exists (select 1 from public.fechamentos_mensais where organizacao_id = org and mes = ini) then
    return;
  end if;
  select count(*)::int as qtd,
         coalesce(sum(valor_venda), 0) as receita,
         coalesce(sum(despesas_venda), 0) as despesas,
         coalesce(sum(descontos), 0) as descontos,
         coalesce(sum(preco_compra), 0) as compra,
         coalesce(sum(custos_total), 0) as custos,
         coalesce(sum(juros_total), 0) as juros,
         coalesce(sum(investimento_total), 0) as investimento,
         coalesce(sum(resultado_final), 0) as resultado
  into r
  from public.v_vendas_resultado
  where organizacao_id = org
    and (data_venda at time zone 'America/Sao_Paulo')::date >= ini
    and (data_venda at time zone 'America/Sao_Paulo')::date < fim;

  insert into public.fechamentos_mensais as f (organizacao_id, mes, veiculos_vendidos, receita, despesas_venda, descontos,
    custo_compra, custos_total, juros_total, investimento_total, resultado_liquido, margem_pct, gerado_em)
  values (org, ini, r.qtd, r.receita, r.despesas, r.descontos, r.compra, r.custos, r.juros, r.investimento, r.resultado,
    case when r.receita > 0 then round(r.resultado / r.receita * 100, 2) else 0 end, now())
  on conflict (organizacao_id, mes) do update set
    veiculos_vendidos = excluded.veiculos_vendidos, receita = excluded.receita, despesas_venda = excluded.despesas_venda,
    descontos = excluded.descontos, custo_compra = excluded.custo_compra, custos_total = excluded.custos_total,
    juros_total = excluded.juros_total, investimento_total = excluded.investimento_total,
    resultado_liquido = excluded.resultado_liquido, margem_pct = excluded.margem_pct, gerado_em = excluded.gerado_em;
end $$;

-- Gera os meses fechados (anteriores ao mês atual) que ainda não existem
create or replace function public.gerar_fechamentos_pendentes()
returns void language plpgsql security definer set search_path = public as $$
declare
  org uuid := public.minha_organizacao();
  primeiro date;
  m date;
begin
  if org is null then return; end if;
  select min(date_trunc('month', data_venda at time zone 'America/Sao_Paulo')::date) into primeiro
  from public.v_vendas_resultado where organizacao_id = org;
  if primeiro is null then return; end if;
  for m in select generate_series(primeiro, (date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '1 month')::date, interval '1 month')::date loop
    perform public.gerar_fechamento_mensal(m, false);
  end loop;
end $$;

-- Recalcula um mês já fechado (somente administrador e lojista)
create or replace function public.recalcular_fechamento_mensal(p_mes date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select papel from public.perfis where id = auth.uid()) not in ('admin_master', 'proprietario') then
    raise exception 'Sem permissão para recalcular fechamentos';
  end if;
  perform public.gerar_fechamento_mensal(p_mes, true);
end $$;

grant execute on function public.gerar_fechamentos_pendentes() to authenticated;
grant execute on function public.recalcular_fechamento_mensal(date) to authenticated;
notify pgrst, 'reload schema';

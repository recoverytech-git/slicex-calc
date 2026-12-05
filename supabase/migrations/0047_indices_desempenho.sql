-- 0047: índices para desempenho. Só cria quando a tabela e a coluna existirem (migração segura).
-- Cada índice usa "if not exists", então pode ser reexecutada sem efeito colateral.
create or replace function public.criar_indice_se_existir(p_tabela text, p_colunas text, p_nome text)
returns void language plpgsql as $$
declare c text;
begin
  if to_regclass('public.' || p_tabela) is null then return; end if;
  foreach c in array string_to_array(replace(p_colunas, ' ', ''), ',') loop
    if not exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = p_tabela and column_name = regexp_replace(c, ' desc$', '')) then
      return;
    end if;
  end loop;
  execute format('create index if not exists %I on public.%I (%s)', p_nome, p_tabela, p_colunas);
end $$;

select public.criar_indice_se_existir('veiculos', 'organizacao_id', 'veiculos_org_idx');
select public.criar_indice_se_existir('veiculos', 'status', 'veiculos_status_idx');
select public.criar_indice_se_existir('veiculo_vendas', 'veiculo_id', 'veiculo_vendas_veiculo_idx');
select public.criar_indice_se_existir('veiculo_financiamentos', 'veiculo_id', 'veiculo_fin_veiculo_idx');
select public.criar_indice_se_existir('veiculo_custos', 'veiculo_id', 'veiculo_custos_veiculo_idx');
select public.criar_indice_se_existir('veiculo_checklists', 'veiculo_id', 'veiculo_checklists_veiculo_idx');
select public.criar_indice_se_existir('veiculo_fotos', 'veiculo_id', 'veiculo_fotos_veiculo_idx');
select public.criar_indice_se_existir('veiculo_historico', 'veiculo_id, alterado_em desc', 'veiculo_hist_veiculo_idx');
select public.criar_indice_se_existir('veiculo_historico', 'campo, alterado_em desc', 'veiculo_hist_campo_idx');
select public.criar_indice_se_existir('perfis', 'organizacao_id', 'perfis_org_idx');

analyze public.veiculos;
analyze public.veiculo_historico;

notify pgrst, 'reload schema';

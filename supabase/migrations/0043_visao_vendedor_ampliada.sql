-- 0043: vendedor vê os dados de identificação do veículo e o checklist (mesma organização).
-- Valores financeiros (compra, custos, juros, capital, margem, resultado) continuam fora desta visão.
create or replace view public.v_veiculos_vendedor as
  select id, organizacao_id, modelo, ano_fabricacao, ano_modelo, quilometragem, preco_venda_pretendido, status, marca,
         placa, renavam, chassi, data_aquisicao, cor, combustivel, cambio, numero_motor, potencia_motor, portas, lugares, categoria, valor_fipe
  from public.veiculos
  where organizacao_id = public.minha_organizacao();

grant select on public.v_veiculos_vendedor to authenticated;
revoke all on public.v_veiculos_vendedor from anon;

drop policy if exists checklists_select_vendedor on public.veiculo_checklists;
create policy checklists_select_vendedor on public.veiculo_checklists for select to authenticated
  using (exists (
    select 1 from public.veiculos v
    where v.id = veiculo_checklists.veiculo_id and v.organizacao_id = public.minha_organizacao()
  ));

notify pgrst, 'reload schema';

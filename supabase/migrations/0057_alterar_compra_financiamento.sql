-- 0057: alterar o valor de compra e recalcular o financiamento em UMA transação.
-- Compra, valor financiado, juros, parcela e tabela de parcelas são gravados juntos ou não são gravados.
-- Se o financiamento não for atualizado, a função falha (nada fica pela metade).
create or replace function public.alterar_compra_financiamento(p_veiculo uuid, p_compra numeric, p_financiamento jsonb, p_parcelas jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  f_id uuid;
  linhas integer;
begin
  if not public.pode_gerir_veiculo(p_veiculo) then
    raise exception 'Sem permissão para alterar este veículo';
  end if;
  if p_compra is null or p_compra <= 0 then
    raise exception 'Valor de compra inválido';
  end if;

  update public.veiculos set preco_compra = p_compra where id = p_veiculo;
  get diagnostics linhas = row_count;
  if linhas = 0 then raise exception 'Veículo não encontrado'; end if;

  select id into f_id from public.veiculo_financiamentos where veiculo_id = p_veiculo;
  if f_id is null then
    return jsonb_build_object('compra', p_compra, 'financiamento', false);
  end if;

  update public.veiculo_financiamentos set
    entrada = (p_financiamento->>'entrada')::numeric,
    valor_financiado = (p_financiamento->>'valor_financiado')::numeric,
    taxa_juros_percentual = (p_financiamento->>'taxa')::numeric,
    sistema_amortizacao = p_financiamento->>'sistema',
    valor_parcela = (p_financiamento->>'valor_parcela')::numeric,
    total_juros = (p_financiamento->>'total_juros')::numeric,
    dados_calculo = jsonb_build_object('total_pago', (p_financiamento->>'total_pago')::numeric)
  where id = f_id;
  get diagnostics linhas = row_count;
  if linhas = 0 then raise exception 'Financiamento não foi atualizado (sem permissão ou registro não encontrado)'; end if;

  delete from public.veiculo_financiamento_parcelas where financiamento_id = f_id;
  insert into public.veiculo_financiamento_parcelas (financiamento_id, parcela_numero, valor_parcela, amortizacao, juros, saldo_devedor)
  select f_id, (x->>'mes')::int, (x->>'parcela')::numeric, (x->>'amortizacao')::numeric, (x->>'juros')::numeric, (x->>'saldo')::numeric
  from jsonb_array_elements(coalesce(p_parcelas, '[]'::jsonb)) x;

  return jsonb_build_object('compra', p_compra, 'financiamento', true,
    'valor_financiado', (p_financiamento->>'valor_financiado')::numeric,
    'parcelas', jsonb_array_length(coalesce(p_parcelas, '[]'::jsonb)));
end $$;

grant execute on function public.alterar_compra_financiamento(uuid, numeric, jsonb, jsonb) to authenticated;
notify pgrst, 'reload schema';

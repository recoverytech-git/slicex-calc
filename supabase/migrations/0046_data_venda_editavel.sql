-- 0046: data da venda editável por administrador e proprietário (da mesma organização).
-- As validações de data (não futura, não anterior à aquisição) continuam no gatilho existente.
-- O resultado e os juros são recalculados automaticamente pela visão de vendas.
grant update on public.veiculo_vendas to authenticated;

drop policy if exists vendas_update_gestao on public.veiculo_vendas;
create policy vendas_update_gestao on public.veiculo_vendas for update to authenticated
  using (
    exists (select 1 from public.veiculos v where v.id = veiculo_vendas.veiculo_id and v.organizacao_id = public.minha_organizacao())
    and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario')
  )
  with check (
    exists (select 1 from public.veiculos v where v.id = veiculo_vendas.veiculo_id and v.organizacao_id = public.minha_organizacao())
    and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario')
  );

-- historico: alteracao da data da venda entra no historico do veiculo (anterior e novo)
create or replace function public.registrar_historico_venda()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.data_venda is distinct from old.data_venda then
    insert into public.veiculo_historico (veiculo_id, campo, valor_anterior, valor_novo, alterado_por)
    values (new.veiculo_id, 'data_venda',
            to_char(old.data_venda, 'DD/MM/YYYY HH24:MI'), to_char(new.data_venda, 'DD/MM/YYYY HH24:MI'), auth.uid());
  end if;
  return new;
end $$;

drop trigger if exists veiculo_vendas_historico on public.veiculo_vendas;
create trigger veiculo_vendas_historico after update on public.veiculo_vendas
  for each row execute function public.registrar_historico_venda();

notify pgrst, 'reload schema';

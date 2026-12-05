-- 0045: histórico completo de alterações do veículo (qualquer campo editado é registrado).
-- A liberação de edição após a venda é feita na tela, para administrador e proprietário.
create or replace function public.registrar_historico_veiculo()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a jsonb := to_jsonb(old);
  b jsonb := to_jsonb(new);
  k text;
begin
  for k in select jsonb_object_keys(b) loop
    if k not in ('criado_em', 'atualizado_em') and (a->>k) is distinct from (b->>k) then
      insert into public.veiculo_historico (veiculo_id, campo, valor_anterior, valor_novo, alterado_por)
      values (new.id, k, a->>k, b->>k, auth.uid());
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists veiculos_historico on public.veiculos;
create trigger veiculos_historico after update on public.veiculos
  for each row execute function public.registrar_historico_veiculo();

notify pgrst, 'reload schema';

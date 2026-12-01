-- 0044: o checklist é liberado ao vendedor da mesma organização por função de sistema.
-- A consulta direta à tabela de veículos (com a RLS do vendedor) não retornava nada.
create or replace function public.checklist_da_minha_org(p_veiculo uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.veiculos v
    where v.id = p_veiculo and v.organizacao_id = public.minha_organizacao()
  );
$$;

revoke all on function public.checklist_da_minha_org(uuid) from public;
grant execute on function public.checklist_da_minha_org(uuid) to authenticated;

drop policy if exists checklists_select_vendedor on public.veiculo_checklists;
create policy checklists_select_vendedor on public.veiculo_checklists for select to authenticated
  using (public.checklist_da_minha_org(veiculo_id));

notify pgrst, 'reload schema';

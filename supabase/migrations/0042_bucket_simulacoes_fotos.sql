-- 0042: bucket próprio para fotos das simulações (evita a regra de fotos de veículos).
-- Pasta do primeiro nível = organização. Fotos só para administrador, proprietário e gerente (leitura/exclusão); qualquer perfil da loja envia.
insert into storage.buckets (id, name, public) values ('simulacoes-fotos', 'simulacoes-fotos', false)
on conflict (id) do nothing;

drop policy if exists simfotos_insert on storage.objects;
create policy simfotos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'simulacoes-fotos'
    and (storage.foldername(name))[1] = (select organizacao_id::text from public.perfis where id = auth.uid()));

drop policy if exists simfotos_select on storage.objects;
create policy simfotos_select on storage.objects for select to authenticated
  using (bucket_id = 'simulacoes-fotos'
    and (storage.foldername(name))[1] = (select organizacao_id::text from public.perfis where id = auth.uid())
    and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario', 'gerente'));

drop policy if exists simfotos_delete on storage.objects;
create policy simfotos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'simulacoes-fotos'
    and (storage.foldername(name))[1] = (select organizacao_id::text from public.perfis where id = auth.uid())
    and (select papel from public.perfis where id = auth.uid()) in ('admin_master', 'proprietario', 'gerente'));

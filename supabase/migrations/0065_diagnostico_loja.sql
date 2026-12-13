-- 0065: diagnóstico da loja. Mostra o cabeçalho recebido pelo banco e a loja que o banco está usando.
create or replace function public.diagnostico_loja()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'cabecalho_recebido', (current_setting('request.headers', true)::json) ->> 'x-loja-id',
    'loja_usada_pelo_banco', public.minha_organizacao(),
    'papel', public.meu_papel()
  );
$$;

grant execute on function public.diagnostico_loja() to authenticated;
notify pgrst, 'reload schema';

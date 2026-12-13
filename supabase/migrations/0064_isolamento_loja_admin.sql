-- 0064: a loja escolhida pelo administrador master passa a valer em TODAS as regras de acesso.
-- Antes, várias regras liam a loja direto da tabela de perfis e ignoravam minha_organizacao().
-- Esta migração troca essas leituras por minha_organizacao(), somente para o usuário logado (auth.uid()).
-- Para os demais perfis, minha_organizacao() devolve a própria loja, então nada muda.

do $$
declare
  r record;
  re constant text := '\(\s*SELECT\s+(public\.)?perfis\.organizacao_id\s+FROM\s+(public\.)?perfis\s+WHERE\s+\((public\.)?perfis\.id\s*=\s*auth\.uid\(\)\)\s*\)';
  q text; w text; nq text; nw text;
  n_pol int := 0;
  n_fn int := 0;
  nd text;
begin
  -- 1) políticas de acesso (RLS) das tabelas do sistema
  for r in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (qual ~* 'perfis\.organizacao_id' or with_check ~* 'perfis\.organizacao_id')
  loop
    q := r.qual; w := r.with_check;
    nq := regexp_replace(coalesce(q, ''), re, 'public.minha_organizacao()', 'gi');
    nw := regexp_replace(coalesce(w, ''), re, 'public.minha_organizacao()', 'gi');
    if nq is distinct from coalesce(q, '') or nw is distinct from coalesce(w, '') then
      execute format('alter policy %I on %I.%I %s %s',
        r.policyname, r.schemaname, r.tablename,
        case when q is not null then 'using (' || nq || ')' else '' end,
        case when w is not null then 'with check (' || nw || ')' else '' end);
      n_pol := n_pol + 1;
    end if;
  end loop;

  -- 2) funções do sistema que leem a loja do usuário logado direto da tabela de perfis
  for r in
    select p.oid, pg_get_functiondef(p.oid) as def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname <> 'minha_organizacao'
      and pg_get_functiondef(p.oid) ~* 'perfis\.organizacao_id'
  loop
    nd := regexp_replace(r.def, re, 'public.minha_organizacao()', 'gi');
    if nd <> r.def then
      execute nd;
      n_fn := n_fn + 1;
    end if;
  end loop;

  raise notice 'isolamento por loja: % politicas e % funcoes ajustadas', n_pol, n_fn;
end $$;

-- 3) resumo consolidado de todas as lojas (somente administrador master).
create or replace function public.resumo_todas_lojas()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if (select papel from public.perfis where id = auth.uid() and ativo) is distinct from 'admin_master' then
    raise exception 'Somente o administrador master pode ver o resumo de todas as lojas';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id,
      'nome', o.nome,
      'veiculos', coalesce(s.veiculos, 0),
      'compra', coalesce(s.compra, 0),
      'fipe', coalesce(s.fipe, 0),
      'pretendido', coalesce(s.pretendido, 0),
      'juros_saldo', coalesce(s.juros_saldo, 0)
    ) order by o.nome), '[]'::jsonb)
    from public.organizacoes o
    left join (
      select x.org,
             count(*) as veiculos,
             sum(x.compra) as compra,
             sum(x.fipe) as fipe,
             sum(x.pretendido) as pretendido,
             sum(x.saldo) as juros_saldo
      from (
        select v.organizacao_id as org,
               coalesce(v.preco_compra, 0) as compra,
               coalesce(v.valor_fipe, 0) as fipe,
               coalesce(v.preco_venda_pretendido, 0) as pretendido,
               (case when f.quantidade_parcelas = 1
                     then (coalesce(f.total_juros, 0) / 30.0) * greatest(current_date - coalesce(v.data_aquisicao::date, v.criado_em::date), 0)
                     else coalesce(f.total_juros, 0) end)
               - coalesce((select sum(p.valor) from public.pagamentos_juros_veiculo p where p.veiculo_id = v.id), 0) as saldo
        from public.veiculos v
        left join public.veiculo_financiamentos f on f.veiculo_id = v.id
        where v.status in ('em_preparacao', 'disponivel', 'reservado')
      ) x
      group by x.org
    ) s on s.org = o.id
  );
end $$;

grant execute on function public.resumo_todas_lojas() to authenticated;
notify pgrst, 'reload schema';

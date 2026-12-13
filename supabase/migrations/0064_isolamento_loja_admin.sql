-- 0064: resumo consolidado de todas as lojas (somente administrador master).
-- O ajuste automático de regras de acesso foi removido desta versão e será feito por lista explícita (0065).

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

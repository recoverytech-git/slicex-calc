/**
 * Ponto de equilíbrio por prazo: preço mínimo de venda para não ter prejuízo.
 * Juros do prazo: financiamento de 1 parcela = juros do mês ÷ 30 × dias; demais = juros do contrato.
 * Preço mínimo = compra + custos + juros do prazo.
 */
export const PRAZOS_EQUILIBRIO = [30, 60, 90, 180, 360];

export function pontoEquilibrio({ compra = 0, custos = 0, jm = 0, parcelas = null, fipe = 0, pretendido = 0, prazos = PRAZOS_EQUILIBRIO }) {
  const C = Number(compra) || 0;
  const cu = Number(custos) || 0;
  const J = Number(jm) || 0;
  const temFin = parcelas !== null && J > 0;
  const unica = Number(parcelas) === 1;
  return prazos.map((d) => {
    const juros = !temFin ? 0 : unica ? (J / 30) * d : J;
    const minimo = C + cu + juros;
    return {
      prazo: d,
      juros,
      minimo,
      folgaPretendido: Number(pretendido) > 0 ? Number(pretendido) - minimo : null,
      vsFipe: Number(fipe) > 0 ? minimo - Number(fipe) : null,
    };
  });
}

/**
 * Vencimentos do estoque.
 * Veículos: { id, placa, modelo, compra, pretendido, juros_hoje }
 * Vencimentos: { id, placa, vencimento: 'YYYY-MM-DD', juros, parcela }
 * - Margem real final do veículo = pretendido - compra - J.E.T até hoje.
 * - Cada grupo mensal soma o juros que vence no mês e a margem real disponível dos veículos desse grupo.
 * - Cobertura = margem ÷ juros do mês. Lacuna = juros - margem (o que precisa de compras futuras).
 * - Um veículo com várias parcelas divide sua margem igualmente entre os meses dos vencimentos.
 */
export function mesDe(iso) {
  return String(iso).slice(0, 7);
}

export function margemRealFinal(v) {
  return (Number(v.pretendido) || 0) - (Number(v.compra) || 0) - (Number(v.juros_hoje) || 0);
}

export function coberturaPorMes(veiculos, vencimentos) {
  const porId = Object.fromEntries(veiculos.map((v) => [v.id, v]));
  const qtdPorVeiculo = {};
  vencimentos.forEach((x) => { qtdPorVeiculo[x.id] = (qtdPorVeiculo[x.id] || 0) + 1; });
  const meses = {};
  vencimentos.forEach((x) => {
    const m = mesDe(x.vencimento);
    if (!meses[m]) meses[m] = { mes: m, juros: 0, margem: 0, placas: new Set() };
    const g = meses[m];
    g.juros += Number(x.juros) || 0;
    g.placas.add(x.placa);
    const v = porId[x.id];
    if (v) g.margem += margemRealFinal(v) / (qtdPorVeiculo[x.id] || 1);
  });
  return Object.values(meses)
    .sort((a, b) => a.mes.localeCompare(b.mes))
    .map((g) => ({
      mes: g.mes,
      juros: g.juros,
      margem: g.margem,
      placas: [...g.placas],
      cobertura: g.juros > 0 ? g.margem / g.juros : null,
      lacuna: Math.max(0, g.juros - g.margem),
    }));
}

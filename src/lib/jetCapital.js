/**
 * J.E.T sobre o capital (carteira em preparação, disponível e reservada).
 * Veículo: { compra, custos, diario, dias, juros_hoje, parcelas, fipe, pretendido }
 * - J.E.T em P dias = diário × (dias já decorridos + P), se 1 parcela; senão juros do contrato (fixo).
 * - Capital real em P = compra + custos + J.E.T em P.
 */
export const PERIODOS_JET = [15, 30, 60, 90, 120, 180, 360];

export function jetEm(v, P) {
  if (Number(v.parcelas) === 1) return (Number(v.diario) || 0) * ((Number(v.dias) || 0) + P);
  return Number(v.juros_hoje) || 0;
}

export function capitalEm(v, P) {
  return (Number(v.compra) || 0) + (Number(v.custos) || 0) + jetEm(v, P);
}

/**
 * Resumo da carteira por período.
 * margemBruta = pretendido - compra - custos (sem juros). cobertura = margem bruta ÷ J.E.T do período.
 * margemNecessaria = J.E.T do período ÷ veículos (carteira + adicionais): margem média que cada veículo precisa ter.
 * veiculosParaCobrir = J.E.T do período ÷ margem desejada por veículo (arredondado para cima).
 */
export function resumoCarteira(veiculos, periodos = PERIODOS_JET, { margemDesejada = 0, adicionais = 0 } = {}) {
  const N = veiculos.length + Math.max(0, Number(adicionais) || 0);
  const margemBruta = veiculos.reduce((s, v) => s + ((Number(v.pretendido) || 0) - (Number(v.compra) || 0) - (Number(v.custos) || 0)), 0);
  return periodos.map((P) => {
    const jet = veiculos.reduce((s, v) => s + jetEm(v, P), 0);
    const resultado = veiculos.reduce((s, v) => s + ((Number(v.pretendido) || 0) - capitalEm(v, P)), 0);
    return {
      periodo: P,
      jet,
      margemBruta,
      resultado,
      cobertura: jet > 0 ? margemBruta / jet : null,
      N,
      margemNecessaria: N > 0 ? jet / N : null,
      veiculosParaCobrir: Number(margemDesejada) > 0 ? Math.ceil(jet / Number(margemDesejada)) : null,
    };
  });
}

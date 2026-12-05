// Ranking de venda pelo juros do veículo (sem CDI).
// - jurosMes: juros do financiamento de 1 parcela (contrato)
// - jurosDiario: juros do mês ÷ 30
// - jurosTotal:
//     abaixo de 30 dias  -> juros diário × dias em estoque
//     a partir de 30 dias -> juros do mês + juros diário × (dias − 30)
// Financiamento com mais de 1 parcela não tem juros diário: total = juros do contrato.
export function jurosTotalVeiculo({ jurosMes = 0, parcelaUnica = true, dias = 0 }) {
  const jm = Number(jurosMes) || 0;
  const d = Math.max(0, Math.floor(Number(dias) || 0));
  const jd = parcelaUnica ? jm / 30 : 0;
  const total = !parcelaUnica ? jm : d < 30 ? jd * d : jm + jd * (d - 30);
  return { jurosMes: jm, jurosDiario: jd, jurosTotal: total };
}

export function prioridadeVenda(veiculos) {
  return veiculos
    .map((v) => ({
      ...v,
      ...jurosTotalVeiculo(v),
      margem: (Number(v.pret) || 0) - (Number(v.capital) || 0),
    }))
    .sort((a, b) => b.jurosTotal - a.jurosTotal || a.margem - b.margem);
}

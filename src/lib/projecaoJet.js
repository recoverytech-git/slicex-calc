/**
 * Projeção do J.E.T até uma data.
 * Financiamento de 1 parcela: juros do mês ÷ 30 × dias entre a data de início e a data escolhida.
 * Demais financiamentos: juros do contrato (não varia por dia).
 */
export function projecaoJet({ jm = 0, parcelas = null, inicio, ate }) {
  const J = Number(jm) || 0;
  if (!J || parcelas === null) return { dias: 0, juros: 0, diario: 0, aplica: false };
  if (Number(parcelas) !== 1) return { dias: 0, juros: J, diario: 0, aplica: false };
  const ini = new Date(`${String(inicio).slice(0, 10)}T00:00:00`);
  const fim = new Date(`${String(ate).slice(0, 10)}T00:00:00`);
  const dias = Math.max(0, Math.floor((fim - ini) / 86400000));
  const diario = J / 30;
  return { dias, juros: diario * dias, diario, aplica: true };
}

/** Prazos da projeção automática do J.E.T (a partir da data atual). */
export const PRAZOS_JET = [30, 60, 90, 180, 360];

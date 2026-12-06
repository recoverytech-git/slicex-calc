import { calcPrice, calcSAC } from "./financiamento";

/**
 * Recalcula o financiamento quando o valor de compra muda.
 * Entrada = compra antiga - valor financiado (o financiamento foi feito sobre compra - entrada).
 * Valor financiado novo = compra nova - entrada. Mesmas funções de cálculo da Calcula-Car (Price ou SAC).
 */
export function recalcularFinanciamento({ fin, compraAntiga, compraNova }) {
  const taxa = Number(fin.taxa_juros_percentual);
  const n = Number(fin.quantidade_parcelas);
  const sac = fin.sistema_amortizacao === "sac";
  const entrada = Math.max(Number(compraAntiga) - Number(fin.valor_financiado), 0);
  const pv = Math.max(Number(compraNova) - entrada, 0);
  if (!(pv > 0) || !(n > 0) || isNaN(taxa)) return null;
  const rows = sac ? calcSAC(pv, taxa, n) : calcPrice(pv, taxa, n);
  const totalJuros = rows.reduce((s, r) => s + r.juros, 0);
  const totalPago = rows.reduce((s, r) => s + r.parcela, 0);
  return { pv, entrada, taxa, n, sistema: sac ? "sac" : "price", valorParcela: rows[0].parcela, totalJuros, totalPago, rows };
}

import { calcPrice, calcSAC } from "./financiamento";

/**
 * Recalcula o financiamento quando o valor de compra muda.
 * Regra: valor financiado = compra - entrada. Sem entrada registrada, a entrada é zero (financiado = compra).
 */
export function recalcularFinanciamento({ fin, compraNova }) {
  const taxa = Number(fin.taxa_juros_percentual);
  const n = Number(fin.quantidade_parcelas);
  const sac = fin.sistema_amortizacao === "sac";
  // regra: sem entrada, o valor financiado é igual ao valor de compra
  const entrada = fin.entrada != null ? Number(fin.entrada) : 0;
  const pv = Number(compraNova) - entrada;
  if (!(pv > 0) || !(n > 0) || isNaN(taxa)) return { erro: "Não foi possível calcular o financiamento com esses valores." };
  const rows = sac ? calcSAC(pv, taxa, n) : calcPrice(pv, taxa, n);
  const totalJuros = rows.reduce((s, r) => s + r.juros, 0);
  const totalPago = rows.reduce((s, r) => s + r.parcela, 0);
  return { pv, entrada, taxa, n, sistema: sac ? "sac" : "price", valorParcela: rows[0].parcela, totalJuros, totalPago, rows };
}

import { calcPrice, calcSAC } from "./financiamento";

/**
 * Recalcula o financiamento quando o valor de compra muda.
 * Entrada: a guardada no financiamento; se não houver, deduzida de compra antiga - valor financiado,
 * somente quando isso for consistente (a compra antiga não pode ser menor que o valor financiado).
 * Retorna null, com o motivo, quando não é possível recalcular com segurança.
 */
export function recalcularFinanciamento({ fin, compraAntiga, compraNova }) {
  const taxa = Number(fin.taxa_juros_percentual);
  const n = Number(fin.quantidade_parcelas);
  const sac = fin.sistema_amortizacao === "sac";
  const vf = Number(fin.valor_financiado) || 0;
  let entrada;
  if (fin.entrada != null) {
    entrada = Number(fin.entrada);
  } else {
    if (!(Number(compraAntiga) >= vf)) return { erro: "A compra anterior não é compatível com o valor financiado. Informe a entrada deste veículo." };
    entrada = Number(compraAntiga) - vf;
  }
  const pv = Number(compraNova) - entrada;
  if (!(pv > 0) || !(n > 0) || isNaN(taxa)) return { erro: "Não foi possível calcular o financiamento com esses valores." };
  const rows = sac ? calcSAC(pv, taxa, n) : calcPrice(pv, taxa, n);
  const totalJuros = rows.reduce((s, r) => s + r.juros, 0);
  const totalPago = rows.reduce((s, r) => s + r.parcela, 0);
  return { pv, entrada, taxa, n, sistema: sac ? "sac" : "price", valorParcela: rows[0].parcela, totalJuros, totalPago, rows };
}

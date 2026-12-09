import { calcPrice, calcSAC } from "./financiamento";

/**
 * Cenário Alavancar: capital disponível compra carros financiados 100%.
 * Juros e parcelas pelo mesmo cálculo da calculadora de financiamento (Price ou SAC).
 * A margem é a venda − compra − juros totais do financiamento (conservador: todo o juros é descontado).
 */
export function cenarioAlavancar({ capital, fipe, depreciacao, acima = 0, taxa = 3.9, meses = 12, sistema = "price" }) {
  const F = Number(fipe) || 0;
  const compra = F * (1 - Number(depreciacao) / 100);
  const K = Number(capital) || 0;
  const n = Number(meses) || 1;
  if (!(compra > 0) || !(K > 0)) return null;
  const carros = Math.floor(K / compra);
  const rows = sistema === "sac" ? calcSAC(compra, taxa, n) : calcPrice(compra, taxa, n);
  const jurosCarro = rows.reduce((s, r) => s + r.juros, 0);
  const parcelaCarro = rows[0].parcela;
  const pret = F + (Number(acima) || 0);
  return {
    meses: n,
    carros,
    compra,
    capitalUsado: carros * compra,
    parcelaMensalTotal: carros * parcelaCarro,
    jurosTotal: carros * jurosCarro,
    margemFipe: carros * (F - compra - jurosCarro),
    margemPret: carros * (pret - compra - jurosCarro),
    margemMensal: n > 0 ? carros * (pret - compra - jurosCarro) / n : 0,
  };
}

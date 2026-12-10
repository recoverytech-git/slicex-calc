import { calcPrice, calcSAC } from "./financiamento";

/**
 * Cenário Alavancar: o capital é o valor financiado INTEGRAL (parcela e juros sobre ele).
 * Carros = capital ÷ compra de um carro (inteiros e equivalentes). O saldo que não fecha um carro fica como sobra.
 * Margem bruta = (valor de venda − compra) de cada carro. Margem líquida = margem bruta total − juros totais do financiamento.
 */
export function cenarioAlavancar({ capital, fipe, depreciacao, acima = 0, taxa = 3.9, meses = 12, sistema = "price" }) {
  const F = Number(fipe) || 0;
  const K = Number(capital) || 0;
  const n = Number(meses) || 1;
  const compra = F * (1 - Number(depreciacao) / 100);
  if (!(compra > 0) || !(K > 0) || !(n > 0)) return null;
  const rows = sistema === "sac" ? calcSAC(K, taxa, n) : calcPrice(K, taxa, n);
  const parcelaInicial = rows[0].parcela;
  const jurosTotal = rows.reduce((s, r) => s + r.juros, 0);
  const totalPago = rows.reduce((s, r) => s + r.parcela, 0);
  const pret = F + (Number(acima) || 0);
  const margemBrutaCarro = pret - compra;
  const carrosEq = K / compra;
  const carros = Math.floor(carrosEq);
  const margemBrutaTotal = carrosEq * margemBrutaCarro;
  return {
    rows,
    meses: n,
    compra,
    carros,
    carrosEq,
    saldoNaoAlocado: K - carros * compra,
    parcelaInicial,
    jurosTotal,
    totalPago,
    margemBrutaCarro,
    margemBrutaTotal,
    margemLiquida: margemBrutaTotal - jurosTotal,
    carrosPorMes: parcelaInicial > 0 && margemBrutaCarro > 0 ? Math.ceil(parcelaInicial / margemBrutaCarro) : null,
    cobreJuros: margemBrutaTotal >= jurosTotal,
  };
}

/** Quantos carros o mesmo capital compra em cada FIPE da faixa (mínimo ao máximo). */
export function carrosPorFaixa(capital, min, max, passo, depreciacao) {
  const K = Number(capital) || 0;
  const out = [];
  for (let f = Number(min); f <= Number(max); f += Number(passo)) {
    const compra = f * (1 - Number(depreciacao) / 100);
    out.push({ fipe: f, compra, carros: compra > 0 ? K / compra : 0, inteiros: compra > 0 ? Math.floor(K / compra) : 0 });
  }
  return out;
}

/** Preço médio entre a FIPE mínima e a máxima (usado como referência da simulação). */
export function fipeMedia(min, max) {
  const a = Number(min) || 0;
  const b = Number(max) || 0;
  if (!(a > 0) && !(b > 0)) return 0;
  if (!(b >= a)) return a || b;
  return (a + b) / 2;
}

/**
 * Venda antecipada: cada carro vendido em `dias` dias.
 * Juros até a venda (por carro) = compra × taxa ÷ 30 × dias.
 * Margem líquida por carro = margem bruta − juros até a venda.
 * Carros por mês = parcela ÷ margem líquida por carro (arredonda para cima).
 */
export function vendaAntecipada(cen, taxa = 3.9, dias = [15, 30, 45, 60]) {
  if (!cen) return [];
  return dias.map((d) => {
    const jurosCarro = cen.compra * (taxa / 100) / 30 * d;
    const margemLiqCarro = cen.margemBrutaCarro - jurosCarro;
    return {
      dias: d,
      jurosCarro,
      margemLiqCarro,
      margemLiqTotal: margemLiqCarro * cen.carrosEq,
      carrosPorMes: cen.parcelaInicial > 0 && margemLiqCarro > 0 ? Math.ceil(cen.parcelaInicial / margemLiqCarro) : null,
    };
  });
}

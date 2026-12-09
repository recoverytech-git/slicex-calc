/**
 * Compras futuras (simulação).
 * - Compra = FIPE de referência × (1 - depreciação). Depreciações: 30%, 20% e 15%.
 * - Venda pela FIPE ou pelo valor pretendido (FIPE + acréscimo, normalmente R$ 3.000 a R$ 5.000).
 * - Financiamento: 100%, sem entrada, 1 parcela, taxa mensal (padrão 3,9%).
 * - J.E.T até o horizonte de venda = juros do mês ÷ 30 × dias. Juros do mês = compra × taxa.
 * - Compras acontecem nos dias 1, 15 e último dia do mês; o vencimento é 30 dias depois.
 */
import { jetEm } from "./jetCapital";

export const TAXA_PADRAO = 3.9;
export const DEPRECIACOES = [30, 20, 15];
export const HORIZONTES = [15, 30, 60, 120, 180, 360];

const iso = (a, m, d) => `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Último dia do mês (m de 1 a 12). Fevereiro considera o ano bissexto. */
export function ultimoDiaMes(ano, m) {
  return new Date(ano, m, 0).getDate();
}

/** Datas de compra programadas do mês: dia 1, dia 15 e último dia (dia 30 em fevereiro cai no último dia). */
export function datasCompraDoMes(ano, m) {
  return [1, 15, ultimoDiaMes(ano, m)].map((d) => iso(ano, m, d));
}

/** Vencimento de uma compra: 30 dias após a data da compra. */
export function vencimentoDe(dataCompra) {
  const [a, m, d] = dataCompra.split("-").map(Number);
  const x = new Date(a, m - 1, d + 30);
  return iso(x.getFullYear(), x.getMonth() + 1, x.getDate());
}

/** Valores de uma compra futura para um veículo de FIPE de referência. */
export function compraFuturaCalc({ fipe, depreciacao, acimaFipe = 0, horizonte = 30, taxa = TAXA_PADRAO }) {
  const F = Number(fipe) || 0;
  const compra = F * (1 - depreciacao / 100);
  const jurosMes = compra * (taxa / 100);
  // mesma regra do J.E.T: 1 parcela, diário = juros do mês ÷ 30, dias = horizonte desde a compra
  const jetHorizonte = jetEm({ parcelas: 1, diario: jurosMes / 30, dias: 0 }, horizonte);
  const pret = F + (Number(acimaFipe) || 0);
  return {
    compra,
    jurosMes,
    jetHorizonte,
    margemFipe: F - compra - jetHorizonte,
    margemPretendido: pret - compra - jetHorizonte,
    pretendido: pret,
  };
}

/** Carros necessários para cobrir uma lacuna com a margem de cada carro. Margem zero ou negativa não cobre. */
export function carrosNecessarios(lacuna, margem) {
  if (!(lacuna > 0)) return 0;
  if (!(margem > 0)) return null;
  return Math.ceil(lacuna / margem);
}

/** Valores de FIPE dentro da faixa, de passo em passo, incluindo o teto. */
export function faixaFipe(min, max, passo) {
  const lo = Number(min) || 0;
  const hi = Number(max) || 0;
  const p = Number(passo) || 0;
  if (!(lo > 0) || !(hi >= lo) || !(p > 0)) return [];
  const out = [];
  for (let f = lo; f <= hi; f += p) out.push(f);
  if (out[out.length - 1] !== hi) out.push(hi);
  return out;
}

/** Distribui n carros entre as datas de compra, o mais igualmente possível. */
export function distribuirCompras(n, datas) {
  if (!(n > 0) || !datas.length) return [];
  const base = Math.floor(n / datas.length);
  const extra = n % datas.length;
  return datas.map((d, i) => ({ data: d, carros: base + (i < extra ? 1 : 0) })).filter((x) => x.carros > 0);
}

/**
 * Combinação mínima de carros (a a 30%, b a 20%, c a 15%) que cobre a lacuna.
 * margens: margem de um carro de cada depreciação, com a mesma FIPE e o mesmo horizonte.
 */
export function planoMinimoCarros(lacuna, { m30, m20, m15 }, maxPorTipo = 12) {
  if (!(lacuna > 0)) return { total: 0, a: 0, b: 0, c: 0, cobertura: 0 };
  const lim = (m) => (m > 0 ? maxPorTipo : 0);
  let best = null;
  for (let a = 0; a <= lim(m30); a++) {
    for (let b = 0; b <= lim(m20); b++) {
      for (let c = 0; c <= lim(m15); c++) {
        const cob = a * m30 + b * m20 + c * m15;
        if (cob < lacuna) continue;
        const total = a + b + c;
        if (!best || total < best.total || (total === best.total && cob > best.cobertura)) {
          best = { total, a, b, c, cobertura: cob };
        }
      }
    }
  }
  return best;
}

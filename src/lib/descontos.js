import { calcResultado } from "./calculaCar";

/**
 * Efeito de um desconto no preço de venda, sobre uma base (FIPE ou pretendido).
 * O desconto reduz o preço de venda; o lucro cai o mesmo valor. Os juros do financiamento não mudam.
 * modo: "valor" (R$) ou "pct" (% sobre a base).
 */
export function valorDesconto({ base, modo, valor }) {
  const b = Number(base) || 0;
  const v = Number(valor) || 0;
  const d = modo === "pct" ? (b * v) / 100 : v;
  return Math.min(Math.max(d, 0), b);
}

/** Resultado à vista e financiado, sem e com desconto, para uma base de venda. */
export function cenarioDesconto({ fipe, compra, custos, juros, base, modo, valor }) {
  const F = Number(fipe) || 0;
  const C = Number(compra) || 0;
  const cu = [{ valor: Number(custos) || 0 }];
  const J = Number(juros) || 0;
  const d = valorDesconto({ base, modo, valor });
  const linha = (venda) => {
    const a = calcResultado({ fipe: F, compra: C, custos: cu, custoFinanceiro: 0, valorVenda: venda });
    const b = calcResultado({ fipe: F, compra: C, custos: cu, custoFinanceiro: J, valorVenda: venda });
    return {
      venda,
      lucroAvista: a.resultadoLiquido,
      margemAvista: venda > 0 ? (a.resultadoLiquido / venda) * 100 : 0,
      lucroFinanciado: b.resultadoLiquido,
    };
  };
  const sem = linha(Number(base) || 0);
  const com = linha((Number(base) || 0) - d);
  return { desconto: d, sem, com, impactoLucro: com.lucroAvista - sem.lucroAvista };
}

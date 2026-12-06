import { describe, it, expect } from "vitest";
import { valorDesconto, cenarioDesconto } from "../src/lib/descontos";

describe("desconto em R$ e em %", () => {
  it("em R$ usa o valor informado", () => {
    expect(valorDesconto({ base: 50000, modo: "valor", valor: 1000 })).toBe(1000);
  });
  it("em % usa a porcentagem da base", () => {
    expect(valorDesconto({ base: 50000, modo: "pct", valor: 2 })).toBe(1000);
  });
  it("nunca passa do preço da base", () => {
    expect(valorDesconto({ base: 1000, modo: "valor", valor: 5000 })).toBe(1000);
  });
});

describe("impacto do desconto no lucro", () => {
  it("o lucro cai exatamente o valor do desconto (venda pela FIPE)", () => {
    const c = cenarioDesconto({ fipe: 54060, compra: 46000, custos: 600, juros: 0, base: 54060, modo: "valor", valor: 1500 });
    expect(c.desconto).toBe(1500);
    expect(c.com.venda).toBeCloseTo(54060 - 1500, 2);
    expect(c.impactoLucro).toBeCloseTo(-1500, 2);
  });
  it("o financiamento não muda com o desconto", () => {
    const c = cenarioDesconto({ fipe: 54060, compra: 46000, custos: 0, juros: 900, base: 57900, modo: "pct", valor: 3 });
    expect(c.com.lucroFinanciado - c.sem.lucroFinanciado).toBeCloseTo(c.impactoLucro, 2);
  });
});

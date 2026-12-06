import { describe, it, expect } from "vitest";
import { recalcularFinanciamento } from "../src/lib/recalcFinanciamento";

const fin = { valor_financiado: 45000, taxa_juros_percentual: 3.9, quantidade_parcelas: 12, sistema_amortizacao: "price" };

describe("recalculo do financiamento quando a compra muda", () => {
  it("mantém a entrada e recalcula o valor financiado pela nova compra", () => {
    const r = recalcularFinanciamento({ fin, compraAntiga: 50000, compraNova: 60000 });
    expect(r.entrada).toBeCloseTo(5000, 2);
    expect(r.pv).toBeCloseTo(55000, 2);
  });
  it("juros total = soma dos juros das parcelas e aumenta com o valor financiado", () => {
    const menor = recalcularFinanciamento({ fin, compraAntiga: 50000, compraNova: 50000 });
    const maior = recalcularFinanciamento({ fin, compraAntiga: 50000, compraNova: 60000 });
    expect(maior.totalJuros).toBeGreaterThan(menor.totalJuros);
    expect(maior.rows.length).toBe(12);
    expect(maior.totalJuros).toBeCloseTo(maior.rows.reduce((s, r) => s + r.juros, 0), 2);
  });
  it("sistema SAC usa o cálculo SAC", () => {
    const r = recalcularFinanciamento({ fin: { ...fin, sistema_amortizacao: "sac" }, compraAntiga: 50000, compraNova: 60000 });
    expect(r.sistema).toBe("sac");
    expect(r.rows[0].parcela).toBeGreaterThan(r.rows[r.rows.length - 1].parcela);
  });
  it("sem valor financiado positivo não recalcula", () => {
    expect(recalcularFinanciamento({ fin: { ...fin, valor_financiado: 50000 }, compraAntiga: 50000, compraNova: 0 })).toBeNull();
  });
});

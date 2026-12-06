import { describe, it, expect } from "vitest";
import { recalcularFinanciamento } from "../src/lib/recalcFinanciamento";

const base = { valor_financiado: 43700, taxa_juros_percentual: 3.9, quantidade_parcelas: 1, sistema_amortizacao: "price", entrada: null };

describe("valor financiado acompanha o valor de compra", () => {
  it("sem entrada: valor financiado = valor de compra (43700 -> 43700)", () => {
    const r = recalcularFinanciamento({ fin: base, compraNova: 43700 });
    expect(r.pv).toBe(43700);
    expect(r.entrada).toBe(0);
  });
  it("juros e parcela saem do valor financiado: 1 parcela a 3,9%", () => {
    const r = recalcularFinanciamento({ fin: base, compraNova: 43700 });
    expect(r.totalJuros).toBeCloseTo(1704.3, 2);
    expect(r.valorParcela).toBeCloseTo(45404.3, 2);
  });
  it("alterar a compra altera o financiado na mesma proporção", () => {
    const r = recalcularFinanciamento({ fin: base, compraNova: 45000 });
    expect(r.pv).toBe(45000);
  });
  it("entrada registrada é descontada do valor de compra", () => {
    const r = recalcularFinanciamento({ fin: { ...base, entrada: 5000 }, compraNova: 50000 });
    expect(r.pv).toBe(45000);
  });
  it("SAC usa o cálculo SAC", () => {
    const r = recalcularFinanciamento({ fin: { ...base, quantidade_parcelas: 12, sistema_amortizacao: "sac" }, compraNova: 43700 });
    expect(r.sistema).toBe("sac");
    expect(r.rows[0].parcela).toBeGreaterThan(r.rows[r.rows.length - 1].parcela);
  });
});

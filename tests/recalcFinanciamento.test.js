import { describe, it, expect } from "vitest";
import { recalcularFinanciamento } from "../src/lib/recalcFinanciamento";

const base = { valor_financiado: 45000, taxa_juros_percentual: 3.9, quantidade_parcelas: 12, sistema_amortizacao: "price" };

describe("recalculo do financiamento quando a compra muda", () => {
  it("usa a entrada guardada quando existe", () => {
    const r = recalcularFinanciamento({ fin: { ...base, entrada: 5000 }, compraAntiga: 50000, compraNova: 60000 });
    expect(r.entrada).toBe(5000);
    expect(r.pv).toBe(55000);
  });
  it("deduz a entrada da compra antiga quando não há entrada guardada", () => {
    const r = recalcularFinanciamento({ fin: base, compraAntiga: 50000, compraNova: 60000 });
    expect(r.entrada).toBeCloseTo(5000, 2);
    expect(r.pv).toBeCloseTo(55000, 2);
  });
  it("compra antiga incompatível (menor que o financiado) não recalcula: pede a entrada", () => {
    const r = recalcularFinanciamento({ fin: base, compraAntiga: 46, compraNova: 50000 });
    expect(r.erro).toMatch(/entrada/i);
  });
  it("juros total = soma das parcelas e cresce com o valor financiado", () => {
    const a = recalcularFinanciamento({ fin: { ...base, entrada: 5000 }, compraAntiga: 50000, compraNova: 50000 });
    const b = recalcularFinanciamento({ fin: { ...base, entrada: 5000 }, compraAntiga: 50000, compraNova: 60000 });
    expect(b.totalJuros).toBeGreaterThan(a.totalJuros);
    expect(b.totalJuros).toBeCloseTo(b.rows.reduce((s, r) => s + r.juros, 0), 2);
  });
  it("SAC usa o cálculo SAC", () => {
    const r = recalcularFinanciamento({ fin: { ...base, sistema_amortizacao: "sac", entrada: 5000 }, compraAntiga: 50000, compraNova: 60000 });
    expect(r.sistema).toBe("sac");
    expect(r.rows[0].parcela).toBeGreaterThan(r.rows[r.rows.length - 1].parcela);
  });
});

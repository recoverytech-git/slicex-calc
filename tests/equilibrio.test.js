import { describe, it, expect } from "vitest";
import { pontoEquilibrio } from "../src/lib/equilibrio";

describe("ponto de equilíbrio por prazo", () => {
  it("1 parcela: juros cresce pelo diário (juros do mês ÷ 30 × dias)", () => {
    const rows = pontoEquilibrio({ compra: 46000, custos: 600, jm: 1677, parcelas: 1 });
    expect(rows.find((r) => r.prazo === 30).juros).toBeCloseTo(1677, 2);
    expect(rows.find((r) => r.prazo === 60).juros).toBeCloseTo(3354, 2);
    expect(rows.find((r) => r.prazo === 30).minimo).toBeCloseTo(46000 + 600 + 1677, 2);
  });
  it("mais de 1 parcela: juros do contrato em todos os prazos", () => {
    const rows = pontoEquilibrio({ compra: 40000, jm: 900, parcelas: 12 });
    expect(rows.every((r) => r.juros === 900)).toBe(true);
  });
  it("sem financiamento: sem juros", () => {
    const rows = pontoEquilibrio({ compra: 40000, custos: 500, jm: 0, parcelas: null });
    expect(rows.every((r) => r.juros === 0 && r.minimo === 40500)).toBe(true);
  });
  it("folga sobre o pretendido aparece quando há pretendido", () => {
    const rows = pontoEquilibrio({ compra: 40000, pretendido: 45000, jm: 0, parcelas: null });
    expect(rows[0].folgaPretendido).toBe(5000);
  });
});

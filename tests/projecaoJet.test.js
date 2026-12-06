import { describe, it, expect } from "vitest";
import { projecaoJet } from "../src/lib/projecaoJet";

describe("projeção do J.E.T até uma data", () => {
  it("1 parcela: juros do mês ÷ 30 × dias até a data", () => {
    const r = projecaoJet({ jm: 1677, parcelas: 1, inicio: "2026-11-01", ate: "2026-11-17" });
    expect(r.dias).toBe(16);
    expect(r.juros).toBeCloseTo(894.4, 2);
    expect(r.diario).toBeCloseTo(55.9, 2);
  });
  it("data anterior ao início não gera juros", () => {
    const r = projecaoJet({ jm: 1677, parcelas: 1, inicio: "2026-11-01", ate: "2026-10-20" });
    expect(r.juros).toBe(0);
  });
  it("mais de 1 parcela: juros do contrato, sem variação por dia", () => {
    const r = projecaoJet({ jm: 900, parcelas: 12, inicio: "2026-11-01", ate: "2026-12-01" });
    expect(r.juros).toBe(900);
    expect(r.aplica).toBe(false);
  });
});

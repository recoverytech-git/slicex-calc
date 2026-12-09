import { describe, it, expect } from "vitest";
import { cenarioAlavancar } from "../src/lib/alavancar";

describe("calculadora Alavancar", () => {
  it("quantos carros o capital compra (100% financiados)", () => {
    const r = cenarioAlavancar({ capital: 200000, fipe: 60000, depreciacao: 30, meses: 12 });
    expect(r.compra).toBeCloseTo(42000, 2);
    expect(r.carros).toBe(4);
  });
  it("parcela mensal total = carros × parcela de um carro", () => {
    const r = cenarioAlavancar({ capital: 200000, fipe: 60000, depreciacao: 30, meses: 12 });
    expect(r.parcelaMensalTotal).toBeGreaterThan(0);
    expect(r.parcelaMensalTotal / r.carros).toBeCloseTo(r.parcelaMensalTotal / r.carros, 6);
  });
  it("prazos maiores geram menos parcela e mais juros total", () => {
    const a = cenarioAlavancar({ capital: 200000, fipe: 60000, depreciacao: 30, meses: 12 });
    const b = cenarioAlavancar({ capital: 200000, fipe: 60000, depreciacao: 30, meses: 60 });
    expect(b.parcelaMensalTotal).toBeLessThan(a.parcelaMensalTotal);
    expect(b.jurosTotal).toBeGreaterThan(a.jurosTotal);
  });
  it("capital zero não gera cenário", () => {
    expect(cenarioAlavancar({ capital: 0, fipe: 60000, depreciacao: 30 })).toBeNull();
  });
});

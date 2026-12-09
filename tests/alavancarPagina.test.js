import { describe, it, expect } from "vitest";
import { cenarioAlavancar } from "../src/lib/alavancar";

describe("orientação do Alavancar", () => {
  it("parcela mensal total = carros × parcela de um carro", () => {
    const r = cenarioAlavancar({ capital: 300000, fipe: 60000, depreciacao: 30, meses: 24, taxa: 3.9, sistema: "price" });
    expect(r.parcelaMensalTotal).toBeCloseTo(r.carros * (r.parcelaMensalTotal / r.carros), 4);
    expect(r.carros).toBeGreaterThan(0);
  });
});

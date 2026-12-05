import { describe, it, expect } from "vitest";
import { jurosContratoNoCapital, jurosAcumuladoVeiculo } from "../src/lib/juros";

describe("juros no capital", () => {
  it("1 parcela: contrato nao entra no capital (o acumulado diario substitui)", () => {
    expect(jurosContratoNoCapital({ total_juros: 1677, quantidade_parcelas: 1 })).toBe(0);
  });
  it("mais de 1 parcela: juros do contrato entra", () => {
    expect(jurosContratoNoCapital({ total_juros: 900, quantidade_parcelas: 12 })).toBe(900);
  });
  it("acumulado: 16 dias = 1677/30 x 16 = 894,40", () => {
    const aq = "2026-11-01";
    const fim = new Date("2026-11-17T12:00:00");
    expect(jurosAcumuladoVeiculo({ jm: 1677, parcelas: 1, inicio: aq, fim })).toBeCloseTo(894.4, 2);
  });
  it("acumulado: 45 dias = 1677/30 x 45 = 2515,50", () => {
    const aq = "2026-11-01";
    const fim = new Date("2026-12-16T12:00:00");
    expect(jurosAcumuladoVeiculo({ jm: 1677, parcelas: 1, inicio: aq, fim })).toBeCloseTo(2515.5, 2);
  });
  it("mais de 1 parcela: retorna o contrato", () => {
    expect(jurosAcumuladoVeiculo({ jm: 900, parcelas: 6, inicio: "2026-11-01" })).toBe(900);
  });
});

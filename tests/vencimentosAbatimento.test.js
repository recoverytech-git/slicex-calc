import { describe, it, expect } from "vitest";
import { coberturaDual } from "../src/lib/vencimentos";

const vendido = { id: "v", placa: "SYR3I04", status: "vendido", fipe: 60000, compra: 50000, pretendido: 62000, juros_hoje: 500 };
const ativo = { id: "a", placa: "QQO2E46", status: "disponivel", fipe: 52000, compra: 43700, pretendido: 55900, juros_hoje: 894.4 };

describe("abatimento na venda", () => {
  it("vencimento depois da venda vira abatido (sai da lacuna)", () => {
    const r = coberturaDual([vendido], [{ id: "v", placa: "SYR3I04", vencimento: "2027-03-10", juros: 800, venda: "2027-02-20" }], ["2027-03"], "2026-12-09");
    expect(r[0].abatido).toBe(800);
    expect(r[0].juros).toBe(0);
    expect(r[0].placasAbat).toEqual(["SYR3I04"]);
  });
  it("veículo vendido não entra na margem do estoque", () => {
    const r = coberturaDual([vendido, ativo], [
      { id: "v", placa: "SYR3I04", vencimento: "2027-03-10", juros: 800, venda: "2027-03-20" },
      { id: "a", placa: "QQO2E46", vencimento: "2027-03-10", juros: 1677 },
    ], ["2027-03"], "2026-12-09");
    expect(r[0].juros).toBe(1677);
    expect(r[0].margemPret).toBeCloseTo(55900 - 43700 - 894.4, 2);
  });
  it("mês futuro sem vencimento aparece zerado", () => {
    const r = coberturaDual([ativo], [], ["2027-05"], "2026-12-09");
    expect(r[0].juros).toBe(0);
    expect(r[0].cobFipe).toBeNull();
  });
});

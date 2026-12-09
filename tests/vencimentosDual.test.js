import { describe, it, expect } from "vitest";
import { mesesJanela, coberturaDual, margemFipeReal, addMeses } from "../src/lib/vencimentos";

const hb = { id: "a", placa: "QQO2E46", fipe: 52000, compra: 43700, pretendido: 55900, juros_hoje: 894.4 };

describe("janela de meses", () => {
  it("vai no mínimo 6 meses à frente do mês atual", () => {
    const m = mesesJanela("2026-12-09", [], 6);
    expect(m[0]).toBe("2026-12");
    expect(m[m.length - 1]).toBe("2027-06");
    expect(m.length).toBe(7);
  });
  it("estende até o último vencimento (ex.: 60 parcelas)", () => {
    const m = mesesJanela("2026-12-09", [{ vencimento: "2031-11-10" }], 6);
    expect(m[m.length - 1]).toBe("2031-11");
  });
  it("soma meses corretamente na virada do ano", () => {
    expect(addMeses("2026-11", 3)).toBe("2027-02");
  });
});

describe("cobertura pelos dois valores", () => {
  it("margem FIPE usa a FIPE; margem pretendido usa o pretendido", () => {
    expect(margemFipeReal(hb)).toBeCloseTo(52000 - 43700 - 894.4, 2);
  });
  it("calcula cobertura e lacuna para FIPE e pretendido", () => {
    const venc = [{ id: "a", placa: "QQO2E46", vencimento: "2027-01-05", juros: 1677 }];
    const r = coberturaDual([hb], venc, ["2027-01"], "2026-12-09");
    expect(r[0].juros).toBe(1677);
    expect(r[0].lacunaFipe).toBeCloseTo(Math.max(0, 1677 - margemFipeReal(hb)), 2);
    expect(r[0].lacunaPret).toBeCloseTo(Math.max(0, 1677 - (55900 - 43700 - 894.4)), 2);
  });
  it("marca meses anteriores ao atual como vencidos", () => {
    const r = coberturaDual([hb], [], ["2026-11", "2026-12"], "2026-12-09");
    expect(r[0].vencido).toBe(true);
    expect(r[1].vencido).toBe(false);
  });
});

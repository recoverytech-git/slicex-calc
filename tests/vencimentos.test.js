import { describe, it, expect } from "vitest";
import { mesDe, margemRealFinal, coberturaPorMes } from "../src/lib/vencimentos";

const hb = { id: "a", placa: "QQO2E46", compra: 43700, pretendido: 55900, juros_hoje: 894.4 };
const fox = { id: "b", placa: "JIC7A46", compra: 20700, pretendido: 26000, juros_hoje: 0 };

describe("vencimentos do estoque", () => {
  it("mês do vencimento", () => { expect(mesDe("2027-03-01")).toBe("2027-03"); });
  it("margem real final = pretendido - compra - J.E.T", () => {
    expect(margemRealFinal(hb)).toBeCloseTo(55900 - 43700 - 894.4, 2);
  });
  it("agrupa por mês e calcula cobertura e lacuna", () => {
    const venc = [
      { id: "a", placa: "QQO2E46", vencimento: "2027-03-01", juros: 1677, parcela: 1 },
      { id: "b", placa: "JIC7A46", vencimento: "2027-03-15", juros: 807.3, parcela: 1 },
      { id: "b", placa: "JIC7A46", vencimento: "2027-04-10", juros: 0, parcela: 2 },
    ];
    const r = coberturaPorMes([hb, fox], venc);
    const mar = r.find((x) => x.mes === "2027-03");
    expect(mar.juros).toBeCloseTo(1677 + 807.3, 2);
    expect(mar.placas.sort()).toEqual(["JIC7A46", "QQO2E46"]);
    // o JIC7A46 tem 2 vencimentos: sua margem é dividida igualmente entre março e abril
    const margemMarco = margemRealFinal(hb) + margemRealFinal(fox) / 2;
    expect(mar.margem).toBeCloseTo(margemMarco, 2);
    expect(mar.cobertura).toBeCloseTo(margemMarco / (1677 + 807.3), 4);
    expect(mar.lacuna).toBeCloseTo(Math.max(0, 1677 + 807.3 - margemMarco), 2);
  });
  it("cobertura e ordenação por mês", () => {
    const r = coberturaPorMes([hb], [
      { id: "a", placa: "QQO2E46", vencimento: "2027-05-01", juros: 100, parcela: 1 },
      { id: "a", placa: "QQO2E46", vencimento: "2027-02-01", juros: 100, parcela: 1 },
    ]);
    expect(r.map((x) => x.mes)).toEqual(["2027-02", "2027-05"]);
  });
  it("veículo com várias parcelas divide a margem entre os meses", () => {
    const r = coberturaPorMes([hb], [
      { id: "a", placa: "QQO2E46", vencimento: "2027-02-01", juros: 10, parcela: 1 },
      { id: "a", placa: "QQO2E46", vencimento: "2027-03-01", juros: 10, parcela: 2 },
    ]);
    expect(r[0].margem).toBeCloseTo(margemRealFinal(hb) / 2, 2);
  });
});

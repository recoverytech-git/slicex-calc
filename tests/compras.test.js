import { describe, it, expect } from "vitest";
import { datasCompraDoMes, vencimentoDe, compraFuturaCalc, carrosNecessarios, faixaFipe, distribuirCompras, ultimoDiaMes } from "../src/lib/compras";

describe("datas de compra", () => {
  it("compras em 1, 15 e último dia do mês", () => {
    expect(datasCompraDoMes(2027, 3)).toEqual(["2027-03-01", "2027-03-15", "2027-03-31"]);
  });
  it("dia 30 em fevereiro cai no último dia (não bissexto)", () => {
    expect(ultimoDiaMes(2027, 2)).toBe(28);
    expect(datasCompraDoMes(2027, 2)[2]).toBe("2027-02-28");
  });
  it("vencimento é 30 dias após a compra", () => {
    expect(vencimentoDe("2027-02-01")).toBe("2027-03-03");
    expect(vencimentoDe("2026-12-10")).toBe("2027-01-09");
  });
});

describe("compra futura", () => {
  it("compra = FIPE × (1 - depreciação)", () => {
    expect(compraFuturaCalc({ fipe: 60000, depreciacao: 30 }).compra).toBeCloseTo(42000, 2);
  });
  it("juros do mês = 3,9% da compra; J.E.T no horizonte = juros do mês ÷ 30 × dias", () => {
    const r = compraFuturaCalc({ fipe: 60000, depreciacao: 30, horizonte: 60 });
    expect(r.jurosMes).toBeCloseTo(42000 * 0.039, 2);
    expect(r.jetHorizonte).toBeCloseTo((42000 * 0.039 / 30) * 60, 2);
  });
  it("margem na FIPE e pretendido (FIPE + acréscimo)", () => {
    const r = compraFuturaCalc({ fipe: 60000, depreciacao: 20, acimaFipe: 4000, horizonte: 30 });
    expect(r.pretendido).toBe(64000);
    expect(r.margemFipe).toBeCloseTo(60000 - 48000 - 48000 * 0.039, 2);
    expect(r.margemPretendido).toBeCloseTo(64000 - 48000 - 48000 * 0.039, 2);
  });
  it("margem cresce com a FIPE (faixa de teto)", () => {
    const a = compraFuturaCalc({ fipe: 55000, depreciacao: 30 }).margemFipe;
    const b = compraFuturaCalc({ fipe: 80000, depreciacao: 30 }).margemFipe;
    expect(b).toBeGreaterThan(a);
  });
});

describe("carros necessários e faixa", () => {
  it("arredonda para cima", () => {
    expect(carrosNecessarios(10000, 3000)).toBe(4);
    expect(carrosNecessarios(0, 3000)).toBe(0);
  });
  it("margem zero não cobre", () => {
    expect(carrosNecessarios(1000, 0)).toBeNull();
  });
  it("faixa de FIPE de passo em passo, com o teto", () => {
    expect(faixaFipe(50000, 80000, 10000)).toEqual([50000, 60000, 70000, 80000]);
    expect(faixaFipe(50000, 74000, 10000)).toEqual([50000, 60000, 70000, 74000]);
  });
  it("distribui carros entre as datas", () => {
    expect(distribuirCompras(4, ["a", "b", "c"])).toEqual([{ data: "a", carros: 2 }, { data: "b", carros: 1 }, { data: "c", carros: 1 }]);
  });
});

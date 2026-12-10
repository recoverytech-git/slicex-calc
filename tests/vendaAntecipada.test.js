import { describe, it, expect } from "vitest";
import { cenarioAlavancar, vendaAntecipada } from "../src/lib/alavancar";

const cen = cenarioAlavancar({ capital: 672000, fipe: 60000, depreciacao: 30, acima: 0, taxa: 3.9, meses: 36 });

describe("venda antecipada", () => {
  it("juros até a venda = compra × taxa ÷ 30 × dias", () => {
    const v = vendaAntecipada(cen, 3.9, [30]);
    expect(v[0].jurosCarro).toBeCloseTo(42000 * 0.039, 2);
  });
  it("quanto mais cedo vende, maior a margem líquida por carro", () => {
    const v = vendaAntecipada(cen, 3.9, [15, 30, 45, 60]);
    expect(v[0].margemLiqCarro).toBeGreaterThan(v[1].margemLiqCarro);
    expect(v[3].margemLiqCarro).toBeLessThan(v[1].margemLiqCarro);
  });
  it("carros por mês = parcela ÷ margem líquida por carro, arredondado para cima", () => {
    const v = vendaAntecipada(cen, 3.9, [30]);
    expect(v[0].carrosPorMes).toBe(Math.ceil(cen.parcelaInicial / v[0].margemLiqCarro));
  });
  it("sem cenário não há resultado", () => {
    expect(vendaAntecipada(null)).toEqual([]);
  });
});

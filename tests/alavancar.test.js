import { describe, it, expect } from "vitest";
import { cenarioAlavancar, carrosPorFaixa } from "../src/lib/alavancar";

describe("Alavancar: capital integral", () => {
  it("672.000 financiados: 16 carros e margem bruta de 288.000 (18.000 por carro)", () => {
    const r = cenarioAlavancar({ capital: 672000, fipe: 60000, depreciacao: 30, acima: 0, taxa: 3.9, meses: 36 });
    expect(r.carros).toBe(16);
    expect(r.margemBrutaCarro).toBeCloseTo(18000, 2);
    expect(r.margemBrutaTotal).toBeCloseTo(288000, 2);
  });
  it("parcela de 672.000 em 36x a 3,9% ≈ 35.049,40", () => {
    const r = cenarioAlavancar({ capital: 672000, fipe: 60000, depreciacao: 30, taxa: 3.9, meses: 36 });
    expect(r.parcelaInicial).toBeGreaterThan(35040);
    expect(r.parcelaInicial).toBeLessThan(35060);
  });
  it("705.000 usa o capital inteiro: sobra o saldo que não fecha um carro", () => {
    const r = cenarioAlavancar({ capital: 705000, fipe: 60000, depreciacao: 30, taxa: 3.9, meses: 36 });
    expect(r.carros).toBe(16);
    expect(r.saldoNaoAlocado).toBeCloseTo(705000 - 16 * 42000, 2);
    expect(r.rows.reduce((s, x) => s + x.juros, 0)).toBeCloseTo(r.jurosTotal, 2);
  });
  it("carros por mês para pagar a parcela = parcela ÷ margem de um carro (arredonda para cima)", () => {
    const r = cenarioAlavancar({ capital: 672000, fipe: 60000, depreciacao: 30, taxa: 3.9, meses: 36 });
    expect(r.carrosPorMes).toBe(Math.ceil(r.parcelaInicial / 18000));
  });
  it("a margem bruta não cobre o juros total de um financiamento longo", () => {
    const r = cenarioAlavancar({ capital: 672000, fipe: 60000, depreciacao: 30, taxa: 3.9, meses: 36 });
    expect(r.cobreJuros).toBe(false);
    expect(r.margemLiquida).toBeLessThan(0);
  });
  it("faixa de FIPE mostra quantos carros o mesmo capital compra", () => {
    const f = carrosPorFaixa(705000, 30000, 60000, 15000, 30);
    expect(f.map((x) => x.fipe)).toEqual([30000, 45000, 60000]);
    expect(f[2].inteiros).toBe(16);
    expect(f[0].inteiros).toBeGreaterThan(f[2].inteiros);
  });
  it("capital zero não gera cenário", () => {
    expect(cenarioAlavancar({ capital: 0, fipe: 60000, depreciacao: 30 })).toBeNull();
  });
});

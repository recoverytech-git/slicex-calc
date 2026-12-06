import { describe, it, expect } from "vitest";
import { jetEm, capitalEm, resumoCarteira } from "../src/lib/jetCapital";

const hb = { compra: 43700, custos: 0, parcelas: 1, diario: 55.9, dias: 16, juros_hoje: 894.4, fipe: 52000, pretendido: 55900 };

describe("J.E.T sobre o capital", () => {
  it("1 parcela: J.E.T em P = diário × (dias + P)", () => {
    expect(jetEm(hb, 0)).toBeCloseTo(894.4, 2);
    expect(jetEm(hb, 30)).toBeCloseTo(55.9 * 46, 2);
  });
  it("capital real = compra + custos + J.E.T no período", () => {
    expect(capitalEm({ ...hb, custos: 500 }, 15)).toBeCloseTo(43700 + 500 + 55.9 * 31, 2);
  });
  it("mais de 1 parcela: juros do contrato fixo em qualquer período", () => {
    const c = { ...hb, parcelas: 12, diario: 0, juros_hoje: 900 };
    expect(jetEm(c, 15)).toBe(900);
    expect(jetEm(c, 360)).toBe(900);
  });
});

describe("resumo da carteira por período", () => {
  it("cobertura = margem bruta ÷ J.E.T do período", () => {
    const r = resumoCarteira([hb], [30]);
    expect(r[0].margemBruta).toBeCloseTo(55900 - 43700, 2);
    expect(r[0].cobertura).toBeCloseTo((55900 - 43700) / (55.9 * 46), 4);
  });
  it("margem necessária por veículo = J.E.T ÷ veículos (carteira + adicionais)", () => {
    const r = resumoCarteira([hb], [30], { adicionais: 2 });
    expect(r[0].N).toBe(3);
    expect(r[0].margemNecessaria).toBeCloseTo((55.9 * 46) / 3, 2);
  });
  it("veículos para cobrir J.E.T com margem desejada (arredonda para cima)", () => {
    const r = resumoCarteira([hb], [30], { margemDesejada: 2000 });
    expect(r[0].veiculosParaCobrir).toBe(Math.ceil((55.9 * 46) / 2000));
  });
  it("uma linha por período", () => {
    expect(resumoCarteira([hb]).length).toBe(7);
  });
});

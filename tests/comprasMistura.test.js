import { describe, it, expect } from "vitest";
import { planoMinimoCarros, compraFuturaCalc } from "../src/lib/compras";
import { jetEm } from "../src/lib/jetCapital";

describe("mistura de depreciações", () => {
  it("encontra o mínimo de carros que cobre a lacuna", () => {
    const p = planoMinimoCarros(10000, { m30: 4000, m20: 3000, m15: 2000 });
    expect(p.total).toBe(3);
    expect(p.cobertura).toBeGreaterThanOrEqual(10000);
  });
  it("sem lacuna não precisa de carros", () => {
    expect(planoMinimoCarros(0, { m30: 4000, m20: 3000, m15: 2000 }).total).toBe(0);
  });
  it("margem não positiva não entra no plano", () => {
    const p = planoMinimoCarros(5000, { m30: -100, m20: 0, m15: 2000 });
    expect(p.a).toBe(0);
    expect(p.b).toBe(0);
    expect(p.c).toBeGreaterThan(0);
  });
});

describe("equalização com o J.E.T", () => {
  it("o J.E.T da compra futura é o mesmo J.E.T da função jetEm", () => {
    const r = compraFuturaCalc({ fipe: 60000, depreciacao: 30, horizonte: 90 });
    const compra = 60000 * 0.7;
    const direto = jetEm({ parcelas: 1, diario: (compra * 0.039) / 30, dias: 0 }, 90);
    expect(r.jetHorizonte).toBeCloseTo(direto, 6);
  });
});

import { describe, it, expect } from "vitest";
import { numeroBR } from "../src/lib/numeroBR";

describe("conversão de valores digitados", () => {
  it("milhar sem decimais: 46.000 vira 46000 (não 46)", () => { expect(numeroBR("46.000")).toBe(46000); });
  it("milhão: 1.234.567 vira 1234567", () => { expect(numeroBR("1.234.567")).toBe(1234567); });
  it("formato brasileiro com centavos", () => { expect(numeroBR("R$ 1.234,56")).toBeCloseTo(1234.56, 2); });
  it("decimal com ponto (não é milhar)", () => { expect(numeroBR("1234.56")).toBeCloseTo(1234.56, 2); });
  it("inteiro simples e número", () => { expect(numeroBR("1234")).toBe(1234); expect(numeroBR(55000)).toBe(55000); });
  it("vazio vira null", () => { expect(numeroBR("")).toBeNull(); expect(numeroBR(null)).toBeNull(); });
});

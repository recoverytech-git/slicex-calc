import { describe, it, expect } from "vitest";
import { alocarPagamentos, coberturaDual } from "../src/lib/vencimentos";

const v1 = { id: "a", placa: "QQO2E46", status: "disponivel", fipe: 52000, compra: 43700, pretendido: 55900, juros_hoje: 0, juros_pago: 500 };

describe("pagamentos abatem dentro de cada veículo (do mais antigo)", () => {
  it("o pagamento cobre o vencimento mais antigo primeiro", () => {
    const itens = alocarPagamentos([
      { id: "a", placa: "QQO2E46", vencimento: "2027-01-10", juros: 800 },
      { id: "a", placa: "QQO2E46", vencimento: "2027-02-10", juros: 800 },
    ], [v1]);
    const jan = itens.find((x) => x.vencimento === "2027-01-10");
    const fev = itens.find((x) => x.vencimento === "2027-02-10");
    expect(jan.pago).toBe(500);
    expect(jan.aberto).toBe(300);
    expect(fev.pago).toBe(0);
    expect(fev.aberto).toBe(800);
  });
  it("pagamento não é repartido entre veículos diferentes", () => {
    const outro = { id: "b", placa: "JIC7A46", status: "disponivel", juros_pago: 0 };
    const itens = alocarPagamentos([
      { id: "a", placa: "QQO2E46", vencimento: "2027-01-10", juros: 800 },
      { id: "b", placa: "JIC7A46", vencimento: "2027-01-10", juros: 800 },
    ], [v1, outro]);
    expect(itens.find((x) => x.id === "b").pago).toBe(0);
  });
  it("a tabela mensal mostra juros, pago e em aberto", () => {
    const r = coberturaDual([v1], [
      { id: "a", placa: "QQO2E46", vencimento: "2027-01-10", juros: 800 },
      { id: "a", placa: "QQO2E46", vencimento: "2027-02-10", juros: 800 },
    ], ["2027-01", "2027-02"], "2026-12-09");
    expect(r[0].juros).toBe(800);
    expect(r[0].pago).toBe(500);
    expect(r[0].aberto).toBe(300);
    expect(r[1].aberto).toBe(800);
  });
});

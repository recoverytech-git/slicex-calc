import { describe, it, expect } from "vitest";
import { cabecalhosLoja, setLojaAtiva, getLojaAtiva, LOJA_TODAS } from "../src/lib/loja";

describe("seleção de loja", () => {
  it("sem loja escolhida não envia cabeçalho", () => {
    expect(cabecalhosLoja(null)).toEqual({});
    expect(cabecalhosLoja("")).toEqual({});
  });
  it("com loja escolhida envia o id no cabeçalho x-loja-id", () => {
    expect(cabecalhosLoja("8c1f0e2a-1111-4222-8333-444455556666")).toEqual({ "x-loja-id": "8c1f0e2a-1111-4222-8333-444455556666" });
  });
  it("\"Todas as lojas\" envia o marcador 'todas' para o banco", () => {
    expect(cabecalhosLoja(LOJA_TODAS)).toEqual({ "x-loja-id": "todas" });
  });
  it("guarda e limpa a loja escolhida", () => {
    setLojaAtiva("abc");
    expect(getLojaAtiva()).toBe("abc");
    setLojaAtiva(null);
    expect(getLojaAtiva()).toBeNull();
  });
});

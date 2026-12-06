import { describe, it, expect } from "vitest";
import { podeVerComMapa } from "../src/lib/permissoes";

describe("regra de visualização por permissão", () => {
  it("administrador e lojista veem tudo, mesmo sem registro", () => {
    expect(podeVerComMapa("admin_master", {}, "ver_valores_financeiros")).toBe(true);
    expect(podeVerComMapa("proprietario", { ver_valores_financeiros: false }, "ver_valores_financeiros")).toBe(true);
  });
  it("gerente sem caixa marcada não vê valores financeiros", () => {
    expect(podeVerComMapa("gerente", {}, "ver_valores_financeiros")).toBe(false);
  });
  it("gerente com caixa marcada vê valores financeiros", () => {
    expect(podeVerComMapa("gerente", { ver_valores_financeiros: true }, "ver_valores_financeiros")).toBe(true);
  });
  it("alerta de veículo parado vem ativo por padrão", () => {
    expect(podeVerComMapa("vendedor", {}, "ver_veiculo_parado")).toBe(true);
    expect(podeVerComMapa("vendedor", { ver_veiculo_parado: false }, "ver_veiculo_parado")).toBe(false);
  });
});

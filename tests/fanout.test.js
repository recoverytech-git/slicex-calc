import { describe, it, expect } from "vitest";
import { classificar, mesclar, nomeRpc } from "../src/lib/fanout";

describe("classificação das requisições no modo Todas as lojas", () => {
  it("lê o nome da RPC", () => {
    expect(nomeRpc("https://x.supabase.co/rest/v1/rpc/vencimentos_estoque")).toBe("vencimentos_estoque");
  });
  it("leitura de tabela ou view é feita em todas as lojas", () => {
    expect(classificar({ url: "https://x/rest/v1/veiculos?select=*", metodo: "GET" })).toBe("fanout");
  });
  it("cadastro e alteração são bloqueados", () => {
    expect(classificar({ url: "https://x/rest/v1/veiculos", metodo: "POST" })).toBe("bloquear");
    expect(classificar({ url: "https://x/rest/v1/veiculos?id=eq.1", metodo: "PATCH" })).toBe("bloquear");
  });
  it("RPC de leitura conhecida é feita em todas as lojas; RPC de escrita é bloqueada", () => {
    expect(classificar({ url: "https://x/rest/v1/rpc/jet_sobre_capital", metodo: "POST" })).toBe("fanout");
    expect(classificar({ url: "https://x/rest/v1/rpc/cadastrar_veiculo", metodo: "POST" })).toBe("bloquear");
  });
  it("RPC global passa direto", () => {
    expect(classificar({ url: "https://x/rest/v1/rpc/listar_lojas", metodo: "POST" })).toBe("direta");
  });
});

describe("soma das lojas", () => {
  it("listas são juntadas", () => {
    expect(mesclar([[{ id: 1 }], [{ id: 2 }, { id: 3 }]])).toHaveLength(3);
  });
  it("valores numéricos são somados", () => {
    expect(mesclar([{ compra: 100, veiculos: 1 }, { compra: 250, veiculos: 2 }])).toEqual({ compra: 350, veiculos: 3 });
  });
  it("percentuais e médias não são somados", () => {
    expect(mesclar([{ margem_pct: 20 }, { margem_pct: 30 }])).toEqual({ margem_pct: 20 });
  });
  it("texto e data ficam com o primeiro valor", () => {
    expect(mesclar([{ hoje: "2026-12-10" }, { hoje: "2026-12-10" }])).toEqual({ hoje: "2026-12-10" });
  });
  it("objetos com listas aninhadas são juntados por campo", () => {
    const r = mesclar([
      { hoje: "2026-12-10", veiculos: [{ id: 1 }], vencimentos: [{ id: 1 }] },
      { hoje: "2026-12-10", veiculos: [{ id: 2 }], vencimentos: [] },
    ]);
    expect(r.veiculos).toHaveLength(2);
    expect(r.vencimentos).toHaveLength(1);
    expect(r.hoje).toBe("2026-12-10");
  });
});

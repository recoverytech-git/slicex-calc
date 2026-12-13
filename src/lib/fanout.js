/**
 * "Todas as lojas": regras de leitura por loja e soma dos resultados.
 * - Leituras de tabelas e views: feitas em cada loja e juntadas (listas concatenadas).
 * - RPCs de leitura conhecidas: feitas em cada loja e somadas.
 * - Cadastros e alterações: bloqueados no modo "Todas as lojas".
 */
export const RPC_LEITURA_TODAS = new Set([
  "jet_sobre_capital",
  "vencimentos_estoque",
  "gerar_alertas_org",
]);

/** RPCs que já são globais ou não dependem da loja. Passam direto. */
export const RPC_DIRETAS = new Set([
  "listar_lojas",
  "diagnostico_loja",
  "resumo_todas_lojas",
  "meu_papel",
  "minha_organizacao",
]);

/** Campos que são percentuais ou médias: não se somam. Fica o primeiro valor. */
const NAO_SOMAR = /(pct|percent|media|%)/i;

export function nomeRpc(url) {
  const m = String(url).match(/\/rpc\/([a-z_0-9]+)/i);
  return m ? m[1] : null;
}

/** Decide como tratar a requisição no modo "Todas as lojas". */
export function classificar({ url, metodo }) {
  const rpc = nomeRpc(url);
  if (rpc) {
    if (RPC_DIRETAS.has(rpc)) return "direta";
    if (RPC_LEITURA_TODAS.has(rpc)) return "fanout";
    return "bloquear";
  }
  return metodo === "GET" || metodo === "HEAD" ? "fanout" : "bloquear";
}

/** Junta as respostas de cada loja em uma só. */
export function mesclar(valores, chave = "") {
  const v = valores.filter((x) => x !== undefined && x !== null);
  if (!v.length) return null;
  if (v.every(Array.isArray)) return v.flat();
  if (v.every((x) => typeof x === "object" && !Array.isArray(x))) {
    const out = {};
    new Set(v.flatMap((o) => Object.keys(o))).forEach((k) => {
      out[k] = mesclar(v.map((o) => o[k]), k);
    });
    return out;
  }
  if (v.every((x) => typeof x === "number")) {
    return NAO_SOMAR.test(chave) ? v[0] : v.reduce((a, b) => a + b, 0);
  }
  return v[0];
}

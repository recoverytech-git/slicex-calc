/**
 * Loja selecionada pelo administrador master. Fica na sessão do navegador.
 * Sem seleção (null), o sistema usa a própria loja do usuário.
 */
const CHAVE = "slicex.lojaAtiva";
let memoria = null;

export function getLojaAtiva() {
  try {
    if (typeof sessionStorage !== "undefined") return sessionStorage.getItem(CHAVE) || null;
  } catch { /* sessão indisponível: usa a memória */ }
  return memoria;
}

export function setLojaAtiva(id) {
  memoria = id || null;
  try {
    if (typeof sessionStorage !== "undefined") {
      if (id) sessionStorage.setItem(CHAVE, id);
      else sessionStorage.removeItem(CHAVE);
    }
  } catch { /* ignora */ }
}

/** Valor do seletor para "Todas as lojas". Não envia cabeçalho: a visão consolidada usa funções próprias. */
export const LOJA_TODAS = "todas";

/** Cabeçalhos enviados às requisições. Vale para uma loja específica e também para "todas" (o banco libera todas as lojas nesse caso). */
export function cabecalhosLoja(id) {
  return id ? { "x-loja-id": id } : {};
}

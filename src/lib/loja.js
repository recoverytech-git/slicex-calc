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

/** Cabeçalhos extras enviados às requisições: somente quando há loja escolhida. */
export function cabecalhosLoja(id) {
  return id ? { "x-loja-id": id } : {};
}

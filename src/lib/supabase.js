import { createClient } from "@supabase/supabase-js";
import { getLojaAtiva, cabecalhosLoja, LOJA_TODAS } from "./loja";
import { classificar, mesclar } from "./fanout";

// Credenciais vêm exclusivamente de variáveis de ambiente (Vercel / .env local).
// Nunca colocar valores reais neste arquivo nem no repositório.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigurado = Boolean(url && key);

const MSG_BLOQUEIO = "Para cadastrar ou alterar dados, escolha uma loja específica no seletor.";

function comLoja(init, id) {
  const h = new Headers(init.headers || {});
  Object.entries(cabecalhosLoja(id)).forEach(([k, v]) => h.set(k, v));
  return { ...init, headers: h };
}

function resposta(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });
}

/** Lista os ids de todas as lojas, sem passar pela própria regra de "Todas as lojas". */
async function listarIdsLojas(init) {
  const h = new Headers(init.headers || {});
  h.set("content-type", "application/json");
  h.delete("content-length");
  const r = await fetch(`${url}/rest/v1/rpc/listar_lojas`, { ...init, method: "POST", body: "{}", headers: h });
  if (!r.ok) return null;
  const lojas = await r.json();
  return (lojas || []).map((l) => l.id);
}

/** Requisições do cliente: em "Todas as lojas", leituras são feitas em cada loja e somadas. */
async function fetchComLoja(input, init = {}) {
  const loja = getLojaAtiva();
  if (loja !== LOJA_TODAS) return fetch(input, comLoja(init, loja));

  const u = typeof input === "string" ? input : input.url;
  const metodo = (init.method || "GET").toUpperCase();
  const tipo = classificar({ url: u, metodo });
  if (tipo === "direta") return fetch(input, comLoja(init, null));
  if (tipo === "bloquear") return resposta({ message: MSG_BLOQUEIO, code: "PGRST_LOJA", details: null, hint: null }, 400);

  const ids = await listarIdsLojas(init);
  if (!ids || !ids.length) return fetch(input, comLoja(init, null));

  const respostas = await Promise.all(ids.map(async (id) => {
    const r = await fetch(input, comLoja(init, id));
    return { ok: r.ok, status: r.status, json: r.ok ? await r.json().catch(() => null) : null, texto: r.ok ? null : await r.text() };
  }));

  const aceitaObjeto = /pgrst\.object/.test(new Headers(init.headers || {}).get("accept") || "");
  if (aceitaObjeto) {
    const ok = respostas.find((x) => x.ok);
    return ok ? resposta(ok.json) : new Response(respostas[0].texto, { status: respostas[0].status, headers: { "content-type": "application/json" } });
  }
  const falha = respostas.find((x) => !x.ok);
  if (falha) return new Response(falha.texto, { status: falha.status, headers: { "content-type": "application/json" } });
  return resposta(mesclar(respostas.map((x) => x.json)));
}

export const supabase = supabaseConfigurado
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true },
      global: { fetch: fetchComLoja },
    })
  : null;

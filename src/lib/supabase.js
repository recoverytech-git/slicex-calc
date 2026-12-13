import { createClient } from "@supabase/supabase-js";
import { getLojaAtiva, cabecalhosLoja } from "./loja";

// Credenciais vêm exclusivamente de variáveis de ambiente (Vercel / .env local).
// Nunca colocar valores reais neste arquivo nem no repositório.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigurado = Boolean(url && key);

export const supabase = supabaseConfigurado
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true },
      global: {
        fetch: (input, init = {}) => {
          const h = new Headers(init.headers || {});
          Object.entries(cabecalhosLoja(getLojaAtiva())).forEach(([k, v]) => h.set(k, v));
          return fetch(input, { ...init, headers: h });
        },
      },
    })
  : null;

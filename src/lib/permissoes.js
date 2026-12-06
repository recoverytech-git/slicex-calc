import { useEffect, useState } from "react";
import { supabase, supabaseConfigurado } from "./supabase";
import { useAuth } from "./auth";

/** Permissões que podem ser liberadas ao gerente e ao vendedor. */
export const PERMISSOES = [
  { chave: "ver_veiculo_parado", titulo: "Alerta de veículo parado", dica: "Recebe o aviso no sino quando um veículo passa do limite de dias.", grupo: "Operacional" },
  { chave: "ver_valores_financeiros", titulo: "Valores financeiros do estoque", dica: "Capital, lucro, margem e juros nos cards e relatórios.", grupo: "Financeiro" },
  { chave: "ver_juros_jet", titulo: "Alerta de J.E.T diário em alta", dica: "Recebe o aviso no sino quando o juros do dia passa do limite.", grupo: "Financeiro" },
  { chave: "ver_fechamento_mensal", titulo: "Fechamento mensal", dica: "Histórico de fechamentos na página Custos.", grupo: "Financeiro" },
  { chave: "ver_comparativo_meses", titulo: "Comparativo entre meses", dica: "Indicadores deste mês lado a lado com o anterior.", grupo: "Financeiro" },
  { chave: "ver_previsao_meta", titulo: "Previsão de meta", dica: "Em quantos meses a meta será atingida.", grupo: "Financeiro" },
  { chave: "ver_simulacao_desconto", titulo: "Simulação de desconto", dica: "Efeito do desconto no lucro e na margem antes de vender.", grupo: "Financeiro" },
  { chave: "ver_ponto_equilibrio", titulo: "Ponto de equilíbrio", dica: "Preço mínimo para não ter prejuízo, por prazo.", grupo: "Financeiro" },
  { chave: "ver_projecao_jet", titulo: "Projeção de J.E.T", dica: "Juros projetados até uma data escolhida.", grupo: "Financeiro" },
];

/** Lê as permissões de um usuário (chave -> ativo). Sem registro, usa o padrão. */
export async function lerPermissoes(usuarioId) {
  if (!supabaseConfigurado || !usuarioId) return {};
  const { data } = await supabase.from("permissoes_usuario").select("chave, ativo").eq("usuario_id", usuarioId);
  return Object.fromEntries((data ?? []).map((r) => [r.chave, !!r.ativo]));
}

/** Grava as permissões de um usuário (upsert por chave). */
export async function gravarPermissoes(usuarioId, mapa) {
  const linhas = PERMISSOES.map((p) => ({ usuario_id: usuarioId, chave: p.chave, ativo: !!mapa[p.chave] }));
  return supabase.from("permissoes_usuario").upsert(linhas, { onConflict: "usuario_id,chave" });
}

/** Regra de visualização. Administrador e lojista veem tudo. Demais perfis seguem a caixa; sem registro vale o padrão. */
export function podeVerComMapa(papel, mapa, chave) {
  if (["admin_master", "proprietario"].includes(papel)) return true;
  if (mapa && Object.prototype.hasOwnProperty.call(mapa, chave)) return !!mapa[chave];
  return chave === "ver_veiculo_parado";
}

/** Permissões do usuário logado. `carregado` indica se já leu o banco; `podeVer(chave)` aplica a regra. */
export function usePermissaoPropria() {
  const { perfil } = useAuth();
  const [mapa, setMapa] = useState(null);
  useEffect(() => {
    if (!perfil?.id) return;
    lerPermissoes(perfil.id).then(setMapa);
  }, [perfil?.id]);
  const papel = perfil?.papel;
  return {
    carregado: mapa !== null || ["admin_master", "proprietario"].includes(papel),
    podeVer: (chave) => podeVerComMapa(papel, mapa || {}, chave),
  };
}

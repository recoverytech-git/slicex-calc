import { supabase, supabaseConfigurado } from "./supabase";
import { MAX_FOTOS, validarArquivo, nomeSeguro } from "./fotos";

export const BUCKET_SIM = "simulacoes-fotos";

export const PAPEIS_CONSULTA = ["admin_master", "proprietario", "gerente"];
export const podeConsultarSimulacoes = (papel) => PAPEIS_CONSULTA.includes(papel);

/** Placa sem espaços e hífens, em maiúsculas. */
export const normalizarPlaca = (p) => String(p || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Aceita o padrão antigo (ABC1234) e o Mercosul (ABC1D23). */
export const placaValida = (p) => {
  const n = normalizarPlaca(p);
  return /^[A-Z]{3}[0-9]{4}$/.test(n) || /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(n);
};

/** Redução automática: fotos acima de 1 MB são redimensionadas (lado maior até 1600 px) e salvas em JPEG. */
export async function comprimirFoto(file, maxLado = 1600, qualidade = 0.8) {
  if (file.size <= 1024 * 1024) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = url; });
    const escala = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * escala);
    c.height = Math.round(img.naturalHeight * escala);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((resolve) => c.toBlob(resolve, "image/jpeg", qualidade));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Consulta a placa: devolve se já está no estoque e quantas simulações existem (sem dados do cliente). */
export async function verificarPlaca(placa) {
  if (!supabaseConfigurado) return { error: { message: "Banco não configurado." } };
  const { data, error } = await supabase.rpc("verificar_placa_simulacao", { p_placa: normalizarPlaca(placa) });
  return { data, error };
}

/** Salva a simulação. Só dados do veículo: placa, quilometragem, observações, fotos e a simulação. */
export async function salvarSimulacao({ perfil, placa, km, observacoes, dados, arquivos }) {
  if (!supabaseConfigurado) return { error: { message: "Banco não configurado." } };
  if (!perfil?.organizacao_id) return { error: { message: "Sua conta não está vinculada a uma organização." } };
  if (!placaValida(placa)) return { error: { message: "Informe uma placa válida (ABC1234 ou ABC1D23)." } };
  if (arquivos.length > MAX_FOTOS) return { error: { message: `Limite de ${MAX_FOTOS} fotos por simulação.` } };
  for (const f of arquivos) { const erro = validarArquivo(f); if (erro) return { error: { message: erro } }; }

  const org = perfil.organizacao_id;
  const id = crypto.randomUUID();
  const ins = await supabase.from("simulacoes_veiculo").insert({
    id, organizacao_id: org, placa: normalizarPlaca(placa), km: km || null,
    observacoes: observacoes?.trim() || null, dados, fotos: [], criado_por: perfil.id, criado_por_nome: perfil.nome ?? null,
  });
  if (ins.error) return { error: ins.error };

  const caminhos = [];
  for (let i = 0; i < arquivos.length; i++) {
    const file = await comprimirFoto(arquivos[i]);
    const caminho = `${org}/${id}/${Date.now()}-${i}-${nomeSeguro(file.name)}`;
    const up = await supabase.storage.from(BUCKET_SIM).upload(caminho, file, { contentType: file.type, upsert: false });
    if (up.error) {
      if (caminhos.length) await supabase.storage.from(BUCKET_SIM).remove(caminhos);
      await supabase.from("simulacoes_veiculo").delete().eq("id", id);
      return { error: up.error };
    }
    caminhos.push(caminho);
  }
  if (caminhos.length) {
    const upd = await supabase.from("simulacoes_veiculo").update({ fotos: caminhos }).eq("id", id);
    if (upd.error) return { error: upd.error };
  }
  return { id };
}

export async function listarSimulacoes({ placa = "" } = {}) {
  let q = supabase.from("simulacoes_veiculo").select("id, placa, km, observacoes, dados, fotos, criado_em, criado_por_nome").order("criado_em", { ascending: false }).limit(500);
  const p = normalizarPlaca(placa);
  if (p) q = q.ilike("placa", `%${p}%`);
  return q;
}

/** Links temporários (1 hora) das fotos, já que o bucket é privado. */
export async function urlsFotos(caminhos) {
  if (!caminhos?.length) return [];
  const { data } = await supabase.storage.from(BUCKET_SIM).createSignedUrls(caminhos, 3600);
  return (data ?? []).map((d) => d.signedUrl).filter(Boolean);
}

/** Exclusão: remove as fotos do armazenamento e depois o registro. */
export async function excluirSimulacao(sim) {
  if (sim.fotos?.length) {
    const r = await supabase.storage.from(BUCKET_SIM).remove(sim.fotos);
    if (r.error) return { error: r.error };
  }
  return supabase.from("simulacoes_veiculo").delete().eq("id", sim.id);
}

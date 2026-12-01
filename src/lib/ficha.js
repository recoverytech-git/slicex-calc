import { novoDocumento, cabecalho, secao, tabela, rodape, COR, mascararCpf } from "./relatorioPdf";
import { formatarCPF, formatarTelefone, soDigitos } from "./mascaras";

/** Estrutura da ficha financeira (fonte única para formulário, PDF, PNG e Excel). */
export const SECOES = [
  { titulo: "1. Dados pessoais", campos: [
    ["nome", "Nome completo"], ["mae", "Nome da mãe"], ["rg", "RG"], ["cpf", "CPF", "cpf"],
    ["nascimento", "Data de nascimento"], ["telefone", "Telefone / WhatsApp", "tel"], ["estado_civil", "Estado civil"],
    ["email", "E-mail"], ["cep", "CEP"], ["endereco", "Endereço residencial"], ["numero", "Nº"],
    ["complemento", "Complemento"], ["bairro", "Bairro"], ["cidade", "Cidade"], ["uf", "UF"],
    ["tempo_residencia", "Tempo de residência"],
    ["ref_pessoal_nome", "Referência pessoal - Nome"], ["ref_pessoal_tel", "Referência pessoal - Telefone / WhatsApp", "tel"],
    ["cnh", "Possui CNH", "bool"],
  ]},
  { titulo: "2. Dados financeiros e ocupacionais", campos: [
    ["empresa", "Nome da empresa"], ["admissao", "Data de admissão"], ["profissao", "Profissão"], ["regime", "Regime contratual"],
    ["cargo", "Cargo"], ["renda", "Renda", "money"], ["renda_adicional", "Renda adicional", "money"],
    ["contato_empresa", "Contato da empresa", "tel"], ["consulta_scr", "Autoriza consulta bancária (SCR / Bacen)", "bool"],
    ["ref_emp_nome", "Referência comercial - Nome"], ["ref_emp_tel", "Referência comercial - Telefone / WhatsApp", "tel"],
  ]},
  { titulo: "3. Dados do veículo", campos: [
    ["placa", "Placa"], ["renavam", "RENAVAM"], ["modelo", "Modelo"], ["ano_modelo", "Ano/modelo"],
    ["cor", "Cor"], ["valor_veiculo", "Valor do veículo", "money"], ["valor_entrada", "Valor de entrada", "money"],
    ["valor_financiar", "Valor a financiar", "money"],
  ]},
];

export const FICHA_VAZIA = Object.fromEntries(SECOES.flatMap((s) =>
  s.campos.map(([k, , tipo]) => [k, tipo === "bool" ? null : tipo === "money" ? 0 : ""])));

const dinheiro = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function textoValor(v, tipo) {
  if (tipo === "bool") return v === true ? "Sim" : v === false ? "Não" : "-";
  if (tipo === "money") return v ? dinheiro(v) : "-";
  if (tipo === "cpf") return v ? formatarCPF(v) : "-";
  if (tipo === "tel") return v ? formatarTelefone(v) : "-";
  return v ? String(v) : "-";
}

/** Seções com linhas [rótulo, valor] já formatadas, para exportar. */
export function linhasFicha(dados = {}) {
  return SECOES.map((s) => ({
    titulo: s.titulo,
    linhas: s.campos.map(([k, rotulo, tipo]) => [rotulo, textoValor(dados[k], tipo)]),
  }));
}

export function nomeArquivo(registro, ext) {
  const base = (registro.nome || "cliente").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
  return `ficha-${base}.${ext}`;
}

export function baixar(url, nome) {
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** PDF padrão de fichas. `opts.financeiro` = false (vendedor): CPF mascarado e sem a seção financeira. */
export function gerarPdf(registros, jsPDF, autoTable, logo = null, opts = {}) {
  const financeiro = opts.financeiro !== false;
  const doc = novoDocumento(jsPDF, "portrait");
  const cpfTxt = (r) => (financeiro ? (r.cpf ? formatarCPF(r.cpf) : "-") : mascararCpf(r.cpf));
  const cab = (r) => cabecalho(doc, {
    titulo: "Ficha financeira",
    subtitulo: `${r.nome || "Sem nome"} · CPF ${cpfTxt(r)}`,
    logo, meta: opts.emitido,
  });
  registros.forEach((r, idx) => {
    if (idx > 0) doc.addPage();
    let y = cab(r);
    linhasFicha(r.dados ?? {}).forEach((sec) => {
      if (!financeiro && sec.titulo.startsWith("2.")) return;
      if (y > 255) { doc.addPage(); y = cab(r); }
      const linhas = financeiro ? sec.linhas : sec.linhas.map(([k, v]) => [k, /cpf/i.test(k) ? mascararCpf(v) : v]);
      y = secao(doc, y + 2, sec.titulo);
      y = tabela(doc, autoTable, {
        y, head: ["Campo", "Informação"], body: linhas,
        colunas: { 0: { cellWidth: 75, textColor: COR.cinza }, 1: { fontStyle: "bold" } },
      });
    });
  });
  rodape(doc, "Calcula.car · Ficha financeira · dados confidenciais");
  return doc;
}

/** PNG de uma ficha, desenhado em canvas (sem depender de biblioteca externa). */
// Quebra o texto em linhas que cabem na largura dada
function quebrarTexto(g, texto, maxW, fonte) {
  g.font = fonte;
  const palavras = String(texto ?? "").split(" ");
  const linhas = [];
  let atual = "";
  for (const p of palavras) {
    const t = atual ? `${atual} ${p}` : p;
    if (g.measureText(t).width <= maxW) atual = t;
    else { if (atual) linhas.push(atual); atual = p; }
  }
  if (atual || !linhas.length) linhas.push(atual);
  return linhas;
}

/**
 * PNG da ficha com o mesmo layout do PDF: logomarca, cabeçalho, seções e tabelas.
 * opts: { logo, financeiro, emitido } (mesmas regras de acesso do PDF).
 */
export async function gerarPngBlob(registro, opts = {}) {
  const financeiro = opts.financeiro !== false;
  const logo = opts.logo || null;
  const W = 1240, pad = 56, colRot = 520, colVal = 620;
  const F_TIT = "700 40px Inter, Helvetica, Arial, sans-serif";
  const F_SUB = "400 24px Inter, Helvetica, Arial, sans-serif";
  const F_SEC = "700 24px Inter, Helvetica, Arial, sans-serif";
  const F_ROT = "500 22px Inter, Helvetica, Arial, sans-serif";
  const F_VAL = "600 22px Inter, Helvetica, Arial, sans-serif";
  const cpfTxt = financeiro ? (registro.cpf ? formatarCPF(registro.cpf) : "—") : mascararCpf(registro.cpf);
  const secoes = linhasFicha(registro.dados ?? {})
    .filter((s) => financeiro || !s.titulo.startsWith("2."))
    .map((s) => ({
      titulo: s.titulo,
      linhas: s.linhas.map(([k, v]) => {
        const valor = financeiro ? v : (/cpf/i.test(k) ? mascararCpf(v) : v);
        return [k, String(valor ?? "—")];
      }),
    }));
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  // medir alturas
  const HEAD_H = 150, SEC_H = 64, THEAD_H = 46, LINHA_MIN = 44, GAP = 28, FOOT_H = 90;
  const medidas = secoes.map((s) => ({
    ...s,
    linhas: s.linhas.map(([k, v]) => {
      const rot = quebrarTexto(g, k, colRot - 28, F_ROT);
      const val = quebrarTexto(g, v, colVal - 28, F_VAL);
      const n = Math.max(rot.length, val.length);
      return { rot, val, h: Math.max(LINHA_MIN, n * 30 + 14) };
    }),
  }));
  const H = HEAD_H + medidas.reduce((t, s) => t + SEC_H + THEAD_H + s.linhas.reduce((u, l) => u + l.h, 0) + GAP, 0) + FOOT_H;
  c.width = W; c.height = H;
  // fundo e cabeçalho
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  if (logo?.data) {
    const h = 52, w = Math.min(130, h * (logo.ratio || 1));
    await new Promise((resolve) => { const im = new Image(); im.onload = () => { g.drawImage(im, pad, 34, w, h); resolve(); }; im.onerror = resolve; im.src = logo.data; });
  }
  const tx = pad + (logo ? Math.min(130, 52 * (logo.ratio || 1)) : 0) + 28;
  g.fillStyle = "#E2E8F0"; g.fillRect(tx - 14, 30, 2, 60);
  g.fillStyle = "#0E1A2E"; g.font = F_TIT; g.fillText("Ficha financeira", tx, 72);
  g.fillStyle = "#64748B"; g.font = F_SUB; g.fillText(`${registro.nome || "Sem nome"} · CPF ${cpfTxt}`, tx, 110);
  g.textAlign = "right"; g.font = "400 20px Inter, Helvetica, Arial, sans-serif";
  g.fillText(opts.emitido || `Emitido em ${new Date().toLocaleString("pt-BR")}`, W - pad, 72);
  g.textAlign = "left";
  g.fillStyle = "#2563EB"; g.fillRect(0, HEAD_H - 16, W, 4);
  // seções e tabelas
  let y = HEAD_H;
  medidas.forEach((s) => {
    g.fillStyle = "#2563EB"; g.fillRect(pad, y + 16, 6, 22);
    g.fillStyle = "#0E1A2E"; g.font = F_SEC; g.fillText(s.titulo.toUpperCase(), pad + 18, y + 36);
    y += SEC_H;
    g.fillStyle = "#2563EB"; g.fillRect(pad, y, colRot + colVal, THEAD_H);
    g.fillStyle = "#ffffff"; g.font = F_SEC; g.fillText("Campo", pad + 14, y + 31); g.fillText("Informação", pad + colRot + 14, y + 31);
    y += THEAD_H;
    s.linhas.forEach((l, idx) => {
      g.fillStyle = idx % 2 ? "#F8FAFC" : "#ffffff"; g.fillRect(pad, y, colRot + colVal, l.h);
      g.strokeStyle = "#E2E8F0"; g.lineWidth = 1; g.strokeRect(pad, y, colRot + colVal, l.h);
      g.fillStyle = "#64748B"; g.font = F_ROT;
      l.rot.forEach((t, k) => g.fillText(t, pad + 14, y + 30 + k * 30));
      g.fillStyle = "#1E293B"; g.font = F_VAL;
      l.val.forEach((t, k) => g.fillText(t, pad + colRot + 14, y + 30 + k * 30));
      y += l.h;
    });
    y += GAP;
  });
  // rodapé
  g.strokeStyle = "#E2E8F0"; g.beginPath(); g.moveTo(pad, H - 60); g.lineTo(W - pad, H - 60); g.stroke();
  g.fillStyle = "#64748B"; g.font = "400 18px Inter, Helvetica, Arial, sans-serif";
  g.fillText("Calcula.car · Ficha financeira · dados confidenciais", pad, H - 28);
  return await new Promise((resolve) => c.toBlob(resolve, "image/png"));
}

/** Linha plana para Excel: uma coluna por campo da ficha. */
export function linhaExcel(registro) {
  const linha = { Nome: registro.nome || "", CPF: registro.cpf ? formatarCPF(registro.cpf) : "", Telefone: registro.telefone ? formatarTelefone(registro.telefone) : "" };
  linhasFicha(registro.dados ?? {}).forEach((sec) => sec.linhas.forEach(([rotulo, valor]) => { linha[rotulo] = valor; }));
  return linha;
}

export { soDigitos };

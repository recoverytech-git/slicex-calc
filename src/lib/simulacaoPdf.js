import { COR, brl, pct, cabecalho, cartoes, secao, tabela, rodape, novoDocumento } from "./relatorioPdf";

const dataHora = (d) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** Projeção (à vista e financiada) de uma forma de venda, igual à tela do Simulador. */
function linhasProjecao(b, valorVenda, res) {
  const mAv = valorVenda > 0 ? (b.avista.resultadoLiquido / valorVenda) * 100 : null;
  const linhas = [
    ["Investimento à vista", brl(b.avista.investimentoTotal)],
    ["Resultado líquido à vista", brl(b.avista.resultadoLiquido)],
    ["Margem à vista", pct(mAv)],
  ];
  if (res?.financiado && b.comFin) {
    const mFin = valorVenda > 0 ? (b.comFin.resultadoLiquido / valorVenda) * 100 : null;
    linhas.push(
      ["Juros do financiamento", brl(res.financiado.juros)],
      ["Investimento financiado", brl(b.comFin.investimentoTotal)],
      ["Resultado líquido financiado", brl(b.comFin.resultadoLiquido)],
      ["Margem financiada", pct(mFin)],
    );
  }
  return linhas;
}

/** PDF da simulação salva. `fotos` = lista de dataURL já carregadas. */
export async function gerarPdfSimulacaoSalva({ jsPDF, autoTable, sim, fotos = [], logo = null, emitido }) {
  const doc = novoDocumento(jsPDF, "portrait");
  const d = sim.dados || {};
  const inp = d.inputs || { fipe: d.fipe, compra: d.compra, pretendido: d.pretendido, custos: d.custos, tipoCapital: d.tipoCapital, entrada: d.entrada, taxa: d.taxa, meses: d.meses, sistema: d.sistema };
  const res = d.resultados || null;
  const melhorTxt = res ? (res.pelaPretendido.melhor === "avista" ? "Capital próprio" : "Financiado") : "—";

  let y = cabecalho(doc, {
    titulo: "Simulação de veículo",
    subtitulo: `${sim.placa}${sim.km ? ` · KM ${Number(sim.km).toLocaleString("pt-BR")}` : ""} · ${dataHora(sim.criado_em)}`,
    logo, meta: emitido,
  });
  y = cartoes(doc, y, [
    { rotulo: "Valor FIPE", valor: brl(inp.fipe), sub: "referência de mercado" },
    { rotulo: "Pretendido", valor: brl(inp.pretendido), sub: "valor de venda" },
    { rotulo: "Resultado (pretendido)", valor: brl(res?.pelaPretendido?.avista?.resultadoLiquido), sub: "à vista",
      cor: (res?.pelaPretendido?.avista?.resultadoLiquido ?? 0) < 0 ? [185, 28, 28] : [5, 150, 105] },
    { rotulo: "Melhor opção", valor: melhorTxt, sub: "pela venda pretendida" },
  ]);

  y = secao(doc, y + 2, "Veículo e observações");
  y = tabela(doc, autoTable, {
    y,
    head: ["Campo", "Informação"],
    body: [
      ["Placa", sim.placa || "—"],
      ["Quilometragem", sim.km ? `${Number(sim.km).toLocaleString("pt-BR")} km` : "—"],
      ["Data da avaliação", dataHora(sim.criado_em)],
      ["Registrado por", sim.criado_por_nome || "—"],
      ["Observações", sim.observacoes || "—"],
    ],
    colunas: { 0: { cellWidth: 60, textColor: COR.cinza }, 1: { fontStyle: "bold" } },
  });

  y = secao(doc, y + 2, "Dados da operação");
  y = tabela(doc, autoTable, {
    y,
    head: ["Campo", "Informação"],
    body: [
      ["Valor FIPE", brl(inp.fipe)],
      ["Valor de compra", brl(inp.compra)],
      ["Valor de venda pretendido", brl(inp.pretendido)],
      ["Custos adicionais", brl(inp.custos)],
      ["Tipo de capital", inp.tipoCapital || "—"],
      ...(inp.tipoCapital === "Financiamento" ? [
        ["Valor financiado", brl(inp.valorFinanciado ?? inp.compra)],
        ["Entrada", brl(inp.entrada)],
        ["Taxa mensal", pct(inp.taxa)],
        ["Parcelas", `${inp.meses ?? "—"} meses`],
        ["Sistema", inp.sistema || "—"],
      ] : []),
    ],
    colunas: { 0: { cellWidth: 60, textColor: COR.cinza }, 1: { fontStyle: "bold" } },
  });

  if (res) {
    const blocos = [
      ["Venda pela FIPE", inp.fipe, res.pelaFipe],
      ["Venda pelo valor pretendido", inp.pretendido, res.pelaPretendido],
    ];
    for (const [titulo, valor, b] of blocos) {
      if (!b) continue;
      if (y > 220) { doc.addPage(); y = cabecalho(doc, { titulo: "Simulação de veículo", subtitulo: sim.placa, logo, meta: emitido }); }
      y = secao(doc, y + 2, `${titulo} · ${brl(valor)}`);
      y = tabela(doc, autoTable, { y, head: ["Indicador", "Valor"], body: linhasProjecao(b, valor, res), colunas: { 1: { halign: "right", fontStyle: "bold" } } });
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...COR.azul);
      doc.text(`Melhor opção: ${b.melhor === "avista" ? "capital próprio" : "financiado"}${res.financiado ? ` · diferença de ${brl(Math.abs(b.diferenca))}` : ""}`, 12, y);
      y += 8;
    }
  }

  if (fotos.length) {
    if (y > 200) { doc.addPage(); y = cabecalho(doc, { titulo: "Simulação de veículo", subtitulo: sim.placa, logo, meta: emitido }); }
    y = secao(doc, y + 2, `Fotos (${fotos.length})`);
    const largura = 58, altura = 44, gap = 4;
    fotos.forEach((src, i) => {
      const col = i % 3;
      if (col === 0 && i > 0) y += altura + gap;
      if (y + altura > 270) { doc.addPage(); y = cabecalho(doc, { titulo: "Simulação de veículo", subtitulo: sim.placa, logo, meta: emitido }); }
      const fmt = /image\/png/.test(src) ? "PNG" : "JPEG";
      try { doc.addImage(src, fmt, 12 + col * (largura + gap), y, largura, altura); } catch { /* formato não suportado */ }
    });
    y += altura + 6;
  }

  rodape(doc, "Calcula.car · Simulação de veículo · uso interno");
  doc.save(`simulacao-${sim.placa}-${new Date().toISOString().slice(0, 10)}.pdf`);
}

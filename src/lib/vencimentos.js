/**
 * Vencimentos do estoque.
 * Veículos: { id, placa, modelo, compra, pretendido, juros_hoje }
 * Vencimentos: { id, placa, vencimento: 'YYYY-MM-DD', juros, parcela }
 * - Margem real final do veículo = pretendido - compra - J.E.T até hoje.
 * - Cada grupo mensal soma o juros que vence no mês e a margem real disponível dos veículos desse grupo.
 * - Cobertura = margem ÷ juros do mês. Lacuna = juros - margem (o que precisa de compras futuras).
 * - Um veículo com várias parcelas divide sua margem igualmente entre os meses dos vencimentos.
 */
export function mesDe(iso) {
  return String(iso).slice(0, 7);
}

/** Saldo de juros: J.E.T até hoje (ou até a venda) menos os pagamentos já feitos. */
export function saldoJuros(v) {
  if (v.saldo_juros != null) return Number(v.saldo_juros) || 0;
  return Number(v.juros_hoje) || 0;
}

export function margemRealFinal(v) {
  return (Number(v.pretendido) || 0) - (Number(v.compra) || 0) - saldoJuros(v);
}

export function coberturaPorMes(veiculos, vencimentos) {
  const porId = Object.fromEntries(veiculos.map((v) => [v.id, v]));
  const qtdPorVeiculo = {};
  vencimentos.forEach((x) => { qtdPorVeiculo[x.id] = (qtdPorVeiculo[x.id] || 0) + 1; });
  const meses = {};
  vencimentos.forEach((x) => {
    const m = mesDe(x.vencimento);
    if (!meses[m]) meses[m] = { mes: m, juros: 0, margem: 0, placas: new Set() };
    const g = meses[m];
    g.juros += Number(x.juros) || 0;
    g.placas.add(x.placa);
    const v = porId[x.id];
    if (v) g.margem += margemRealFinal(v) / (qtdPorVeiculo[x.id] || 1);
  });
  return Object.values(meses)
    .sort((a, b) => a.mes.localeCompare(b.mes))
    .map((g) => ({
      mes: g.mes,
      juros: g.juros,
      margem: g.margem,
      placas: [...g.placas],
      cobertura: g.juros > 0 ? g.margem / g.juros : null,
      lacuna: Math.max(0, g.juros - g.margem),
    }));
}

export function margemFipeReal(v) {
  return (Number(v.fipe) || 0) - (Number(v.compra) || 0) - saldoJuros(v);
}

export function addMeses(ym, n) {
  const [a, m] = ym.split("-").map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Meses da visão: do mês atual (ou do primeiro vencimento anterior) até, no mínimo, `minimo` meses à frente. */
export function mesesJanela(hojeISO, vencimentos, minimo = 6) {
  const hoje = mesDe(hojeISO);
  const meses = vencimentos.map((x) => mesDe(x.vencimento));
  const inicio = meses.length ? [hoje, ...meses].sort()[0] : hoje;
  const fim = [addMeses(hoje, minimo), ...meses].sort().reverse()[0];
  const out = [];
  let m = inicio;
  while (m <= fim && out.length < 600) { out.push(m); m = addMeses(m, 1); }
  return out;
}

/**
 * Cobertura pelos dois valores de referência (FIPE e pretendido), por mês.
 * Margem FIPE = FIPE - compra - J.E.T hoje; margem pretendido = pretendido - compra - J.E.T hoje.
 * Veículos com várias parcelas dividem a margem entre os meses dos vencimentos.
 */
export function coberturaDual(veiculos, vencimentos, meses, hojeISO) {
  const porId = Object.fromEntries(veiculos.map((v) => [v.id, v]));
  const itens = alocarPagamentos(vencimentos, veiculos);
  const ativo = (x) => { const v = porId[x.id]; return v && v.status !== "vendido"; };
  const qtd = {};
  itens.forEach((x) => { if (ativo(x)) qtd[x.id] = (qtd[x.id] || 0) + 1; });
  const acc = {};
  const get = (m) => { if (!acc[m]) acc[m] = { juros: 0, pago: 0, aberto: 0, abatido: 0, mF: 0, mP: 0, placas: new Set(), placasAbat: new Set() }; return acc[m]; };
  itens.forEach((x) => {
    const m = mesDe(x.vencimento);
    const g = get(m);
    const v = porId[x.id];
    if (v && v.status === "vendido") {
      if (x.venda && x.vencimento > x.venda) { g.abatido += Number(x.juros) || 0; g.placasAbat.add(x.placa); }
      return;
    }
    g.juros += Number(x.juros) || 0;
    g.pago += x.pago || 0;
    g.aberto += x.aberto || 0;
    g.placas.add(x.placa);
    if (v) {
      const k = qtd[x.id] || 1;
      g.mF += margemFipeReal(v) / k;
      g.mP += margemRealFinal(v) / k;
    }
  });
  const hojeMes = mesDe(hojeISO);
  return meses.map((m) => {
    const g = get(m);
    return {
      mes: m,
      vencido: m < hojeMes,
      juros: g.juros,
      pago: g.pago,
      aberto: g.aberto,
      abatido: g.abatido,
      placasAbat: [...g.placasAbat],
      margemFipe: g.mF,
      margemPret: g.mP,
      cobFipe: g.juros > 0 ? g.mF / g.juros : null,
      cobPret: g.juros > 0 ? g.mP / g.juros : null,
      lacunaFipe: Math.max(0, g.juros - g.mF),
      lacunaPret: Math.max(0, g.juros - g.mP),
      placas: [...g.placas],
      qtd: g.placas.size,
    };
  });
}

/**
 * Abate os pagamentos de juros DENTRO de cada veículo, do vencimento mais antigo para o mais novo.
 * Cada vencimento recebe: pago (abatido) e aberto (juros − pago).
 */
export function alocarPagamentos(vencimentos, veiculos) {
  const porId = Object.fromEntries(veiculos.map((v) => [v.id, v]));
  const grupos = {};
  vencimentos.forEach((x) => { (grupos[x.id] ||= []).push(x); });
  const saida = [];
  Object.keys(grupos).forEach((id) => {
    const v = porId[id];
    let restante = v ? Number(v.juros_pago) || 0 : 0;
    grupos[id].slice().sort((a, b) => a.vencimento.localeCompare(b.vencimento)).forEach((x) => {
      const j = Number(x.juros) || 0;
      const pg = Math.max(0, Math.min(j, restante));
      restante -= pg;
      saida.push({ ...x, pago: pg, aberto: j - pg });
    });
  });
  return saida;
}

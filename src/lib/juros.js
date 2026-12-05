// Regra de juros do financiamento de 1 parcela (unica fonte no front-end).
// Juros do mes (J) cobre 30 dias. Venda antes de 30 dias: J x dias / 30.
// Do dia 31 em diante: cada dia a mais soma J / 30 (o dia 31 ja conta o adicional).
export const DIAS_PERIODO = 30;
const DIA_MS = 86400000;

// Datas AAAA-MM-DD viram data local (evita deslocamento de fuso)
export function dataLocal(d) {
  if (d instanceof Date) return d;
  const s = String(d || "");
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(s);
}

const inicioDoDia = (d) => {
  const x = dataLocal(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

// Dias corridos entre duas datas (sem contar horas)
export function diasEntre(inicio, fim) {
  return Math.max(0, Math.round((inicioDoDia(fim) - inicioDoDia(inicio)) / DIA_MS));
}

// Juros efetivo para N dias usados (J = juros do mes contratado)
// Juros do período: juros do mês ÷ 30 por dia, desde o 1º dia (mesma regra das vendas).
export function jurosPorDias(jm, dias) {
  return ((Number(jm) || 0) / DIAS_PERIODO) * Math.max(0, Number(dias) || 0);
}

// Calcula a regra completa. Com venda: usa a data da venda. Sem venda: conta ate hoje.
// Regra completa. Com venda: conta até a data da venda. Sem venda: conta até hoje.
export function regraJuros({ financiamento, aquisicao, venda, hoje = new Date() }) {
  const base = { aplica: false, motivo: "", jm: 0, diario: 0, dias: 0, cobrados: 0, acumulado: 0, total: 0, efetivo: 0, ajuste: 0, venda: !!venda, fimLabel: "" };
  if (!financiamento) {
    return { ...base, motivo: "Não aplicável: aquisição sem financiamento. Os juros diários valem somente para financiamento de 1 parcela." };
  }
  const parcelas = Number(financiamento.quantidade_parcelas || 0);
  const jm = Number(financiamento.total_juros || 0);
  if (parcelas !== 1) {
    return { ...base, jm, total: jm, efetivo: jm, motivo: `Não aplicável: financiamento com ${parcelas} parcelas. A regra vale somente para 1 parcela.` };
  }
  const diario = jm / DIAS_PERIODO;
  const fim = venda || hoje;
  const dias = diasEntre(aquisicao, fim);
  const acumulado = jurosPorDias(jm, dias);
  return {
    ...base, aplica: true,
    motivo: "Aplicável: financiamento de 1 parcela. Desde o 1º dia, cada dia soma o juros do mês ÷ 30.",
    jm, diario, dias,
    cobrados: dias, acumulado, total: acumulado, efetivo: acumulado, ajuste: acumulado - jm,
    venda: !!venda,
    fimLabel: venda ? `até a venda (${dataLocal(venda).toLocaleDateString("pt-BR")})` : "até hoje",
  };
}

// Data da venda: nao pode ser futura nem anterior a aquisicao
export function validarDataVenda(dataVenda, aquisicao, hoje = new Date()) {
  if (inicioDoDia(dataVenda) > inicioDoDia(hoje)) return "A data da venda não pode ser futura.";
  if (aquisicao && inicioDoDia(dataVenda) < inicioDoDia(aquisicao)) return "A data da venda não pode ser anterior à data de aquisição.";
  return null;
}


// Juros do contrato que entra no capital.
// Financiamento de 1 parcela: o capital usa o juros acumulado diário (não o contrato inteiro).
// Demais financiamentos: juros do contrato.
export const jurosContratoNoCapital = (f) =>
  f && Number(f.quantidade_parcelas) === 1 ? 0 : Number(f?.total_juros || 0);

// Juros acumulado do veículo: 1 parcela = juros do mês ÷ 30 × dias desde a aquisição (mesma regra das vendas).
export function jurosAcumuladoVeiculo({ jm = 0, parcelas = 1, inicio, fim = new Date() } = {}) {
  const juros = Number(jm) || 0;
  if (Number(parcelas) !== 1) return juros;
  if (!inicio) return juros;
  const ini = new Date(String(inicio).slice(0, 10) + "T00:00:00");
  const dias = Math.max(0, Math.floor((new Date(fim) - ini) / 86400000));
  return (juros / 30) * dias;
}

import { CalendarDays } from "lucide-react";
import CartaoCalc from "./CartaoCalc";
import { usePermissaoPropria } from "../lib/permissoes";
import { projecaoJet, PRAZOS_JET } from "../lib/projecaoJet";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtData = (s) => new Date(`${s}T12:00:00`).toLocaleDateString("pt-BR");

/**
 * J.E.T automático: juros acumulados até hoje e a projeção para 30, 60, 90, 180 e 360 dias a partir da data atual.
 * inicio: data de aquisição (veículo) ou de hoje (simulação). Visível pela permissão "projeção de J.E.T".
 */
export default function ProjecaoJet({ jm, parcelas, inicio, financeiro = true, titulo = "Projeção de J.E.T", sub = "Juros acumulados até hoje e nos próximos prazos", variante = "calc", embutido = false, colapsavel = false }) {
  const perm = usePermissaoPropria();
  if (!financeiro || !perm.podeVer("ver_projecao_jet")) return null;

  const hoje = new Date();
  const hojeISO = iso(hoje);
  const inicioISO = inicio ? String(inicio).slice(0, 10) : hojeISO;
  const par = parcelas == null ? null : Number(parcelas);

  // Simulador: a primeira linha são 15 dias de juros a partir de hoje; nas demais telas, o acumulado até hoje
  const primeiro = variante === "sd" ? { rot: "15 dias", ate: (() => { const d = new Date(hoje); d.setDate(d.getDate() + 15); return iso(d); })() } : { rot: "Até hoje", ate: hojeISO };
  const horizontes = [primeiro, ...PRAZOS_JET.map((d) => {
    const dt = new Date(hoje);
    dt.setDate(dt.getDate() + d);
    return { rot: d === 360 ? "360 dias (1 ano)" : `${d} dias`, ate: iso(dt) };
  })];
  const linhas = horizontes.map((h) => {
    const r = projecaoJet({ jm, parcelas: par, inicio: inicioISO, ate: h.ate });
    return { ...h, juros: r.juros, dias: r.dias, diario: r.diario, aplica: r.aplica };
  });
  const semDiario = linhas.length && !linhas[0].aplica;

  const tabela = (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <th className="py-2 font-bold">Horizonte</th>
            <th className="py-2 font-bold">Data</th>
            <th className="py-2 text-right font-bold">Dias</th>
            <th className="py-2 text-right font-bold">Juros acumulados</th>
            <th className="py-2 text-right font-bold">Por dia</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.rot} className="border-t border-slate-100">
              <td className="py-2.5 font-semibold text-slate-800">{l.rot}</td>
              <td className="py-2.5 text-slate-600">{fmtData(l.ate)}</td>
              <td className="py-2.5 text-right tabular-nums text-slate-600">{l.dias}</td>
              <td className="py-2.5 text-right font-bold tabular-nums text-amber-700">{BRL(l.juros)}</td>
              <td className="py-2.5 text-right tabular-nums text-slate-500">{l.aplica ? BRL(l.diario) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {semDiario && <p className="mt-3 text-xs text-slate-500">Sem juros diário: financiamento com mais de 1 parcela ou sem financiamento. O valor é o juros do contrato.</p>}
    </div>
  );

  if (variante === "aba") {
    return (
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2 text-center">
          <span className="text-sm font-bold text-slate-800">{titulo}</span>
          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200">Juros diário</span>
        </div>
        <p className="text-center text-xs text-slate-500">{sub}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {linhas.map((l) => (
            <div key={l.rot} className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">{l.rot}</div>
              <div className="mt-1 text-[11px] text-slate-500">{fmtData(l.ate)}</div>
              <div className="mt-2 text-base font-extrabold tabular-nums text-slate-900">{BRL(l.juros)}</div>
              <div className="mt-0.5 text-[11px] text-slate-500">{l.aplica ? `${BRL(l.diario)} por dia · ${l.dias} dias` : `${l.dias} dias`}</div>
            </div>
          ))}
        </div>
        {semDiario && <p className="mt-4 text-center text-xs text-slate-500">Sem juros diário: financiamento com mais de 1 parcela ou sem financiamento. O valor é o juros do contrato.</p>}
      </div>
    );
  }
  if (embutido) {
    return (
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800"><CalendarDays size={15} className="text-brand-600" /> {titulo}</div>
        <p className="mb-3 text-xs text-slate-500">{sub}</p>
        {tabela}
      </div>
    );
  }
  return <CartaoCalc icone={CalendarDays} titulo={titulo} colapsavel={colapsavel}><p className="mb-3 text-xs text-slate-500">{sub}</p>{tabela}</CartaoCalc>;
}

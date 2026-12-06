import { useState } from "react";
import { CalendarDays } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { usePermissaoPropria } from "../lib/permissoes";
import { projecaoJet } from "../lib/projecaoJet";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pad = (n) => String(n).padStart(2, "0");
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const daqui = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const LABEL_DB = { fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 };
const KPI_SD = { background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 16px" };

/**
 * Quanto o veículo (ou a simulação) terá de juros até a data escolhida.
 * variante "sd": cartão do Simulador (classes sd-*). Padrão "db": páginas de detalhe.
 */
export default function ProjecaoJet({ jm, parcelas, inicio, financeiro = true, titulo = "Projeção de J.E.T", sub = "Juros até a data escolhida, pela regra do juros diário", padraoHoje = false, variante = "db", style }) {
  const perm = usePermissaoPropria();
  const [ate, setAte] = useState(padraoHoje ? hojeISO() : daqui(30));
  if (!financeiro || !perm.podeVer("ver_projecao_jet")) return null;
  const sd = variante === "sd";
  const inicioISO = inicio ? String(inicio).slice(0, 10) : hojeISO();
  const r = projecaoJet({ jm, parcelas: parcelas == null ? null : Number(parcelas), inicio: inicioISO, ate });
  const desde = new Date(`${inicioISO}T12:00:00`).toLocaleDateString("pt-BR");

  return (
    <section className={sd ? "sd-card" : "db-card"} style={sd ? { marginBottom: 18, ...style } : { margin: "0 16px 12px", padding: "12px 16px", ...style }}>
      {sd ? (
        <div className="sd-head">
          <div className="sd-icon"><CalendarDays size={18} /></div>
          <div><h2 className="sd-h2">{titulo}</h2><p className="sd-hsub">{sub}</p></div>
        </div>
      ) : (
        <DbCabeca Icone={CalendarDays} titulo={titulo} sub={sub} />
      )}
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginTop: 14 }}>
        <div>
          <label className={sd ? "sd-label" : undefined} style={sd ? undefined : LABEL_DB} htmlFor="proj-ate">Projetar até</label>
          <input id="proj-ate" type="date" className={sd ? "sd-input" : "db-input"} value={ate} onChange={(e) => setAte(e.target.value)} />
        </div>
        <div style={sd ? KPI_SD : undefined} className={sd ? undefined : "db-kpi"}>
          <span className={sd ? "sd-label" : "db-kpi-l"}>Dias contados</span>
          <div className={sd ? undefined : "db-kpi-v"} style={sd ? { fontSize: 22, fontWeight: 800, color: "#0f172a", marginTop: 4 } : undefined}>{r.dias}</div>
          <div className={sd ? undefined : "db-kpi-s"} style={sd ? { fontSize: 12, color: "#64748b", marginTop: 2 } : undefined}>desde {desde}</div>
        </div>
        <div style={sd ? KPI_SD : undefined} className={sd ? undefined : "db-kpi"}>
          <span className={sd ? "sd-label" : "db-kpi-l"}>Juros até a data</span>
          <div className={sd ? undefined : "db-kpi-v"} style={sd ? { fontSize: 22, fontWeight: 800, color: "#b45309", marginTop: 4 } : undefined}>{BRL(r.juros)}</div>
          <div className={sd ? undefined : "db-kpi-s"} style={sd ? { fontSize: 12, color: "#64748b", marginTop: 2 } : undefined}>
            {r.aplica ? `${BRL(r.diario)} por dia` : "sem juros diário (mais de 1 parcela ou sem financiamento)"}
          </div>
        </div>
      </div>
    </section>
  );
}

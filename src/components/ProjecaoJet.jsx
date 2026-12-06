import { useState } from "react";
import { CalendarDays } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { usePermissaoPropria } from "../lib/permissoes";
import { projecaoJet } from "../lib/projecaoJet";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const daqui = (dias) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const LABEL = { fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 };

/**
 * Quanto o veículo terá de juros até a data escolhida.
 * inicio: data de aquisição (veículo) ou de hoje (simulação). Visível pela permissão "projeção de J.E.T".
 */
export default function ProjecaoJet({ jm, parcelas, inicio, financeiro = true, titulo = "Projeção de J.E.T", sub = "Juros até a data escolhida, pela regra do juros diário", padraoHoje = false }) {
  const perm = usePermissaoPropria();
  const [ate, setAte] = useState(padraoHoje ? hojeISO() : daqui(30));
  if (!financeiro || !perm.podeVer("ver_projecao_jet")) return null;
  const inicioISO = inicio ? String(inicio).slice(0, 10) : hojeISO();
  const r = projecaoJet({ jm, parcelas: parcelas == null ? null : Number(parcelas), inicio: inicioISO, ate });
  return (
    <section className="db-card" style={{ margin: "0 16px 12px", padding: "12px 16px" }}>
      <DbCabeca Icone={CalendarDays} titulo={titulo} sub={sub} />
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginTop: 10 }}>
        <div>
          <label style={LABEL} htmlFor="proj-ate">Projetar até</label>
          <input id="proj-ate" type="date" className="db-input" value={ate} onChange={(e) => setAte(e.target.value)} />
        </div>
        <div className="db-kpi"><span className="db-kpi-l">Dias contados</span><div className="db-kpi-v">{r.dias}</div><div className="db-kpi-s">desde {new Date(`${inicioISO}T12:00:00`).toLocaleDateString("pt-BR")}</div></div>
        <div className="db-kpi"><span className="db-kpi-l">Juros até a data</span><div className="db-kpi-v">{BRL(r.juros)}</div><div className="db-kpi-s">{r.aplica ? `${BRL(r.diario)} por dia` : "sem juros diário (mais de 1 parcela ou sem financiamento)"}</div></div>
      </div>
    </section>
  );
}

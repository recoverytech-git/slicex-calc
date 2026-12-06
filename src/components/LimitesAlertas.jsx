import { useEffect, useState } from "react";
import { BellRing, Save, Loader2 } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { useAuth } from "../lib/auth";

const LABEL = { fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 };

/** Limites dos alertas do sino (veículo parado e J.E.T diário em alta). Só administrador e lojista editam. */
export default function LimitesAlertas() {
  const { perfil } = useAuth();
  const pode = ["admin_master", "proprietario"].includes(perfil?.papel);
  const [dias, setDias] = useState(60);
  const [jet, setJet] = useState(100);
  const [msg, setMsg] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!supabaseConfigurado || !perfil?.organizacao_id) return;
    supabase.from("configuracoes_alertas")
      .select("dias_parado, jet_diario_limite")
      .eq("organizacao_id", perfil.organizacao_id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) { setDias(data.dias_parado); setJet(Number(data.jet_diario_limite)); }
      });
  }, [perfil?.organizacao_id]);

  if (!pode) return null;

  const salvar = async () => {
    const d = Math.max(1, Math.floor(Number(dias) || 0));
    const j = Math.max(0, Number(jet) || 0);
    setSalvando(true);
    setMsg(null);
    const { error } = await supabase.from("configuracoes_alertas").upsert(
      { organizacao_id: perfil.organizacao_id, dias_parado: d, jet_diario_limite: j, atualizado_em: new Date().toISOString() },
      { onConflict: "organizacao_id" }
    );
    setSalvando(false);
    setMsg(error ? { tipo: "erro", texto: error.message } : { tipo: "ok", texto: "Limites salvos. Os alertas passam a usar os novos valores." });
  };

  return (
    <section className="db-card" style={{ marginTop: 16 }}>
      <DbCabeca Icone={BellRing} titulo="Alertas do sino" sub="Define quando o sistema avisa sobre veículos parados e juros diários em alta." />
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <div>
          <label style={LABEL} htmlFor="lim-dias">Veículo parado após (dias)</label>
          <input id="lim-dias" className="db-input" type="number" min={1} value={dias} onChange={(e) => setDias(e.target.value)} />
        </div>
        <div>
          <label style={LABEL} htmlFor="lim-jet">J.E.T diário em alta acima de (R$)</label>
          <input id="lim-jet" className="db-input" type="number" min={0} step="0.01" value={jet} onChange={(e) => setJet(e.target.value)} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap", gap: 12, marginTop: 16 }}>
        {msg && <span role="status" style={{ fontSize: 13, fontWeight: 700, color: msg.tipo === "ok" ? "#059669" : "#b91c1c" }}>{msg.texto}</span>}
        <button type="button" className="db-btn-prim" onClick={salvar} disabled={salvando}>
          {salvando ? <Loader2 size={15} className="spin" /> : <Save size={15} />} Salvar limites
        </button>
      </div>
    </section>
  );
}

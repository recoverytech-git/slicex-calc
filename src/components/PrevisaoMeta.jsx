import { useEffect, useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { usePermissaoPropria } from "../lib/permissoes";
import { useRascunho } from "../lib/rascunho";

const TIPOS = [
  { valor: "receita", rotulo: "Receita (R$)", ehMoeda: true },
  { valor: "lucro", rotulo: "Lucro líquido (R$)", ehMoeda: true },
  { valor: "quantidade", rotulo: "Veículos vendidos", ehMoeda: false },
];
const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const NUM = (n) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const LABEL = { fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 };

function mesPorExtenso(ym) {
  const [a, m] = ym.split("-").map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

/** Previsão de meta: realizado no mês + estoque atual + ritmo de vendas dos últimos 3 meses fechados. */
export default function PrevisaoMeta() {
  const perm = usePermissaoPropria();
  const pode = perm.podeVer("ver_previsao_meta");
  const [form, setForm] = useRascunho("custos.previsaoMeta", { tipo: "receita", meta: "" });
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(null);
  const [calculando, setCalculando] = useState(false);

  useEffect(() => { setResultado(null); }, [form.tipo]);

  if (!pode) return null;

  const tipo = TIPOS.find((t) => t.valor === form.tipo) || TIPOS[0];
  const fmt = (v) => (tipo.ehMoeda ? BRL(v) : NUM(v));

  const calcular = async () => {
    setErro(null);
    const valor = Number(String(form.meta).replace(/\./g, "").replace(",", "."));
    if (!valor || valor <= 0) { setErro("Informe uma meta maior que zero."); return; }
    setCalculando(true);
    const { data, error } = await supabase.rpc("previsao_meta", { p_tipo: form.tipo, p_meta: valor });
    setCalculando(false);
    if (error) { setErro(error.message); return; }
    setResultado(data);
  };

  return (
    <section className="db-card">
      <DbCabeca Icone={Flag} titulo="Previsão de meta" sub="Considera o que já foi vendido no mês, o estoque atual e o ritmo de vendas dos últimos 3 meses fechados" />
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <div>
          <label style={LABEL} htmlFor="prev-tipo">Tipo de meta</label>
          <select id="prev-tipo" className="db-input" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
            {TIPOS.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
          </select>
        </div>
        <div>
          <label style={LABEL} htmlFor="prev-meta">Meta total do período</label>
          <input id="prev-meta" className="db-input" inputMode="decimal" placeholder={tipo.ehMoeda ? "Ex.: 500.000,00" : "Ex.: 20"} value={form.meta} onChange={(e) => setForm({ ...form, meta: e.target.value })} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap", gap: 12, marginTop: 14 }}>
        {erro && <span role="status" style={{ fontSize: 13, fontWeight: 700, color: "#b91c1c" }}>{erro}</span>}
        <button type="button" className="db-btn-prim" onClick={calcular} disabled={calculando}>
          {calculando ? <Loader2 size={15} className="spin" /> : <Flag size={15} />} Calcular previsão
        </button>
      </div>

      {resultado && (
        <div style={{ marginTop: 16, display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <div className="db-kpi"><span className="db-kpi-l">Realizado no mês</span><div className="db-kpi-v">{fmt(resultado.atual)}</div></div>
          <div className="db-kpi"><span className="db-kpi-l">Estoque disponível</span><div className="db-kpi-v">{NUM(resultado.estoque_unidades)} veículo(s)</div><div className="db-kpi-s">valor que deve gerar: {fmt(resultado.estoque_valor)}</div></div>
          <div className="db-kpi"><span className="db-kpi-l">Ritmo de vendas</span><div className="db-kpi-v">{NUM(resultado.ritmo_unidades)} por mês</div><div className="db-kpi-s">base de {resultado.base_meses} mês(es) fechado(s)</div></div>
          <div className="db-kpi"><span className="db-kpi-l">Falta para a meta</span><div className="db-kpi-v">{fmt(resultado.falta)}</div></div>
          <div className="db-kpi">
            <span className="db-kpi-l">Previsão</span>
            <div className="db-kpi-v" style={{ color: resultado.meses_necessarios === 0 ? "#059669" : undefined }}>
              {resultado.meses_necessarios === null ? "Sem previsão" : resultado.meses_necessarios === 0 ? "Meta atingida" : `${resultado.meses_necessarios} mês(es)`}
            </div>
            <div className="db-kpi-s">
              {resultado.data_prevista ? `Atingida em ${mesPorExtenso(resultado.data_prevista)}` : "Sem ritmo de vendas para prever"}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

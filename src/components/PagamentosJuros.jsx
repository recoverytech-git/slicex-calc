import { useEffect, useState } from "react";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { numeroBR } from "../lib/numeroBR";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso) => { const [a, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${a}`; };
const hoje = () => new Date().toISOString().slice(0, 10);

const S = {
  card: { background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "16px 18px", margin: "0 0 16px", color: "#0f172a", fontFamily: "inherit", boxShadow: "0 1px 2px rgba(15,23,42,.05)" },
  titulo: { fontWeight: 800, fontSize: 15, margin: 0 },
  sub: { fontSize: 12, color: "#64748b", margin: "4px 0 12px" },
  linhaForm: { display: "grid", gap: 10, gridTemplateColumns: "150px 1fr 1fr auto", alignItems: "end", marginBottom: 12 },
  rot: { fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", display: "block", marginBottom: 5 },
  campo: { width: "100%", boxSizing: "border-box", padding: "9px 10px", borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 13, background: "#fff", color: "#0f172a" },
  botao: { height: 38, padding: "0 16px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" },
  th: { padding: "9px 10px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" },
  td: { padding: "10px", fontSize: 13, borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" },
};

/** Pagamentos de juros do veículo, em tabela. Abatem o saldo de juros e a margem real final. Roda dentro do iframe da moldura. */
export default function PagamentosJuros({ veiculoId, financeiro }) {
  const [lista, setLista] = useState([]);
  const [data, setData] = useState(hoje());
  const [valor, setValor] = useState("");
  const [obs, setObs] = useState("");
  const [msg, setMsg] = useState(null);

  const carregar = async () => {
    if (!supabaseConfigurado || !veiculoId) return;
    const { data: rows, error } = await supabase.from("pagamentos_juros_veiculo")
      .select("id, data, valor, observacao").eq("veiculo_id", veiculoId).order("data", { ascending: false });
    if (error) { setMsg({ tipo: "erro", texto: error.message }); return; }
    setLista(rows || []);
  };

  useEffect(() => { if (financeiro) carregar(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [veiculoId, financeiro]);

  if (!financeiro) return null;
  const total = lista.reduce((s, x) => s + Number(x.valor || 0), 0);

  const adicionar = async () => {
    const v = numeroBR(valor);
    if (!v || v <= 0) { setMsg({ tipo: "erro", texto: "Informe um valor maior que zero." }); return; }
    const { data: vei } = await supabase.from("veiculos").select("organizacao_id").eq("id", veiculoId).maybeSingle();
    const { data: sess } = await supabase.auth.getUser();
    const { error } = await supabase.from("pagamentos_juros_veiculo").insert({
      veiculo_id: veiculoId, organizacao_id: vei?.organizacao_id, data, valor: v,
      observacao: obs.trim() || null, criado_por: sess?.user?.id ?? null,
    });
    if (error) { setMsg({ tipo: "erro", texto: error.message }); return; }
    setValor(""); setObs(""); setMsg({ tipo: "ok", texto: "Pagamento registrado. Saldo de juros e margem atualizados." });
    carregar();
  };

  const remover = async (id) => {
    if (!window.confirm("Remover este pagamento de juros?")) return;
    const { error } = await supabase.from("pagamentos_juros_veiculo").delete().eq("id", id);
    if (error) { setMsg({ tipo: "erro", texto: error.message }); return; }
    carregar();
  };

  return (
    <div style={S.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <h3 style={S.titulo}>Pagamentos de juros</h3>
        <span style={{ fontSize: 13, fontWeight: 800, color: "#0f766e" }}>Total pago: {BRL(total)}</span>
      </div>
      <p style={S.sub}>Cada pagamento abate o saldo de juros do veículo e aumenta a margem real final.</p>

      <div style={S.linhaForm}>
        <div><label style={S.rot} htmlFor="pj-data">Data</label><input id="pj-data" type="date" style={S.campo} value={data} onChange={(e) => setData(e.target.value)} /></div>
        <div><label style={S.rot} htmlFor="pj-valor">Valor pago (R$)</label><input id="pj-valor" style={S.campo} inputMode="decimal" placeholder="Ex.: 1.200,00" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
        <div><label style={S.rot} htmlFor="pj-obs">Observação</label><input id="pj-obs" style={S.campo} placeholder="Ex.: parcela de novembro" value={obs} onChange={(e) => setObs(e.target.value)} /></div>
        <button type="button" onClick={adicionar} style={S.botao}>Registrar</button>
      </div>
      {msg && <div style={{ fontSize: 12, fontWeight: 700, color: msg.tipo === "erro" ? "#b91c1c" : "#059669", marginBottom: 10 }}>{msg.texto}</div>}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>
          <th style={S.th}>Data</th>
          <th style={S.th}>Observação</th>
          <th style={{ ...S.th, textAlign: "right" }}>Valor</th>
          <th style={{ ...S.th, width: 56 }} />
        </tr></thead>
        <tbody>
          {lista.length === 0 && (
            <tr><td colSpan={4} style={{ ...S.td, color: "#64748b", textAlign: "center", padding: 16 }}>Nenhum pagamento registrado.</td></tr>
          )}
          {lista.map((x) => (
            <tr key={x.id}>
              <td style={S.td}>{dataBR(x.data)}</td>
              <td style={{ ...S.td, color: "#475569" }}>{x.observacao || "—"}</td>
              <td style={{ ...S.td, textAlign: "right", fontWeight: 700 }}>{BRL(x.valor)}</td>
              <td style={{ ...S.td, textAlign: "center" }}>
                <button type="button" onClick={() => remover(x.id)} style={{ background: "none", border: "1px solid #fecaca", color: "#b91c1c", borderRadius: 8, padding: "3px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Remover</button>
              </td>
            </tr>
          ))}
        </tbody>
        {lista.length > 0 && (
          <tfoot><tr>
            <td style={{ ...S.td, fontWeight: 800 }} colSpan={2}>Total pago</td>
            <td style={{ ...S.td, textAlign: "right", fontWeight: 800, color: "#0f766e" }}>{BRL(total)}</td>
            <td style={S.td} />
          </tr></tfoot>
        )}
      </table>
    </div>
  );
}

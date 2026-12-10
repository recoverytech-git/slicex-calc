import { useEffect, useState } from "react";
import { Wallet, Trash2 } from "lucide-react";
import CartaoCalc from "./CartaoCalc";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { numeroBR } from "../lib/numeroBR";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso) => { const [a, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${a}`; };
const hoje = () => new Date().toISOString().slice(0, 10);

/** Pagamentos de juros do veículo. Abatem o saldo de juros e a margem real final. */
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
    setValor(""); setObs(""); setMsg({ tipo: "ok", texto: "Pagamento registrado. O saldo de juros e a margem real já foram atualizados." });
    carregar();
  };

  const remover = async (id) => {
    if (!window.confirm("Remover este pagamento de juros?")) return;
    const { error } = await supabase.from("pagamentos_juros_veiculo").delete().eq("id", id);
    if (error) { setMsg({ tipo: "erro", texto: error.message }); return; }
    carregar();
  };

  const campo = { width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 14, background: "#fff" };
  const rot = { fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", display: "block", marginBottom: 6 };

  return (
    <CartaoCalc icone={Wallet} titulo="Pagamentos de juros" colapsavel>
      <p style={{ fontSize: 12, color: "#64748b", marginTop: 0, marginBottom: 12 }}>
        Registre cada pagamento de juros do veículo. Ele abate o saldo do J.E.T e aumenta a margem real final.
      </p>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginBottom: 12 }}>
        <div><label style={rot} htmlFor="pj-data">Data do pagamento</label><input id="pj-data" type="date" style={campo} value={data} onChange={(e) => setData(e.target.value)} /></div>
        <div><label style={rot} htmlFor="pj-valor">Valor pago (R$)</label><input id="pj-valor" style={campo} inputMode="decimal" placeholder="Ex.: 1.200,00" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
        <div><label style={rot} htmlFor="pj-obs">Observação</label><input id="pj-obs" style={campo} placeholder="Ex.: parcela de novembro" value={obs} onChange={(e) => setObs(e.target.value)} /></div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <div style={{ fontSize: 13, color: msg?.tipo === "erro" ? "#b91c1c" : "#059669", fontWeight: 700 }}>{msg?.texto || ""}</div>
        <button type="button" onClick={adicionar} style={{ height: 40, padding: "0 18px", borderRadius: 12, border: "none", background: "#2563eb", color: "#fff", fontWeight: 800, cursor: "pointer", boxShadow: "0 8px 18px -6px rgba(37,99,235,.45)" }}>Registrar pagamento</button>
      </div>
      <div style={{ border: "1px solid #e2e8f0", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", background: "#f8fafc", fontSize: 13 }}>
          <span style={{ fontWeight: 700, color: "#334155" }}>{lista.length} pagamento(s)</span>
          <span style={{ fontWeight: 800, color: "#059669" }}>Total pago: {BRL(total)}</span>
        </div>
        {lista.length === 0 && <div style={{ padding: 14, fontSize: 13, color: "#64748b" }}>Nenhum pagamento registrado.</div>}
        {lista.map((x) => (
          <div key={x.id} style={{ display: "grid", gridTemplateColumns: "120px 1fr 140px 40px", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: "1px solid #f1f5f9", fontSize: 13 }}>
            <span>{dataBR(x.data)}</span>
            <span style={{ color: "#475569" }}>{x.observacao || "—"}</span>
            <strong style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{BRL(x.valor)}</strong>
            <button type="button" aria-label="Remover pagamento" onClick={() => remover(x.id)} style={{ background: "none", border: "none", color: "#b91c1c", cursor: "pointer" }}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </CartaoCalc>
  );
}

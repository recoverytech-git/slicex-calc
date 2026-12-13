import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { getLojaAtiva, LOJA_TODAS } from "../lib/loja";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Visão consolidada: total de todas as lojas em destaque e o detalhamento por loja logo abaixo. Somente administrador master. */
export default function VisaoTodasLojas() {
  const { perfil } = useAuth();
  const ativo = perfil?.papel === "admin_master" && getLojaAtiva() === LOJA_TODAS;
  const [lojas, setLojas] = useState([]);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (!ativo || !supabaseConfigurado) return;
    supabase.rpc("resumo_todas_lojas").then(({ data, error }) => {
      if (error) { setErro(error.message); return; }
      setErro(null);
      setLojas(data || []);
    });
  }, [ativo]);

  if (!ativo) return null;

  const T = lojas.reduce((a, l) => ({
    veiculos: a.veiculos + Number(l.veiculos || 0),
    compra: a.compra + Number(l.compra || 0),
    fipe: a.fipe + Number(l.fipe || 0),
    pretendido: a.pretendido + Number(l.pretendido || 0),
    juros: a.juros + Number(l.juros_saldo || 0),
  }), { veiculos: 0, compra: 0, fipe: 0, pretendido: 0, juros: 0 });
  const margem = T.pretendido - T.compra - T.juros;

  const cartao = (rot, valor, cor) => (
    <div style={{ flex: "1 1 160px", background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 14px" }}>
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "var(--text-mute)" }}>{rot}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color: cor || "var(--text)", marginTop: 4, fontVariantNumeric: "tabular-nums" }}>{valor}</div>
    </div>
  );

  return (
    <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border)", background: "var(--bg-header)" }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text)", marginBottom: 10 }}>Todas as lojas · total consolidado</div>
      {erro && <div style={{ color: "#b91c1c", fontWeight: 700, fontSize: 13 }}>{erro}</div>}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {cartao("Veículos em estoque", T.veiculos)}
        {cartao("Valor de compra", BRL(T.compra))}
        {cartao("Total FIPE", BRL(T.fipe))}
        {cartao("Total pretendido", BRL(T.pretendido))}
        {cartao("Juros em aberto (saldo)", BRL(T.juros), "#b45309")}
        {cartao("Margem real final", BRL(margem), margem < 0 ? "#b91c1c" : "#059669")}
      </div>
      <div style={{ marginTop: 12, overflowX: "auto", border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg-card)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr>
            {["Loja", "Veículos", "Compra", "FIPE", "Pretendido", "Juros em aberto", "Margem real"].map((h, i) => (
              <th key={h} style={{ padding: "9px 12px", textAlign: i === 0 ? "left" : "right", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "var(--text-mute)", borderBottom: "1px solid var(--border)" }}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {lojas.map((l) => {
              const m = Number(l.pretendido) - Number(l.compra) - Number(l.juros_saldo);
              return (
                <tr key={l.id}>
                  <td style={{ padding: "9px 12px", fontWeight: 700, borderBottom: "1px solid var(--border)" }}>{l.nome}</td>
                  <td style={{ padding: "9px 12px", textAlign: "right", borderBottom: "1px solid var(--border)" }}>{l.veiculos}</td>
                  <td style={{ padding: "9px 12px", textAlign: "right", borderBottom: "1px solid var(--border)" }}>{BRL(l.compra)}</td>
                  <td style={{ padding: "9px 12px", textAlign: "right", borderBottom: "1px solid var(--border)" }}>{BRL(l.fipe)}</td>
                  <td style={{ padding: "9px 12px", textAlign: "right", borderBottom: "1px solid var(--border)" }}>{BRL(l.pretendido)}</td>
                  <td style={{ padding: "9px 12px", textAlign: "right", color: "#b45309", borderBottom: "1px solid var(--border)" }}>{BRL(l.juros_saldo)}</td>
                  <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: 800, color: m < 0 ? "#b91c1c" : "#059669", borderBottom: "1px solid var(--border)" }}>{BRL(m)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { CalendarClock, Info } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { usePermissaoPropria } from "../lib/permissoes";
import { coberturaPorMes } from "../lib/vencimentos";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const TH = { padding: "10px 12px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0" };
const TD = { padding: "11px 12px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" };
const mesPorExtenso = (ym) => { const [a, m] = ym.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };

/** Vencimentos do estoque: 30 dias após a aquisição; juros de cada mês × margem real disponível dos veículos daquele mês. */
export default function VencimentosEstoque() {
  const perm = usePermissaoPropria();
  const pode = perm.podeVer("ver_valores_financeiros");
  const [linhas, setLinhas] = useState([]);
  const [erro, setErro] = useState(null);
  const [atualizadoEm, setAtualizadoEm] = useState(null);

  useEffect(() => {
    if (!pode || !supabaseConfigurado) return undefined;
    const carregar = async () => {
      const { data, error } = await supabase.rpc("vencimentos_estoque");
      if (error) { setErro(error.message); return; }
      setErro(null);
      setLinhas(coberturaPorMes(data?.veiculos || [], data?.vencimentos || []));
      setAtualizadoEm(new Date());
    };
    carregar();
    const t = setInterval(carregar, 60000);
    const aoVoltar = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", aoVoltar); };
  }, [pode]);

  if (!pode) return null;
  const totalJuros = linhas.reduce((s, l) => s + l.juros, 0);
  const totalLacuna = linhas.reduce((s, l) => s + l.lacuna, 0);

  return (
    <section className="db-card">
      <DbCabeca Icone={CalendarClock} titulo="Vencimentos do estoque" sub={`Juros que vencem por mês e se a margem dos veículos cobre · atualizado às ${atualizadoEm ? atualizadoEm.toLocaleTimeString("pt-BR") : "…"}`} />
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: "#1e293b" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "#1e3a8a", marginBottom: 6 }}><Info size={15} /> Como ler esta tabela</div>
        <div><b>1. Vencimento:</b> cada veículo vence 30 dias após a aquisição. Financiamentos com várias parcelas vencem uma parcela a cada 30 dias.</div>
        <div><b>2. Juros a vencer</b> = soma do juros de todos os veículos que vencem naquele mês.</div>
        <div><b>3. Margem real</b> = valor pretendido − compra − J.E.T até hoje. É a margem que o veículo pode usar para pagar o juros.</div>
        <div><b>4. Cobertura</b> = margem disponível ÷ juros a vencer. Acima de 1x, o mês está coberto.</div>
        <div><b>5. Lacuna</b> = juros − margem. É o valor que precisa de compras futuras para fechar aquele mês.</div>
      </div>

      {erro && <p style={{ color: "#b91c1c", fontWeight: 700 }}>{erro}</p>}
      {!erro && linhas.length === 0 && <p className="db-empty">Nenhum vencimento no estoque.</p>}
      {linhas.length > 0 && (
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
            <thead><tr>
              <th style={{ ...TH, textAlign: "left" }}>Mês do vencimento</th>
              <th style={TH}>Veículos</th>
              <th style={{ ...TH, color: "#b45309" }}>Juros a vencer</th>
              <th style={{ ...TH, color: "#059669" }}>Margem disponível</th>
              <th style={TH}>Cobertura</th>
              <th style={{ ...TH, color: "#b91c1c" }}>Lacuna a cobrir</th>
            </tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.mes}>
                  <td style={{ ...TD, textAlign: "left", fontWeight: 700, textTransform: "capitalize" }}>{mesPorExtenso(l.mes)}
                    <div style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{l.placas.join(", ")}</div></td>
                  <td style={TD}>{l.placas.length}</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{BRL(l.juros)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: l.margem < 0 ? "#b91c1c" : "#059669" }}>{BRL(l.margem)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: l.cobertura != null && l.cobertura < 1 ? "#b91c1c" : "#059669" }}>{l.cobertura == null ? "—" : `${l.cobertura.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x`}</td>
                  <td style={{ ...TD, fontWeight: 800, color: l.lacuna > 0 ? "#b91c1c" : "#059669" }}>{l.lacuna > 0 ? BRL(l.lacuna) : "Coberto"}</td>
                </tr>
              ))}
              <tr style={{ background: "#f8fafc" }}>
                <td style={{ ...TD, textAlign: "left", fontWeight: 800 }}>Total</td>
                <td style={TD}>—</td>
                <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{BRL(totalJuros)}</td>
                <td style={TD}>—</td>
                <td style={TD}>—</td>
                <td style={{ ...TD, fontWeight: 800, color: "#b91c1c" }}>{BRL(totalLacuna)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

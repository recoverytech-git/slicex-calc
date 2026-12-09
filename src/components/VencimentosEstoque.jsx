import { useEffect, useState } from "react";
import { CalendarClock, Info } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { usePermissaoPropria } from "../lib/permissoes";
import { coberturaDual, mesesJanela } from "../lib/vencimentos";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const X = (n) => (n == null ? "—" : `${Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x`);
const TH = { padding: "10px 12px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0" };
const TD = { padding: "11px 12px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" };
const mesPorExtenso = (ym) => { const [a, m] = ym.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };

/** Vencimentos por mês (mínimo 6 meses à frente), com cobertura pela FIPE e pelo valor pretendido. */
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
      const hoje = data?.hoje || new Date().toISOString().slice(0, 10);
      const vencs = data?.vencimentos || [];
      const meses = mesesJanela(hoje, vencs, 6);
      setLinhas(coberturaDual(data?.veiculos || [], vencs, meses, hoje));
      setAtualizadoEm(new Date());
    };
    carregar();
    const t = setInterval(carregar, 60000);
    const aoVoltar = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", aoVoltar); };
  }, [pode]);

  if (!pode) return null;
  const totJ = linhas.reduce((s, l) => s + l.juros, 0);
  const totLF = linhas.reduce((s, l) => s + l.lacunaFipe, 0);
  const totLP = linhas.reduce((s, l) => s + l.lacunaPret, 0);

  return (
    <section className="db-card">
      <DbCabeca Icone={CalendarClock} titulo="Vencimentos do estoque" sub={`Próximos meses e cobertura do juros · atualizado às ${atualizadoEm ? atualizadoEm.toLocaleTimeString("pt-BR") : "…"}`} />
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: "#1e293b" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "#1e3a8a", marginBottom: 6 }}><Info size={15} /> Como ler esta tabela</div>
        <div><b>Vencimento:</b> cada veículo vence 30 dias após a aquisição. Financiamentos com várias parcelas vencem uma parcela a cada 30 dias.</div>
        <div><b>Juros a vencer:</b> soma do juros dos veículos que vencem naquele mês.</div>
        <div><b>Margem pela FIPE</b> = FIPE − compra − J.E.T hoje. <b>Margem pelo pretendido</b> = pretendido − compra − J.E.T hoje.</div>
        <div><b>Cobertura</b> = margem ÷ juros do mês. Acima de 1x, o mês está coberto.</div>
        <div><b>Lacuna</b> = juros − margem. É o que as compras futuras precisam cobrir naquele mês.</div>
      </div>
      {erro && <p style={{ color: "#b91c1c", fontWeight: 700 }}>{erro}</p>}
      {!erro && linhas.length === 0 && <p className="db-empty">Nenhum vencimento no estoque.</p>}
      {linhas.length > 0 && (
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ ...TH, textAlign: "left" }} rowSpan={2}>Mês</th>
                <th style={TH} rowSpan={2}>Veículos</th>
                <th style={{ ...TH, color: "#b45309" }} rowSpan={2}>Juros a vencer</th>
                <th colSpan={3} style={{ ...TH, textAlign: "center", color: "#1d4ed8", borderLeft: "1px solid #e2e8f0" }}>Pela FIPE</th>
                <th colSpan={3} style={{ ...TH, textAlign: "center", color: "#7c3aed", borderLeft: "1px solid #e2e8f0" }}>Pelo pretendido</th>
              </tr>
              <tr>
                <th style={{ ...TH, borderLeft: "1px solid #e2e8f0" }}>Margem</th><th style={TH}>Cobertura</th><th style={{ ...TH, color: "#b91c1c" }}>Lacuna</th>
                <th style={{ ...TH, borderLeft: "1px solid #e2e8f0" }}>Margem</th><th style={TH}>Cobertura</th><th style={{ ...TH, color: "#b91c1c" }}>Lacuna</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.mes} style={{ background: l.vencido ? "#fef2f2" : undefined }}>
                  <td style={{ ...TD, textAlign: "left", fontWeight: 700, textTransform: "capitalize" }}>
                    {mesPorExtenso(l.mes)} {l.vencido && <span style={{ fontSize: 11, color: "#b91c1c", fontWeight: 800 }}>· vencido</span>}
                    <div style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{l.placas.join(", ") || "sem vencimento"}</div>
                  </td>
                  <td style={TD}>{l.qtd}</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{BRL(l.juros)}</td>
                  <td style={{ ...TD, borderLeft: "1px solid #e2e8f0", color: l.margemFipe < 0 ? "#b91c1c" : "#334155" }}>{BRL(l.margemFipe)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: l.cobFipe != null && l.cobFipe < 1 ? "#b91c1c" : "#059669" }}>{X(l.cobFipe)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: l.lacunaFipe > 0 ? "#b91c1c" : "#059669" }}>{l.lacunaFipe > 0 ? BRL(l.lacunaFipe) : "Coberto"}</td>
                  <td style={{ ...TD, borderLeft: "1px solid #e2e8f0", color: l.margemPret < 0 ? "#b91c1c" : "#334155" }}>{BRL(l.margemPret)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: l.cobPret != null && l.cobPret < 1 ? "#b91c1c" : "#059669" }}>{X(l.cobPret)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: l.lacunaPret > 0 ? "#b91c1c" : "#059669" }}>{l.lacunaPret > 0 ? BRL(l.lacunaPret) : "Coberto"}</td>
                </tr>
              ))}
              <tr style={{ background: "#f8fafc" }}>
                <td style={{ ...TD, textAlign: "left", fontWeight: 800 }}>Total do período</td>
                <td style={TD}>—</td>
                <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{BRL(totJ)}</td>
                <td style={TD} colSpan={2}>—</td>
                <td style={{ ...TD, fontWeight: 800, color: "#b91c1c" }}>{BRL(totLF)}</td>
                <td style={TD} colSpan={2}>—</td>
                <td style={{ ...TD, fontWeight: 800, color: "#b91c1c" }}>{BRL(totLP)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

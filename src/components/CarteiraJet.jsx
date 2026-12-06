import { useEffect, useState } from "react";
import { Wallet, Scale } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { usePermissaoPropria } from "../lib/permissoes";
import { useRascunho } from "../lib/rascunho";
import { PERIODOS_JET, capitalEm, resumoCarteira } from "../lib/jetCapital";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const NUM = (n) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const numDigitado = (t) => Number(String(t || "").replace(/\./g, "").replace(",", ".")) || 0;

/** Carrega a carteira e atualiza sozinha (a cada minuto e ao voltar para a aba). */
function useCarteira() {
  const perm = usePermissaoPropria();
  const pode = perm.podeVer("ver_valores_financeiros");
  const [veiculos, setVeiculos] = useState([]);
  const [erro, setErro] = useState(null);
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  useEffect(() => {
    if (!pode || !supabaseConfigurado) return undefined;
    const carregar = async () => {
      const { data, error } = await supabase.rpc("jet_sobre_capital");
      if (error) { setErro(error.message); return; }
      setErro(null);
      setVeiculos(data?.veiculos || []);
      setAtualizadoEm(new Date());
    };
    carregar();
    const t = setInterval(carregar, 60000);
    const aoVoltar = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", aoVoltar); };
  }, [pode]);
  return { pode, veiculos, erro, atualizadoEm };
}

const thNum = { textAlign: "right" };

/** Capital real de cada veículo em cada período (compra + custos + J.E.T). */
export function JetSobreCapital() {
  const { pode, veiculos, erro, atualizadoEm } = useCarteira();
  if (!pode) return null;
  const totais = PERIODOS_JET.map((P) => veiculos.reduce((s, v) => s + capitalEm(v, P), 0));
  return (
    <section className="db-card">
      <DbCabeca Icone={Wallet} titulo="J.E.T sobre o capital" sub={`Capital real de cada veículo em preparação, disponível e reservado. Atualizado ${atualizadoEm ? atualizadoEm.toLocaleTimeString("pt-BR") : "…"}`} />
      {erro && <p className="db-note" style={{ color: "#b91c1c" }}>{erro}</p>}
      {!erro && veiculos.length === 0 && <p className="db-empty">Nenhum veículo em preparação, disponível ou reservado.</p>}
      {veiculos.length > 0 && (
        <div className="db-tbl-wrap" style={{ overflowX: "auto" }}>
          <table className="db-tbl">
            <thead><tr>
              <th>Veículo</th><th style={thNum}>Compra</th><th style={thNum}>Custos</th><th style={thNum}>J.E.T até hoje</th><th style={thNum}>Capital hoje</th>
              {PERIODOS_JET.map((P) => <th key={P} style={thNum}>Em {P} dias</th>)}
            </tr></thead>
            <tbody>
              {veiculos.map((v) => (
                <tr key={v.id}>
                  <td><strong>{v.modelo}</strong> <span style={{ color: "var(--text-dim)" }}>{v.placa}</span></td>
                  <td style={thNum}>{BRL(v.compra)}</td>
                  <td style={thNum}>{BRL(v.custos)}</td>
                  <td style={{ ...thNum, color: "#b45309", fontWeight: 700 }}>{BRL(v.juros_hoje)}</td>
                  <td style={{ ...thNum, fontWeight: 700 }}>{BRL(capitalEm(v, 0))}</td>
                  {PERIODOS_JET.map((P) => <td key={P} style={thNum}>{BRL(capitalEm(v, P))}</td>)}
                </tr>
              ))}
              <tr style={{ borderTop: "2px solid var(--border)" }}>
                <td><strong>Total</strong></td>
                <td style={thNum}><strong>{BRL(veiculos.reduce((s, v) => s + v.compra, 0))}</strong></td>
                <td style={thNum}><strong>{BRL(veiculos.reduce((s, v) => s + v.custos, 0))}</strong></td>
                <td style={{ ...thNum, color: "#b45309" }}><strong>{BRL(veiculos.reduce((s, v) => s + v.juros_hoje, 0))}</strong></td>
                <td style={thNum}><strong>{BRL(veiculos.reduce((s, v) => s + capitalEm(v, 0), 0))}</strong></td>
                {totais.map((t, i) => <td key={i} style={thNum}><strong>{BRL(t)}</strong></td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Ponto de equilíbrio da carteira: margem real por veículo (FIPE e pretendido) e o que cobre o J.E.T em cada período. */
export function PontoEquilibrioCarteira() {
  const { pode, veiculos, erro } = useCarteira();
  const [form, setForm] = useRascunho("custos.carteiraEq", { margem: "", adicionais: "" });
  if (!pode) return null;
  const resumo = resumoCarteira(veiculos, PERIODOS_JET, {
    margemDesejada: numDigitado(form.margem),
    adicionais: Math.round(numDigitado(form.adicionais)),
  });
  return (
    <section className="db-card">
      <DbCabeca Icone={Scale} titulo="Ponto de equilíbrio da carteira" sub="Margem real de cada veículo, separada entre venda pela FIPE e acima da FIPE, e o que cobre o J.E.T em cada período" />
      {erro && <p className="db-note" style={{ color: "#b91c1c" }}>{erro}</p>}

      {veiculos.length > 0 && (
        <div className="db-tbl-wrap" style={{ overflowX: "auto", marginBottom: 16 }}>
          <table className="db-tbl">
            <thead><tr>
              <th>Veículo</th><th style={thNum}>FIPE</th><th style={thNum}>Pretendido</th><th style={thNum}>Capital hoje</th>
              <th style={thNum}>Margem na FIPE</th><th style={thNum}>Margem acima da FIPE</th>
            </tr></thead>
            <tbody>
              {veiculos.map((v) => {
                const cap = capitalEm(v, 0);
                const mF = v.fipe - cap;
                const mP = v.pretendido - cap;
                return (
                  <tr key={v.id}>
                    <td><strong>{v.modelo}</strong> <span style={{ color: "var(--text-dim)" }}>{v.placa}</span></td>
                    <td style={thNum}>{BRL(v.fipe)}</td>
                    <td style={thNum}>{BRL(v.pretendido)}</td>
                    <td style={thNum}>{BRL(cap)}</td>
                    <td style={{ ...thNum, fontWeight: 700, color: mF < 0 ? "#b91c1c" : "#059669" }}>{BRL(mF)}</td>
                    <td style={{ ...thNum, fontWeight: 700, color: mP < 0 ? "#b91c1c" : "#059669" }}>{BRL(mP)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginBottom: 16 }}>
        <div>
          <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 }} htmlFor="eq-margem">Margem desejada por veículo (R$)</label>
          <input id="eq-margem" className="db-input" inputMode="decimal" placeholder="Ex.: 5.000,00" value={form.margem} onChange={(e) => setForm({ ...form, margem: e.target.value })} />
        </div>
        <div>
          <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 }} htmlFor="eq-adic">Veículos a adquirir (previsão)</label>
          <input id="eq-adic" className="db-input" inputMode="numeric" placeholder="Ex.: 3" value={form.adicionais} onChange={(e) => setForm({ ...form, adicionais: e.target.value })} />
        </div>
      </div>

      {veiculos.length > 0 && (
        <div className="db-tbl-wrap" style={{ overflowX: "auto" }}>
          <table className="db-tbl">
            <thead><tr>
              <th>Período</th><th style={thNum}>J.E.T a cobrir</th><th style={thNum}>Margem bruta da carteira</th>
              <th style={thNum}>Resultado líquido</th><th style={thNum}>Cobertura</th>
              <th style={thNum}>Margem média necessária por veículo ({resumo[0]?.N ?? 0} veíc.)</th>
              <th style={thNum}>Veículos para cobrir com a margem desejada</th>
            </tr></thead>
            <tbody>
              {resumo.map((r) => (
                <tr key={r.periodo}>
                  <td><strong>{r.periodo} dias</strong></td>
                  <td style={{ ...thNum, color: "#b45309", fontWeight: 700 }}>{BRL(r.jet)}</td>
                  <td style={thNum}>{BRL(r.margemBruta)}</td>
                  <td style={{ ...thNum, fontWeight: 700, color: r.resultado < 0 ? "#b91c1c" : "#059669" }}>{BRL(r.resultado)}</td>
                  <td style={{ ...thNum, fontWeight: 700, color: r.cobertura != null && r.cobertura < 1 ? "#b91c1c" : "#059669" }}>
                    {r.cobertura == null ? "—" : `${NUM(r.cobertura)}x`}
                  </td>
                  <td style={thNum}>{r.margemNecessaria == null ? "—" : BRL(r.margemNecessaria)}</td>
                  <td style={thNum}>{r.veiculosParaCobrir == null ? "Informe a margem desejada" : `${r.veiculosParaCobrir}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="db-note" style={{ marginTop: 10 }}>Cobertura acima de 1x significa que a margem bruta da carteira paga o J.E.T do período. Abaixo de 1x, falta margem.</p>
    </section>
  );
}

import { useEffect, useState } from "react";
import { Wallet, Scale, Info, Calculator } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { usePermissaoPropria } from "../lib/permissoes";
import { useRascunho } from "../lib/rascunho";
import { PERIODOS_JET, capitalEm, jetEm, resumoCarteira } from "../lib/jetCapital";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const NUM = (n) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const numDigitado = (t) => Number(String(t || "").replace(/\./g, "").replace(",", ".")) || 0;

const COR = { capital: "#2563eb", jet: "#b45309", bom: "#059669", ruim: "#b91c1c", neutro: "#334155" };
const TH = { padding: "10px 12px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0" };
const TD = { padding: "11px 12px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" };
const TDL = { ...TD, textAlign: "left", fontWeight: 600 };

/** Caixa de explicação: título e passos em linguagem simples. */
function Explica({ titulo, children }) {
  return (
    <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 800, color: "#1e3a8a", marginBottom: 8 }}>
        <Info size={15} /> {titulo}
      </div>
      <div style={{ fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>{children}</div>
    </div>
  );
}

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

/** J.E.T sobre o capital: capital = compra + J.E.T; mostra o J.E.T atual logo antes do período de 15 dias. */
export function JetSobreCapital() {
  const { pode, veiculos, erro, atualizadoEm } = useCarteira();
  if (!pode) return null;
  const somar = (f) => veiculos.reduce((s, v) => s + f(v), 0);
  return (
    <section className="db-card">
      <DbCabeca Icone={Wallet} titulo="J.E.T sobre o capital" sub={`Veículos em preparação, disponíveis e reservados · atualizado às ${atualizadoEm ? atualizadoEm.toLocaleTimeString("pt-BR") : "…"}`} />
      <Explica titulo="Como ler esta tabela">
        <div><b>Capital</b> = valor de compra + J.E.T (juros acumulados). Não entram custos adicionais.</div>
        <div><b>J.E.T atual</b> = o que o veículo já acumulou de juros até hoje (juros do mês ÷ 30 × dias em estoque).</div>
        <div><b>Em 15, 30, 60… dias</b> = quanto o capital estará em cada prazo, se o veículo continuar parado. Cada célula é <b>compra + J.E.T daquele prazo</b>; o valor pequeno abaixo é só o J.E.T do prazo.</div>
      </Explica>
      {erro && <p style={{ color: COR.ruim, fontWeight: 700 }}>{erro}</p>}
      {!erro && veiculos.length === 0 && <p className="db-empty">Nenhum veículo em preparação, disponível ou reservado.</p>}
      {veiculos.length > 0 && (
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead>
              <tr>
                <th colSpan={3} style={{ ...TH, textAlign: "left", background: "#f8fafc" }}>Hoje</th>
                <th colSpan={PERIODOS_JET.length} style={{ ...TH, textAlign: "center", background: "#eff6ff", color: COR.capital }}>Capital projetado (compra + J.E.T) em cada prazo</th>
              </tr>
              <tr>
                <th style={{ ...TH, textAlign: "left" }}>Veículo</th>
                <th style={TH}>Compra</th>
                <th style={{ ...TH, color: COR.capital }}>Capital hoje</th>
                <th style={{ ...TH, color: COR.jet, background: "#fffbeb" }}>J.E.T atual</th>
                {PERIODOS_JET.map((P) => <th key={P} style={{ ...TH, color: COR.capital, background: "#f8fafc" }}>{P} dias</th>)}
              </tr>
            </thead>
            <tbody>
              {veiculos.map((v) => (
                <tr key={v.id}>
                  <td style={TDL}>{v.modelo}<div style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{v.placa} · {v.status === "em_preparacao" ? "em preparação" : v.status}</div></td>
                  <td style={TD}>{BRL(v.compra)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: COR.capital }}>{BRL(capitalEm(v, 0))}</td>
                  <td style={{ ...TD, fontWeight: 800, color: COR.jet, background: "#fffbeb" }}>{BRL(jetEm(v, 0))}</td>
                  {PERIODOS_JET.map((P) => (
                    <td key={P} style={TD}>
                      <div style={{ fontWeight: 700, color: COR.capital }}>{BRL(capitalEm(v, P))}</div>
                      <div style={{ fontSize: 11, color: COR.jet }}>J.E.T {BRL(jetEm(v, P))}</div>
                    </td>
                  ))}
                </tr>
              ))}
              <tr style={{ background: "#f8fafc" }}>
                <td style={{ ...TDL, fontWeight: 800 }}>Total da carteira</td>
                <td style={{ ...TD, fontWeight: 800 }}>{BRL(somar((v) => v.compra))}</td>
                <td style={{ ...TD, fontWeight: 800, color: COR.capital }}>{BRL(somar((v) => capitalEm(v, 0)))}</td>
                <td style={{ ...TD, fontWeight: 800, color: COR.jet, background: "#fffbeb" }}>{BRL(somar((v) => jetEm(v, 0)))}</td>
                {PERIODOS_JET.map((P) => <td key={P} style={{ ...TD, fontWeight: 800, color: COR.capital }}>{BRL(somar((v) => capitalEm(v, P)))}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Ponto de equilíbrio da carteira, com o cálculo explicado passo a passo. */
export function PontoEquilibrioCarteira() {
  const { pode, veiculos, erro } = useCarteira();
  const [form, setForm] = useRascunho("custos.carteiraEq", { margem: "", adicionais: "" });
  if (!pode) return null;
  const resumo = resumoCarteira(veiculos, PERIODOS_JET, {
    margemDesejada: numDigitado(form.margem),
    adicionais: Math.round(numDigitado(form.adicionais)),
  });
  const exemplo = resumo.find((r) => r.periodo === 60) || resumo[0];
  const campo = { fontSize: 12, fontWeight: 700, color: "#475569", display: "block", marginBottom: 6 };
  return (
    <section className="db-card">
      <DbCabeca Icone={Scale} titulo="Ponto de equilíbrio da carteira" sub="Quanto cada veículo precisa render para pagar o J.E.T" />

      <Explica titulo="Como o ponto de equilíbrio é calculado">
        <div><b>1. Margem hoje</b> = valor de venda − capital. Se for positiva, a venda hoje dá lucro.</div>
        <div><b>2. Margem bruta da carteira</b> = soma de (valor pretendido − compra). É a margem antes dos juros.</div>
        <div><b>3. J.E.T a cobrir (em um prazo)</b> = soma dos juros de todos os veículos naquele prazo.</div>
        <div><b>4. Cobertura</b> = margem bruta ÷ J.E.T. Acima de <b>1x</b>, a carteira paga os juros. Abaixo, falta margem.</div>
        <div><b>5. Margem média necessária por veículo</b> = J.E.T ÷ número de veículos. É quanto cada um precisa render para pagar os juros.</div>
        <div><b>6. Veículos para cobrir</b> = J.E.T ÷ margem desejada por veículo (arredondado para cima).</div>
        {exemplo && veiculos.length > 0 && (
          <div style={{ marginTop: 10, padding: "10px 12px", background: "#fff", borderRadius: 10, border: "1px solid #bfdbfe" }}>
            <b>Exemplo com os dados atuais ({exemplo.periodo} dias):</b> J.E.T da carteira {BRL(exemplo.jet)} ÷ {exemplo.N} veículo(s) = <b>{BRL(exemplo.margemNecessaria)}</b> de margem por veículo para pagar os juros.
          </div>
        )}
      </Explica>

      {erro && <p style={{ color: COR.ruim, fontWeight: 700 }}>{erro}</p>}

      {veiculos.length > 0 && (
        <>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Margem de cada veículo hoje</div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14, marginBottom: 18 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>Veículo</th>
                <th style={TH}>Capital hoje</th>
                <th style={{ ...TH, color: COR.neutro }}>Venda pela FIPE</th>
                <th style={{ ...TH, color: COR.bom }}>Margem na FIPE</th>
                <th style={{ ...TH, color: COR.neutro }}>Venda pretendido</th>
                <th style={{ ...TH, color: COR.bom }}>Margem acima da FIPE</th>
              </tr></thead>
              <tbody>
                {veiculos.map((v) => {
                  const cap = capitalEm(v, 0);
                  const mF = v.fipe - cap;
                  const mP = v.pretendido - cap;
                  return (
                    <tr key={v.id}>
                      <td style={TDL}>{v.modelo}<div style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{v.placa}</div></td>
                      <td style={TD}>{BRL(cap)}</td>
                      <td style={TD}>{BRL(v.fipe)}</td>
                      <td style={{ ...TD, fontWeight: 800, color: mF < 0 ? COR.ruim : COR.bom }}>{BRL(mF)}</td>
                      <td style={TD}>{BRL(v.pretendido)}</td>
                      <td style={{ ...TD, fontWeight: 800, color: mP < 0 ? COR.ruim : COR.bom }}>{BRL(mP)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14, marginBottom: 16 }}>
            <div>
              <label style={campo} htmlFor="eq-margem"><Calculator size={13} style={{ verticalAlign: "-2px" }} /> Margem desejada por veículo (R$)</label>
              <input id="eq-margem" className="db-input" inputMode="decimal" placeholder="Ex.: 5.000,00" value={form.margem} onChange={(e) => setForm({ ...form, margem: e.target.value })} />
            </div>
            <div>
              <label style={campo} htmlFor="eq-adic">Veículos a adquirir (previsão)</label>
              <input id="eq-adic" className="db-input" inputMode="numeric" placeholder="Ex.: 3" value={form.adicionais} onChange={(e) => setForm({ ...form, adicionais: e.target.value })} />
            </div>
          </div>

          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Quanto a carteira precisa render em cada prazo</div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>Prazo</th>
                <th style={{ ...TH, color: COR.jet }}>J.E.T a cobrir</th>
                <th style={TH}>Margem bruta</th>
                <th style={TH}>Resultado líquido</th>
                <th style={TH}>Cobertura</th>
                <th style={TH}>Margem média por veículo</th>
                <th style={TH}>Veículos para cobrir</th>
              </tr></thead>
              <tbody>
                {resumo.map((r) => (
                  <tr key={r.periodo}>
                    <td style={{ ...TDL, fontWeight: 800 }}>{r.periodo} dias</td>
                    <td style={{ ...TD, fontWeight: 800, color: COR.jet }}>{BRL(r.jet)}</td>
                    <td style={TD}>{BRL(r.margemBruta)}</td>
                    <td style={{ ...TD, fontWeight: 800, color: r.resultado < 0 ? COR.ruim : COR.bom }}>{BRL(r.resultado)}</td>
                    <td style={{ ...TD, fontWeight: 800, color: r.cobertura != null && r.cobertura < 1 ? COR.ruim : COR.bom }}>{r.cobertura == null ? "—" : `${NUM(r.cobertura)}x`}</td>
                    <td style={TD}>{r.margemNecessaria == null ? "—" : BRL(r.margemNecessaria)}</td>
                    <td style={TD}>{r.veiculosParaCobrir == null ? <span style={{ color: "#94a3b8", fontSize: 12 }}>informe a margem</span> : r.veiculosParaCobrir}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ marginTop: 10, fontSize: 12, color: "#64748b" }}>
            Cobertura verde (1x ou mais): a margem da carteira paga o J.E.T do prazo. Vermelha: falta margem.
          </p>
        </>
      )}
    </section>
  );
}

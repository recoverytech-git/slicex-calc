import { useMemo, useRef, useState } from "react";
import { Rocket, CircleDollarSign, Layers, Gauge, TrendingUp, Wallet } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { useAuth } from "../lib/auth";
import { useRascunho } from "../lib/rascunho";
import { cenarioAlavancar, carrosPorFaixa, fipeMedia, vendaAntecipada } from "../lib/alavancar";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const NUM = (n) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const num = (t) => Number(String(t || "").replace(/\./g, "").replace(",", ".")) || 0;
const PRAZOS = [12, 24, 36, 48, 60];

function Kpi({ icone: Icone, rotulo, valor, sub, cor = "#2563eb", fundo = "linear-gradient(135deg,#eff6ff,#ffffff)" }) {
  return (
    <div style={{ background: fundo, border: "1px solid #e2e8f0", borderRadius: 18, padding: "16px 18px", boxShadow: "0 1px 2px rgba(15,23,42,.04), 0 12px 24px -16px rgba(15,23,42,.18)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 800, letterSpacing: 0.8, textTransform: "uppercase", color: "#64748b" }}>
        <span style={{ width: 28, height: 28, borderRadius: 9, background: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", color: cor, boxShadow: "0 1px 2px rgba(15,23,42,.08)" }}><Icone size={15} /></span>
        {rotulo}
      </div>
      <div style={{ fontSize: 24, fontWeight: 800, color: "#0f172a", marginTop: 10, fontVariantNumeric: "tabular-nums", letterSpacing: -0.4 }}>{valor}</div>
      {sub && <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/** Gráfico do saldo devedor. Ao passar o mouse, mostra o mês com saldo, parcela, amortização e juros. */
function GraficoSaldo({ rows, capital }) {
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);
  const W = 640, H = 230, P = 36;
  const n = rows.length;
  const pts = [{ mes: 0, saldo: capital, parcela: 0, amortizacao: 0, juros: 0 }, ...rows];
  const max = Math.max(capital, 1);
  const sx = (i) => P + (n ? (i / n) : 0) * (W - 2 * P);
  const sy = (y) => H - P - (y / max) * (H - 2 * P);
  const linha = pts.map((p, i) => `${i ? "L" : "M"}${sx(i).toFixed(1)},${sy(p.saldo).toFixed(1)}`).join(" ");
  const area = `${linha} L${sx(n).toFixed(1)},${H - P} L${sx(0).toFixed(1)},${H - P} Z`;
  const aoMover = (e) => {
    const el = svgRef.current;
    if (!el || !n) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const idx = Math.round(((x - P) / (W - 2 * P)) * n);
    setHover(Math.min(n, Math.max(0, idx)));
  };
  const h = hover != null ? pts[hover] : null;
  return (
    <div style={{ position: "relative" }}>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block", cursor: "crosshair" }}
        role="img" aria-label="Saldo devedor ao longo do financiamento"
        onMouseMove={aoMover} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="alav-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity=".28" /><stop offset="100%" stopColor="#2563eb" stopOpacity="0" /></linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => <line key={t} x1={P} x2={W - P} y1={sy(max * t)} y2={sy(max * t)} stroke="#e2e8f0" strokeDasharray="4 4" />)}
        <path d={area} fill="url(#alav-area)" />
        <path d={linha} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
        {h && (
          <g>
            <line x1={sx(hover)} x2={sx(hover)} y1={P} y2={H - P} stroke="#334155" strokeDasharray="3 3" />
            <circle cx={sx(hover)} cy={sy(h.saldo)} r="5" fill="#2563eb" stroke="#fff" strokeWidth="2" />
          </g>
        )}
        <text x={P} y={H - 10} fontSize="11" fill="#64748b">mês 0</text>
        <text x={W - P} y={H - 10} fontSize="11" fill="#64748b" textAnchor="end">mês {n}</text>
        <text x={P - 6} y={sy(max) + 4} fontSize="11" fill="#64748b" textAnchor="end">{BRL(max)}</text>
      </svg>
      {h && (
        <div style={{ position: "absolute", top: 8, left: `${Math.min(70, Math.max(0, (sx(hover) / W) * 100 - 12))}%`, background: "#0f172a", color: "#fff", borderRadius: 12, padding: "10px 12px", fontSize: 12, lineHeight: 1.6, boxShadow: "0 12px 24px -10px rgba(15,23,42,.5)", pointerEvents: "none", minWidth: 190 }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>Mês {h.mes}</div>
          <div>Saldo devedor: <b>{BRL(h.saldo)}</b></div>
          {h.mes > 0 && <>
            <div>Parcela: <b>{BRL(h.parcela)}</b></div>
            <div>Amortização: <b>{BRL(h.amortizacao)}</b></div>
            <div>Juros: <b>{BRL(h.juros)}</b></div>
          </>}
        </div>
      )}
    </div>
  );
}

const TH = { padding: "11px 14px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", whiteSpace: "nowrap" };
const TD = { padding: "12px 14px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums", color: "#0f172a" };
const pill = (ok) => ({ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 800, background: ok ? "#ecfdf5" : "#fef2f2", color: ok ? "#047857" : "#b91c1c", border: `1px solid ${ok ? "#a7f3d0" : "#fecaca"}` });

/** Calculadora Alavancar: capital financiado integral, usando o preço médio da faixa de FIPE. */
export default function Alavancar() {
  const { perfil } = useAuth();
  const pode = perfil?.papel === "admin_master";
  const [form, setForm] = useRascunho("custos.alavancar", { capital: "705.000", fipeMin: "30.000", fipeMax: "60.000", passo: "5.000", dep: "30", acima: "0", taxa: "3,9", sistema: "price", meses: "36" });
  const F = useMemo(() => fipeMedia(num(form.fipeMin), num(form.fipeMax)), [form.fipeMin, form.fipeMax]);
  const cen = useMemo(() => cenarioAlavancar({
    capital: num(form.capital), fipe: F, depreciacao: Number(form.dep) || 30, acima: num(form.acima),
    taxa: Number(String(form.taxa).replace(",", ".")) || 3.9, meses: Number(form.meses) || 36, sistema: form.sistema,
  }), [form, F]);
  const faixa = useMemo(() => carrosPorFaixa(num(form.capital), num(form.fipeMin), num(form.fipeMax), num(form.passo) || 5000, Number(form.dep) || 30), [form]);
  const taxaNum = Number(String(form.taxa).replace(",", ".")) || 3.9;
  const antecipada = useMemo(() => vendaAntecipada(cen, taxaNum, [15, 30, 45, 60]), [cen, taxaNum]);
  const venda30 = antecipada.find((x) => x.dias === 30);
  if (!pode) return null;

  const campo = { width: "100%", padding: "11px 13px", borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 14, background: "#fff", color: "#0f172a" };
  const rot = { fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", display: "block", marginBottom: 6 };
  const secao = (t) => <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", margin: "22px 0 10px", letterSpacing: 0.2 }}>{t}</div>;

  return (
    <section className="db-card" style={{ padding: 22 }}>
      <DbCabeca Icone={Rocket} titulo="Calculadora Alavancar" sub="Simule o capital financiado integral. O preço médio da faixa de FIPE define o carro de referência." />

      {secao("1. Dados da simulação")}
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <div><label style={rot} htmlFor="al-cap">Capital financiado (R$)</label><input id="al-cap" style={campo} value={form.capital} onChange={(e) => setForm({ ...form, capital: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-min">FIPE mínima (R$)</label><input id="al-min" style={campo} value={form.fipeMin} onChange={(e) => setForm({ ...form, fipeMin: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-max">FIPE máxima (R$)</label><input id="al-max" style={campo} value={form.fipeMax} onChange={(e) => setForm({ ...form, fipeMax: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-passo">Passo da faixa (R$)</label><input id="al-passo" style={campo} value={form.passo} onChange={(e) => setForm({ ...form, passo: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-dep">Depreciação</label>
          <select id="al-dep" style={campo} value={form.dep} onChange={(e) => setForm({ ...form, dep: e.target.value })}>
            <option value="30">30%</option><option value="20">20%</option><option value="15">15%</option>
          </select></div>
        <div><label style={rot} htmlFor="al-acima">Pretendido acima da FIPE (R$)</label><input id="al-acima" style={campo} value={form.acima} onChange={(e) => setForm({ ...form, acima: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-meses">Prazo (meses)</label>
          <select id="al-meses" style={campo} value={form.meses} onChange={(e) => setForm({ ...form, meses: e.target.value })}>
            {PRAZOS.map((m) => <option key={m} value={m}>{m} meses</option>)}
          </select></div>
        <div><label style={rot} htmlFor="al-taxa">Taxa mensal (%)</label><input id="al-taxa" style={campo} value={form.taxa} onChange={(e) => setForm({ ...form, taxa: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-sis">Sistema</label>
          <select id="al-sis" style={campo} value={form.sistema} onChange={(e) => setForm({ ...form, sistema: e.target.value })}>
            <option value="price">Price</option><option value="sac">SAC</option>
          </select></div>
      </div>
      <div style={{ marginTop: 12, fontSize: 13, color: "#475569" }}>Referência usada: <b>preço médio da faixa</b> de {BRL(F)} (média entre {BRL(num(form.fipeMin))} e {BRL(num(form.fipeMax))}).</div>

      {!cen && <p style={{ marginTop: 16, color: "#64748b" }}>Informe capital, faixa de FIPE e prazo para simular.</p>}

      {cen && (
        <>
          {secao("2. Resultado")}
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
            <Kpi icone={Wallet} rotulo="Capital integral" valor={BRL(num(form.capital))} sub={`${cen.meses} meses · ${form.sistema.toUpperCase()}`} />
            <Kpi icone={CircleDollarSign} rotulo="Parcela inicial" valor={BRL(cen.parcelaInicial)} sub={form.sistema === "price" ? "parcela fixa (Price)" : "primeira parcela (SAC)"} cor="#b45309" fundo="linear-gradient(135deg,#fffbeb,#ffffff)" />
            <Kpi icone={TrendingUp} rotulo="Juros totais" valor={BRL(cen.jurosTotal)} sub={`total pago ${BRL(cen.totalPago)}`} cor="#b91c1c" fundo="linear-gradient(135deg,#fef2f2,#ffffff)" />
            <Kpi icone={Layers} rotulo="Carros com o capital" valor={`${cen.carros}`} sub={`equivalente a ${NUM(cen.carrosEq)} · sobra ${BRL(cen.saldoNaoAlocado)}`} cor="#7c3aed" fundo="linear-gradient(135deg,#f5f3ff,#ffffff)" />
            <Kpi icone={Gauge} rotulo="Compra por carro" valor={BRL(cen.compra)} sub={`preço médio ${BRL(F)} − ${form.dep}%`} />
            <Kpi icone={CircleDollarSign} rotulo="Carros por mês (venda em 30 dias)" valor={`${venda30?.carrosPorMes ?? "—"}`} sub={`parcela ÷ margem líquida de ${BRL(venda30?.margemLiqCarro ?? 0)} por carro (já desconta o juros até a venda)`} cor="#1d4ed8" fundo="linear-gradient(135deg,#eff6ff,#ffffff)" />
            <Kpi icone={TrendingUp} rotulo="Margem bruta total" valor={BRL(cen.margemBrutaTotal)} sub="todos os carros do capital" cor="#059669" fundo="linear-gradient(135deg,#ecfdf5,#ffffff)" />
            <Kpi icone={CircleDollarSign} rotulo="Margem líquida (juros do financiamento inteiro)" valor={BRL(cen.margemLiquida)} sub={cen.cobreJuros ? "a margem cobre o juros total" : "a margem NÃO cobre o juros total"} cor={cen.margemLiquida < 0 ? "#b91c1c" : "#059669"} fundo={cen.margemLiquida < 0 ? "linear-gradient(135deg,#fef2f2,#ffffff)" : "linear-gradient(135deg,#ecfdf5,#ffffff)"} />
          </div>

          {secao("3. Saldo devedor ao longo do prazo (passe o mouse no gráfico)")}
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 18, padding: 18, boxShadow: "0 12px 24px -18px rgba(15,23,42,.25)" }}>
            <GraficoSaldo rows={cen.rows} capital={num(form.capital)} />
          </div>

          {secao("4. Resumo da operação")}
          <div className="db-tbl-wrap" style={{ border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={{ ...TH, textAlign: "left" }}>Indicador</th><th style={TH}>Valor</th><th style={{ ...TH, textAlign: "left" }}>Como é calculado</th></tr></thead>
              <tbody>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Margem bruta por carro</td><td style={TD}>{BRL(cen.margemBrutaCarro)}</td><td style={{ ...TD, textAlign: "left", color: "#64748b" }}>venda − compra</td></tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Parcela mensal</td><td style={{ ...TD, color: "#b45309", fontWeight: 800 }}>{BRL(cen.parcelaInicial)}</td><td style={{ ...TD, textAlign: "left", color: "#64748b" }}>calculadora de financiamento ({form.sistema.toUpperCase()})</td></tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Carros por mês para cobrir a parcela</td><td style={{ ...TD, fontWeight: 800, color: "#1d4ed8" }}>{cen.carrosPorMes ?? "—"}</td><td style={{ ...TD, textAlign: "left", color: "#64748b" }}>parcela ÷ margem bruta por carro, arredondado para cima</td></tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Margem bruta total</td><td style={{ ...TD, color: "#059669", fontWeight: 800 }}>{BRL(cen.margemBrutaTotal)}</td><td style={{ ...TD, textAlign: "left", color: "#64748b" }}>carros equivalentes × margem bruta por carro</td></tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Juros totais do financiamento</td><td style={{ ...TD, color: "#b91c1c", fontWeight: 800 }}>{BRL(cen.jurosTotal)}</td><td style={{ ...TD, textAlign: "left", color: "#64748b" }}>soma dos juros de todas as parcelas</td></tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Margem líquida (juros do financiamento inteiro)</td><td style={{ ...TD, fontWeight: 800, color: cen.margemLiquida < 0 ? "#b91c1c" : "#059669" }}>{BRL(cen.margemLiquida)}</td><td style={{ ...TD, textAlign: "left", color: "#64748b" }}>margem bruta total − juros totais</td></tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>A margem cobre o juros?</td><td style={TD}><span style={pill(cen.cobreJuros)}>{cen.cobreJuros ? "Sim" : "Não"}</span></td><td style={{ ...TD, textAlign: "left", color: "#64748b" }}>compara margem bruta total com juros totais</td></tr>
              </tbody>
            </table>
          </div>
          {!cen.cobreJuros && <p style={{ marginTop: 10, color: "#b91c1c", fontWeight: 700 }}>Atenção: com esta margem por carro, o financiamento só fecha se os carros forem vendidos mais rápido ou se a margem por carro for maior.</p>}

          {secao("5. Venda antecipada: cada carro vendido em 15 a 60 dias")}
          <div className="db-tbl-wrap" style={{ border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>Indicador</th>
                {antecipada.map((x) => <th key={x.dias} style={TH}>Venda em {x.dias} dias</th>)}
              </tr></thead>
              <tbody>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Juros até a venda (por carro)</td>{antecipada.map((x) => <td key={x.dias} style={{ ...TD, color: "#b45309" }}>{BRL(x.jurosCarro)}</td>)}</tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Margem líquida por carro</td>{antecipada.map((x) => <td key={x.dias} style={{ ...TD, fontWeight: 800, color: x.margemLiqCarro < 0 ? "#b91c1c" : "#059669" }}>{BRL(x.margemLiqCarro)}</td>)}</tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Carros por mês para cobrir a parcela</td>{antecipada.map((x) => <td key={x.dias} style={{ ...TD, fontWeight: 800, color: "#1d4ed8" }}>{x.carrosPorMes ?? "—"}</td>)}</tr>
                <tr><td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>Margem líquida total (todos os carros)</td>{antecipada.map((x) => <td key={x.dias} style={{ ...TD, fontWeight: 800, color: x.margemLiqTotal < 0 ? "#b91c1c" : "#059669" }}>{BRL(x.margemLiqTotal)}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>Juros até a venda = compra × taxa ÷ 30 × dias. Quanto mais cedo o carro sai, menos juros ele consome e mais margem sobra para pagar a parcela.</p>

          {secao("6. Quantidade de veículos por faixa de FIPE (mesmo capital)")}
          <div className="db-tbl-wrap" style={{ border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>FIPE</th><th style={TH}>Compra</th><th style={TH}>Carros (inteiros)</th><th style={TH}>Carros (equivalentes)</th>
              </tr></thead>
              <tbody>
                {faixa.map((x) => {
                  const destaque = Math.abs(x.fipe - F) < 1;
                  return (
                    <tr key={x.fipe} style={{ background: destaque ? "#eff6ff" : undefined }}>
                      <td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>{BRL(x.fipe)}{destaque && <span style={{ marginLeft: 8, fontSize: 11, color: "#1d4ed8", fontWeight: 800 }}>referência</span>}</td>
                      <td style={TD}>{BRL(x.compra)}</td>
                      <td style={{ ...TD, fontWeight: 800, color: "#7c3aed" }}>{x.inteiros}</td>
                      <td style={TD}>{NUM(x.carros)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: 10 }}>A linha destacada é o preço médio usado nos resultados acima.</p>
        </>
      )}
    </section>
  );
}

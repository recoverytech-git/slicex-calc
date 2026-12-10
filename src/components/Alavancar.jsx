import { useMemo } from "react";
import { Rocket, CircleDollarSign, Layers, Gauge, TrendingUp, Wallet } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { useAuth } from "../lib/auth";
import { useRascunho } from "../lib/rascunho";
import { cenarioAlavancar, carrosPorFaixa } from "../lib/alavancar";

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

/** Gráfico do saldo devedor do financiamento (área + linha), no estilo da calculadora de financiamento. */
function GraficoSaldo({ rows }) {
  const W = 640, H = 200, P = 28;
  const pts = [{ x: 0, y: rows.length ? rows[0].saldo + rows[0].amortizacao : 0 }, ...rows.map((r) => ({ x: r.mes, y: r.saldo }))];
  const max = Math.max(...pts.map((p) => p.y), 1);
  const sx = (x) => P + (x / Math.max(rows.length, 1)) * (W - 2 * P);
  const sy = (y) => H - P - (y / max) * (H - 2 * P);
  const linha = pts.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ");
  const area = `${linha} L${sx(rows.length).toFixed(1)},${H - P} L${sx(0).toFixed(1)},${H - P} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} role="img" aria-label="Saldo devedor ao longo do financiamento">
      <defs>
        <linearGradient id="alav-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity=".28" /><stop offset="100%" stopColor="#2563eb" stopOpacity="0" /></linearGradient>
      </defs>
      {[0, 0.5, 1].map((t) => <line key={t} x1={P} x2={W - P} y1={sy(max * t)} y2={sy(max * t)} stroke="#e2e8f0" strokeDasharray="4 4" />)}
      <path d={area} fill="url(#alav-area)" />
      <path d={linha} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" />
      <text x={P} y={H - 8} fontSize="11" fill="#64748b">mês 0</text>
      <text x={W - P} y={H - 8} fontSize="11" fill="#64748b" textAnchor="end">mês {rows.length}</text>
      <text x={P} y={sy(max) - 6} fontSize="11" fill="#64748b">{BRL(max)}</text>
    </svg>
  );
}

/** Calculadora Alavancar: capital financiado integral, parcela e juros, carros e margem, com faixa de FIPE. */
export default function Alavancar() {
  const { perfil } = useAuth();
  const pode = perfil?.papel === "admin_master";
  const [form, setForm] = useRascunho("custos.alavancar", { capital: "705.000", fipeMin: "30.000", fipeMax: "60.000", passo: "5.000", fipe: "60.000", dep: "30", acima: "0", taxa: "3,9", sistema: "price", meses: "36" });
  const F = num(form.fipe);
  const cen = useMemo(() => cenarioAlavancar({
    capital: num(form.capital), fipe: F, depreciacao: Number(form.dep) || 30, acima: num(form.acima),
    taxa: Number(String(form.taxa).replace(",", ".")) || 3.9, meses: Number(form.meses) || 36, sistema: form.sistema,
  }), [form, F]);
  const faixa = useMemo(() => carrosPorFaixa(num(form.capital), num(form.fipeMin), num(form.fipeMax), num(form.passo) || 5000, Number(form.dep) || 30), [form]);
  if (!pode) return null;

  const campo = { width: "100%", padding: "11px 13px", borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 14, background: "#fff", color: "#0f172a" };
  const rot = { fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", display: "block", marginBottom: 6 };
  const secao = (t) => <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", margin: "22px 0 10px", letterSpacing: 0.2 }}>{t}</div>;

  return (
    <section className="db-card" style={{ padding: 22 }}>
      <DbCabeca Icone={Rocket} titulo="Calculadora Alavancar" sub="Simule o capital financiado integral e veja quantos carros ele compra, quanto custa a parcela e quanta margem os carros geram" />

      {secao("1. Dados da simulação")}
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <div><label style={rot} htmlFor="al-cap">Capital financiado (R$)</label><input id="al-cap" style={campo} value={form.capital} onChange={(e) => setForm({ ...form, capital: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-meses">Prazo (meses)</label>
          <select id="al-meses" style={campo} value={form.meses} onChange={(e) => setForm({ ...form, meses: e.target.value })}>
            {PRAZOS.map((m) => <option key={m} value={m}>{m} meses</option>)}
          </select></div>
        <div><label style={rot} htmlFor="al-taxa">Taxa mensal (%)</label><input id="al-taxa" style={campo} value={form.taxa} onChange={(e) => setForm({ ...form, taxa: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-sis">Sistema</label>
          <select id="al-sis" style={campo} value={form.sistema} onChange={(e) => setForm({ ...form, sistema: e.target.value })}>
            <option value="price">Price</option><option value="sac">SAC</option>
          </select></div>
        <div><label style={rot} htmlFor="al-fipe">FIPE de referência (R$)</label><input id="al-fipe" style={campo} value={form.fipe} onChange={(e) => setForm({ ...form, fipe: e.target.value })} /></div>
        <div><label style={rot} htmlFor="al-dep">Depreciação</label>
          <select id="al-dep" style={campo} value={form.dep} onChange={(e) => setForm({ ...form, dep: e.target.value })}>
            <option value="30">30%</option><option value="20">20%</option><option value="15">15%</option>
          </select></div>
        <div><label style={rot} htmlFor="al-acima">Pretendido acima da FIPE (R$)</label><input id="al-acima" style={campo} value={form.acima} onChange={(e) => setForm({ ...form, acima: e.target.value })} /></div>
      </div>

      {!cen && <p style={{ marginTop: 16, color: "#64748b" }}>Informe capital, FIPE e prazo para simular.</p>}

      {cen && (
        <>
          {secao("2. Resultado do capital")}
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
            <Kpi icone={Wallet} rotulo="Capital integral" valor={BRL(num(form.capital))} sub={`${cen.meses} meses · ${form.sistema.toUpperCase()}`} />
            <Kpi icone={CircleDollarSign} rotulo="Parcela inicial" valor={BRL(cen.parcelaInicial)} sub={form.sistema === "price" ? "parcela fixa (Price)" : "primeira parcela (SAC)"} cor="#b45309" fundo="linear-gradient(135deg,#fffbeb,#ffffff)" />
            <Kpi icone={TrendingUp} rotulo="Juros totais" valor={BRL(cen.jurosTotal)} sub={`total pago ${BRL(cen.totalPago)}`} cor="#b91c1c" fundo="linear-gradient(135deg,#fef2f2,#ffffff)" />
            <Kpi icone={Layers} rotulo="Carros (inteiros)" valor={`${cen.carros}`} sub={`equivalente a ${NUM(cen.carrosEq)} carros · sobra ${BRL(cen.saldoNaoAlocado)}`} cor="#7c3aed" fundo="linear-gradient(135deg,#f5f3ff,#ffffff)" />
          </div>

          {secao("3. Carros e margem")}
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
            <Kpi icone={Gauge} rotulo="Compra por carro" valor={BRL(cen.compra)} sub={`FIPE ${BRL(F)} − ${form.dep}%`} />
            <Kpi icone={TrendingUp} rotulo="Margem bruta por carro" valor={BRL(cen.margemBrutaCarro)} sub="venda − compra" cor="#059669" fundo="linear-gradient(135deg,#ecfdf5,#ffffff)" />
            <Kpi icone={Layers} rotulo="Margem bruta total" valor={BRL(cen.margemBrutaTotal)} sub="todos os carros do capital" cor="#059669" fundo="linear-gradient(135deg,#ecfdf5,#ffffff)" />
            <Kpi icone={CircleDollarSign} rotulo="Margem líquida (após juros)" valor={BRL(cen.margemLiquida)} sub={cen.cobreJuros ? "a margem cobre o juros total" : "a margem NÃO cobre o juros total"} cor={cen.margemLiquida < 0 ? "#b91c1c" : "#059669"} fundo={cen.margemLiquida < 0 ? "linear-gradient(135deg,#fef2f2,#ffffff)" : "linear-gradient(135deg,#ecfdf5,#ffffff)"} />
          </div>

          {secao("4. Quantos carros vender para pagar a parcela")}
          <div style={{ background: "linear-gradient(135deg,#eff6ff,#ffffff)", border: "1px solid #bfdbfe", borderRadius: 18, padding: "18px 20px", fontSize: 14, lineHeight: 1.75, color: "#1e293b" }}>
            <div>• Cada carro vendido gera <b>{BRL(cen.margemBrutaCarro)}</b> de margem bruta.</div>
            <div>• Para pagar a parcela de <b>{BRL(cen.parcelaInicial)}</b> por mês, é preciso vender <b style={{ color: "#1d4ed8" }}>{cen.carrosPorMes ?? "—"} carro(s) por mês</b>.</div>
            <div>• Em {cen.meses} meses, a margem bruta total ({BRL(cen.margemBrutaTotal)}) {cen.cobreJuros ? "cobre" : "não cobre"} os juros totais ({BRL(cen.jurosTotal)}).</div>
            {!cen.cobreJuros && <div style={{ color: "#b91c1c", fontWeight: 700 }}>Atenção: com esta margem, o financiamento só fecha se a venda for mais rápida ou se a margem por carro for maior.</div>}
          </div>

          {secao("5. Saldo devedor ao longo do prazo")}
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 18, padding: 16 }}>
            <GraficoSaldo rows={cen.rows} />
          </div>

          {secao("6. Mesma verba, outras FIPEs (faixa)")}
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <div><label style={rot} htmlFor="al-min">FIPE mínima (R$)</label><input id="al-min" style={campo} value={form.fipeMin} onChange={(e) => setForm({ ...form, fipeMin: e.target.value })} /></div>
            <div><label style={rot} htmlFor="al-max">FIPE máxima (R$)</label><input id="al-max" style={campo} value={form.fipeMax} onChange={(e) => setForm({ ...form, fipeMax: e.target.value })} /></div>
            <div><label style={rot} htmlFor="al-passo">Passo (R$)</label><input id="al-passo" style={campo} value={form.passo} onChange={(e) => setForm({ ...form, passo: e.target.value })} /></div>
          </div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 16, marginTop: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 620 }}>
              <thead><tr>
                {["FIPE", "Compra", "Carros (inteiros)", "Carros (equivalentes)"].map((h) => <th key={h} style={{ padding: "11px 14px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {faixa.map((x) => (
                  <tr key={x.fipe} style={{ background: x.fipe === F ? "#eff6ff" : undefined }}>
                    <td style={{ padding: "11px 14px", textAlign: "right", fontWeight: 700, borderBottom: "1px solid #f1f5f9" }}>{BRL(x.fipe)}</td>
                    <td style={{ padding: "11px 14px", textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>{BRL(x.compra)}</td>
                    <td style={{ padding: "11px 14px", textAlign: "right", fontWeight: 800, color: "#7c3aed", borderBottom: "1px solid #f1f5f9" }}>{x.inteiros}</td>
                    <td style={{ padding: "11px 14px", textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>{NUM(x.carros)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: 10 }}>A linha destacada é a FIPE informada. Carros equivalentes consideram o capital inteiro, sem sobra.</p>
        </>
      )}
    </section>
  );
}

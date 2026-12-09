import { useState } from "react";
import { Rocket } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { useAuth } from "../lib/auth";
import { useRascunho } from "../lib/rascunho";
import { cenarioAlavancar } from "../lib/alavancar";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const LBL = { fontSize: 12, fontWeight: 700, color: "#475569", display: "block", marginBottom: 6 };
const TH = { padding: "10px 12px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0" };
const TD = { padding: "11px 12px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" };
const num = (t) => Number(String(t || "").replace(/\./g, "").replace(",", ".")) || 0;
const PRAZOS = [1, 12, 24, 36, 48, 60];

/** Alavancar: simula cenários de capital acima do estoque atual, com a parcela mensal e a margem. Só administrador. */
export default function Alavancar() {
  const { perfil } = useAuth();
  const pode = perfil?.papel === "admin_master";
  const [form, setForm] = useRascunho("custos.alavancar", { capital: "300.000", fipe: "60.000", dep: "30", acima: "4.000", taxa: "3,9", sistema: "price" });
  const [cenarios] = useState(null);
  if (!pode) return null;

  const capital = num(form.capital);
  const fipe = num(form.fipe);
  const dep = Number(form.dep) || 30;
  const acima = num(form.acima);
  const taxa = Number(String(form.taxa).replace(",", ".")) || 3.9;
  const linhas = PRAZOS.map((m) => ({ m, r: cenarioAlavancar({ capital, fipe, depreciacao: dep, acima, taxa, meses: m, sistema: form.sistema }) })).filter((x) => x.r);

  return (
    <section className="db-card">
      <DbCabeca Icone={Rocket} titulo="Calculadora Alavancar" sub="Simule cenários de capital acima do estoque atual, com parcela mensal, juros e margem" />

      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: "#1e293b" }}>
        <div style={{ fontWeight: 800, color: "#1e3a8a", marginBottom: 6 }}>Como o cenário é calculado</div>
        <div><b>1. Carros:</b> capital ÷ compra de um carro (FIPE − depreciação). Cada carro é financiado 100%.</div>
        <div><b>2. Parcela:</b> calculada pela calculadora de financiamento (Price ou SAC), no prazo escolhido.</div>
        <div><b>3. Parcela mensal total:</b> parcela de um carro × número de carros. É o caixa que sai todo mês.</div>
        <div><b>4. Margem:</b> venda − compra − juros totais do financiamento, pela FIPE e pelo pretendido.</div>
        <div><b>5. Margem mensal média:</b> margem ÷ prazo. Quanto da parcela mensal essa margem cobre em média.</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 16 }}>
        <div><label style={LBL} htmlFor="al-capital">Capital disponível (R$)</label><input id="al-capital" className="db-input" value={form.capital} onChange={(e) => setForm({ ...form, capital: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="al-fipe">FIPE de referência (R$)</label><input id="al-fipe" className="db-input" value={form.fipe} onChange={(e) => setForm({ ...form, fipe: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="al-dep">Depreciação</label>
          <select id="al-dep" className="db-input" value={form.dep} onChange={(e) => setForm({ ...form, dep: e.target.value })}>
            <option value="30">30%</option><option value="20">20%</option><option value="15">15%</option>
          </select></div>
        <div><label style={LBL} htmlFor="al-acima">Pretendido acima da FIPE (R$)</label><input id="al-acima" className="db-input" value={form.acima} onChange={(e) => setForm({ ...form, acima: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="al-taxa">Taxa mensal (%)</label><input id="al-taxa" className="db-input" value={form.taxa} onChange={(e) => setForm({ ...form, taxa: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="al-sis">Sistema</label>
          <select id="al-sis" className="db-input" value={form.sistema} onChange={(e) => setForm({ ...form, sistema: e.target.value })}>
            <option value="price">Price</option><option value="sac">SAC</option>
          </select></div>
      </div>

      {linhas.length === 0 && <p className="db-empty">Informe capital, FIPE e depreciação para simular.</p>}
      {linhas.length > 0 && (
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1000 }}>
            <thead><tr>
              <th style={{ ...TH, textAlign: "left" }}>Prazo</th>
              <th style={TH}>Carros</th>
              <th style={TH}>Capital usado</th>
              <th style={{ ...TH, color: "#b45309" }}>Parcela mensal total</th>
              <th style={{ ...TH, color: "#b45309" }}>Juros totais</th>
              <th style={{ ...TH, color: "#1d4ed8" }}>Margem · FIPE</th>
              <th style={{ ...TH, color: "#7c3aed" }}>Margem · pretendido</th>
              <th style={TH}>Margem mensal média (pretendido)</th>
            </tr></thead>
            <tbody>
              {linhas.map(({ m, r }) => (
                <tr key={m}>
                  <td style={{ ...TD, textAlign: "left", fontWeight: 800 }}>{m} {m === 1 ? "mês (à vista do financiamento)" : "meses"}</td>
                  <td style={{ ...TD, fontWeight: 800 }}>{r.carros}</td>
                  <td style={TD}>{BRL(r.capitalUsado)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{BRL(r.parcelaMensalTotal)}</td>
                  <td style={{ ...TD, color: "#b45309" }}>{BRL(r.jurosTotal)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: r.margemFipe < 0 ? "#b91c1c" : "#059669" }}>{BRL(r.margemFipe)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: r.margemPret < 0 ? "#b91c1c" : "#059669" }}>{BRL(r.margemPret)}</td>
                  <td style={{ ...TD, fontWeight: 800, color: r.margemMensal < r.parcelaMensalTotal ? "#b91c1c" : "#059669" }}>{BRL(r.margemMensal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p style={{ fontSize: 12, color: "#64748b", marginTop: 10 }}>Margem mensal média em verde quando cobre a parcela mensal total (margem por mês maior que a parcela total de referência de um mês).</p>
    </section>
  );
}

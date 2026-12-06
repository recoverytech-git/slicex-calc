import { useState } from "react";
import { Percent } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { usePermissaoPropria } from "../lib/permissoes";
import { useRascunho } from "../lib/rascunho";
import { cenarioDesconto } from "../lib/descontos";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PCT = (n) => `${Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const LABEL = { fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 };

function Bloco({ titulo, base, c }) {
  const cor = (v) => (v < 0 ? "#b91c1c" : "#059669");
  return (
    <div className="db-card" style={{ padding: 16, boxShadow: "none" }}>
      <div className="db-h3" style={{ fontSize: 14, marginBottom: 8 }}>{titulo} · base {BRL(base)}</div>
      <div className="db-tbl-wrap">
        <table className="db-tbl">
          <thead><tr><th>Indicador</th><th className="db-r">Sem desconto</th><th className="db-r">Com desconto</th></tr></thead>
          <tbody>
            <tr><td>Preço de venda</td><td className="db-r">{BRL(c.sem.venda)}</td><td className="db-r">{BRL(c.com.venda)}</td></tr>
            <tr><td>Lucro líquido (à vista)</td><td className="db-r" style={{ color: cor(c.sem.lucroAvista) }}>{BRL(c.sem.lucroAvista)}</td><td className="db-r" style={{ color: cor(c.com.lucroAvista), fontWeight: 800 }}>{BRL(c.com.lucroAvista)}</td></tr>
            <tr><td>Margem líquida</td><td className="db-r">{PCT(c.sem.margemAvista)}</td><td className="db-r">{PCT(c.com.margemAvista)}</td></tr>
            <tr><td>Lucro líquido (financiado)</td><td className="db-r" style={{ color: cor(c.sem.lucroFinanciado) }}>{BRL(c.sem.lucroFinanciado)}</td><td className="db-r" style={{ color: cor(c.com.lucroFinanciado) }}>{BRL(c.com.lucroFinanciado)}</td></tr>
          </tbody>
        </table>
      </div>
      <p style={{ margin: "10px 0 0", fontSize: 13, fontWeight: 700, color: "#b91c1c" }}>Impacto no lucro: {BRL(c.impactoLucro)} ({c.desconto > 0 ? `desconto de ${BRL(c.desconto)}` : "sem desconto"})</p>
    </div>
  );
}

/** Efeito do desconto nas duas formas de venda (FIPE e pretendido), lado a lado. Visível pela permissão "simulação de desconto". */
export default function SimulacaoDesconto({ fipe, compra, pretendido, custos, juros }) {
  const perm = usePermissaoPropria();
  const [form, setForm] = useRascunho("sim.desconto", { modo: "valor", valor: "" });
  const [, forcar] = useState(0);
  if (!perm.podeVer("ver_simulacao_desconto")) return null;
  const F = Number(fipe) || 0;
  const P = Number(pretendido) || 0;
  if (!F && !P) return null;

  const valorNum = Number(String(form.valor).replace(/\./g, "").replace(",", ".")) || 0;
  const args = { fipe: F, compra, custos, juros, modo: form.modo, valor: valorNum };
  const cFipe = cenarioDesconto({ ...args, base: F });
  const cPret = cenarioDesconto({ ...args, base: P });

  return (
    <section className="db-card" style={{ marginBottom: 16 }}>
      <DbCabeca Icone={Percent} titulo="Simulação de desconto" sub="Efeito do desconto no lucro e na margem, com e sem o desconto, para a venda pela FIPE e pelo valor pretendido" />
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 14 }}>
        <div>
          <label style={LABEL} htmlFor="desc-modo">Tipo do desconto</label>
          <select id="desc-modo" className="db-input" value={form.modo} onChange={(e) => setForm({ ...form, modo: e.target.value })}>
            <option value="valor">Em reais (R$)</option>
            <option value="pct">Em porcentagem (%)</option>
          </select>
        </div>
        <div>
          <label style={LABEL} htmlFor="desc-valor">{form.modo === "pct" ? "Desconto (%)" : "Desconto (R$)"}</label>
          <input id="desc-valor" className="db-input" inputMode="decimal" placeholder={form.modo === "pct" ? "Ex.: 3" : "Ex.: 1.500,00"} value={form.valor} onChange={(e) => { setForm({ ...form, valor: e.target.value }); forcar((n) => n + 1); }} />
        </div>
      </div>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
        {F > 0 && <Bloco titulo="Venda pela FIPE" base={F} c={cFipe} />}
        {P > 0 && <Bloco titulo="Venda pelo valor pretendido" base={P} c={cPret} />}
      </div>
    </section>
  );
}

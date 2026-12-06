import { useState } from "react";
import { Percent } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { usePermissaoPropria } from "../lib/permissoes";
import { useRascunho } from "../lib/rascunho";
import { cenarioDesconto } from "../lib/descontos";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PCT = (n) => `${Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const LABEL_DB = { fontSize: 12, fontWeight: 700, color: "var(--text-dim)", display: "block", marginBottom: 6 };
const COR = (v) => (v < 0 ? "#b91c1c" : "#059669");

/** Uma linha de indicador: rótulo, valor sem desconto e valor com desconto. */
function Linha({ rot, sem, com, corSem, corCom, destaque }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 8, alignItems: "center", padding: "9px 0", borderBottom: "1px solid #f1f5f9", fontSize: 13 }}>
      <span style={{ color: "#64748b" }}>{rot}</span>
      <strong style={{ textAlign: "right", color: corSem || "#0f172a", fontWeight: destaque ? 700 : 600 }}>{sem}</strong>
      <strong style={{ textAlign: "right", color: corCom || "#0f172a", fontWeight: destaque ? 800 : 600 }}>{com}</strong>
    </div>
  );
}

function Bloco({ titulo, base, c, variante }) {
  const sd = variante === "sd";
  const corpo = (
    <>
      <Linha rot="Preço de venda" sem={BRL(c.sem.venda)} com={BRL(c.com.venda)} />
      <Linha rot="Lucro líquido (à vista)" sem={BRL(c.sem.lucroAvista)} com={BRL(c.com.lucroAvista)} corSem={COR(c.sem.lucroAvista)} corCom={COR(c.com.lucroAvista)} destaque />
      <Linha rot="Margem líquida" sem={PCT(c.sem.margemAvista)} com={PCT(c.com.margemAvista)} />
      <Linha rot="Lucro líquido (financiado)" sem={BRL(c.sem.lucroFinanciado)} com={BRL(c.com.lucroFinanciado)} corSem={COR(c.sem.lucroFinanciado)} corCom={COR(c.com.lucroFinanciado)} />
    </>
  );
  const cabecalhoColunas = (
    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 8, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: "#94a3b8", paddingBottom: 6 }}>
      <span>Indicador</span><span style={{ textAlign: "right" }}>Sem desconto</span><span style={{ textAlign: "right" }}>Com desconto</span>
    </div>
  );
  const impacto = (
    <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 700, color: c.impactoLucro < 0 ? "#b91c1c" : "#059669" }}>
      Impacto no lucro: {BRL(c.impactoLucro)} {c.desconto > 0 ? `(desconto de ${BRL(c.desconto)})` : "(sem desconto)"}
    </p>
  );
  if (sd) {
    return (
      <div style={{ border: "1px solid #e2e8f0", borderRadius: 16, padding: 16, background: "#fff" }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>{titulo}</div>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 10 }}>base {BRL(base)}</div>
        {cabecalhoColunas}
        {corpo}
        {impacto}
      </div>
    );
  }
  return (
    <div className="db-card" style={{ padding: 16, boxShadow: "none" }}>
      <div className="db-h3" style={{ fontSize: 14, marginBottom: 8 }}>{titulo} · base {BRL(base)}</div>
      <div className="db-tbl-wrap">
        <table className="db-tbl">
          <thead><tr><th>Indicador</th><th className="db-r">Sem desconto</th><th className="db-r">Com desconto</th></tr></thead>
          <tbody>
            <tr><td>Preço de venda</td><td className="db-r">{BRL(c.sem.venda)}</td><td className="db-r">{BRL(c.com.venda)}</td></tr>
            <tr><td>Lucro líquido (à vista)</td><td className="db-r" style={{ color: COR(c.sem.lucroAvista) }}>{BRL(c.sem.lucroAvista)}</td><td className="db-r" style={{ color: COR(c.com.lucroAvista), fontWeight: 800 }}>{BRL(c.com.lucroAvista)}</td></tr>
            <tr><td>Margem líquida</td><td className="db-r">{PCT(c.sem.margemAvista)}</td><td className="db-r">{PCT(c.com.margemAvista)}</td></tr>
            <tr><td>Lucro líquido (financiado)</td><td className="db-r" style={{ color: COR(c.sem.lucroFinanciado) }}>{BRL(c.sem.lucroFinanciado)}</td><td className="db-r" style={{ color: COR(c.com.lucroFinanciado) }}>{BRL(c.com.lucroFinanciado)}</td></tr>
          </tbody>
        </table>
      </div>
      <p style={{ margin: "10px 0 0", fontSize: 13, fontWeight: 700, color: "#b91c1c" }}>Impacto no lucro: {BRL(c.impactoLucro)} ({c.desconto > 0 ? `desconto de ${BRL(c.desconto)}` : "sem desconto"})</p>
    </div>
  );
}

/** Efeito do desconto nas duas formas de venda, lado a lado. Visível pela permissão "simulação de desconto". */
export default function SimulacaoDesconto({ fipe, compra, pretendido, custos, juros, variante = "db", style }) {
  const perm = usePermissaoPropria();
  const [form, setForm] = useRascunho("sim.desconto", { modo: "valor", valor: "" });
  const [, forcar] = useState(0);
  if (!perm.podeVer("ver_simulacao_desconto")) return null;
  const F = Number(fipe) || 0;
  const P = Number(pretendido) || 0;
  if (!F && !P) return null;
  const sd = variante === "sd";

  const valorNum = Number(String(form.valor).replace(/\./g, "").replace(",", ".")) || 0;
  const args = { fipe: F, compra, custos, juros, modo: form.modo, valor: valorNum };
  const cFipe = cenarioDesconto({ ...args, base: F });
  const cPret = cenarioDesconto({ ...args, base: P });

  const cabeca = sd ? (
    <div className="sd-head">
      <div className="sd-icon"><Percent size={18} /></div>
      <div><h2 className="sd-h2">Simulação de desconto</h2><p className="sd-hsub">Efeito do desconto no lucro e na margem, com e sem o desconto, para a venda pela FIPE e pelo valor pretendido</p></div>
    </div>
  ) : (
    <DbCabeca Icone={Percent} titulo="Simulação de desconto" sub="Efeito do desconto no lucro e na margem, com e sem o desconto, para a venda pela FIPE e pelo valor pretendido" />
  );

  return (
    <section className={sd ? "sd-card" : "db-card"} style={sd ? { marginBottom: 18, ...style } : { marginBottom: 16, ...style }}>
      {cabeca}
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", margin: "14px 0" }}>
        <div>
          <label className={sd ? "sd-label" : undefined} style={sd ? undefined : LABEL_DB} htmlFor="desc-modo">Tipo do desconto</label>
          <select id="desc-modo" className={sd ? "sd-input" : "db-input"} value={form.modo} onChange={(e) => setForm({ ...form, modo: e.target.value })}>
            <option value="valor">Em reais (R$)</option>
            <option value="pct">Em porcentagem (%)</option>
          </select>
        </div>
        <div>
          <label className={sd ? "sd-label" : undefined} style={sd ? undefined : LABEL_DB} htmlFor="desc-valor">{form.modo === "pct" ? "Desconto (%)" : "Desconto (R$)"}</label>
          <input id="desc-valor" className={sd ? "sd-input" : "db-input"} inputMode="decimal" placeholder={form.modo === "pct" ? "Ex.: 3" : "Ex.: 1.500,00"} value={form.valor} onChange={(e) => { setForm({ ...form, valor: e.target.value }); forcar((n) => n + 1); }} />
        </div>
      </div>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        {F > 0 && <Bloco titulo="Venda pela FIPE" base={F} c={cFipe} variante={variante} />}
        {P > 0 && <Bloco titulo="Venda pelo valor pretendido" base={P} c={cPret} variante={variante} />}
      </div>
    </section>
  );
}

import { useState } from "react";
import { Percent } from "lucide-react";
import CartaoCalc from "./CartaoCalc";
import { usePermissaoPropria } from "../lib/permissoes";
import { useRascunho } from "../lib/rascunho";
import { cenarioDesconto } from "../lib/descontos";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PCT = (n) => `${Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const COR = (v) => (v < 0 ? "#b91c1c" : "#059669");

/** Linha de indicador no padrão Calcula-Car. */
function LinhaCalc({ rot, sem, com, corSem, corCom, destaque }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", alignItems: "center", gap: 8, borderTop: "1px solid #f1f5f9", padding: "10px 0", fontSize: 14 }}>
      <span className="text-slate-600">{rot}</span>
      <strong className={`text-right tabular-nums ${destaque ? "font-extrabold" : "font-semibold"} ${corSem || "text-slate-900"}`}>{sem}</strong>
      <strong className={`text-right tabular-nums ${destaque ? "font-extrabold" : "font-semibold"} ${corCom || "text-slate-900"}`}>{com}</strong>
    </div>
  );
}

/** Linha de indicador no padrão do Simulador (sd). */
function LinhaSd({ rot, sem, com, corSem, corCom, destaque }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 8, alignItems: "center", padding: "9px 0", borderBottom: "1px solid #f1f5f9", fontSize: 13 }}>
      <span style={{ color: "#64748b" }}>{rot}</span>
      <strong style={{ textAlign: "right", color: corSem || "#0f172a", fontWeight: destaque ? 800 : 600 }}>{sem}</strong>
      <strong style={{ textAlign: "right", color: corCom || "#0f172a", fontWeight: destaque ? 800 : 600 }}>{com}</strong>
    </div>
  );
}

function Bloco({ titulo, base, c, sd }) {
  const L = sd ? LinhaSd : LinhaCalc;
  const corpo = (
    <>
      <L rot="Preço de venda" sem={BRL(c.sem.venda)} com={BRL(c.com.venda)} />
      <L rot="Lucro líquido (à vista)" sem={BRL(c.sem.lucroAvista)} com={BRL(c.com.lucroAvista)} corSem={COR(c.sem.lucroAvista)} corCom={COR(c.com.lucroAvista)} destaque />
      <L rot="Margem líquida" sem={PCT(c.sem.margemAvista)} com={PCT(c.com.margemAvista)} />
      <L rot="Lucro líquido (financiado)" sem={BRL(c.sem.lucroFinanciado)} com={BRL(c.com.lucroFinanciado)} corSem={COR(c.sem.lucroFinanciado)} corCom={COR(c.com.lucroFinanciado)} />
    </>
  );
  const cabecalho = sd ? (
    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 8, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: "#94a3b8", paddingBottom: 6 }}>
      <span>Indicador</span><span style={{ textAlign: "right" }}>Sem desconto</span><span style={{ textAlign: "right" }}>Com desconto</span>
    </div>
  ) : (
    <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 8, paddingBottom: 6, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b" }}>
      <span>Indicador</span><span style={{ textAlign: "right" }}>Sem desconto</span><span style={{ textAlign: "right" }}>Com desconto</span>
    </div>
  );
  const impacto = (
    <p className={`mt-3 text-sm font-bold ${c.impactoLucro < 0 ? "text-red-600" : "text-emerald-700"}`}>
      Impacto no lucro: {BRL(c.impactoLucro)} {c.desconto > 0 ? `(desconto de ${BRL(c.desconto)})` : "(sem desconto)"}
    </p>
  );
  if (sd) {
    return (
      <div style={{ border: "1px solid #e2e8f0", borderRadius: 16, padding: 16, background: "#fff" }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>{titulo}</div>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 10 }}>base {BRL(base)}</div>
        {cabecalho}{corpo}{impacto}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-sm font-extrabold text-slate-900">{titulo}</div>
      <div className="mb-3 text-xs text-slate-500">base {BRL(base)}</div>
      {cabecalho}{corpo}{impacto}
    </div>
  );
}

/**
 * Efeito do desconto nas duas formas de venda, lado a lado.
 * variante "sd": cartão do Simulador. Padrão: cartão da Calcula-Car (colapsável nas páginas de detalhe).
 */
export default function SimulacaoDesconto({ fipe, compra, pretendido, custos, juros, variante = "calc", colapsavel = false }) {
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

  const campos = (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 16 }}>
      <div>
        <label className={sd ? "sd-label" : "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"} htmlFor="desc-modo">Tipo do desconto</label>
        <select id="desc-modo" className={sd ? "sd-input" : "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"} value={form.modo} onChange={(e) => setForm({ ...form, modo: e.target.value })}>
          <option value="valor">Em reais (R$)</option>
          <option value="pct">Em porcentagem (%)</option>
        </select>
      </div>
      <div>
        <label className={sd ? "sd-label" : "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500"} htmlFor="desc-valor">{form.modo === "pct" ? "Desconto (%)" : "Desconto (R$)"}</label>
        <input id="desc-valor" className={sd ? "sd-input" : "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"} inputMode="decimal" placeholder={form.modo === "pct" ? "Ex.: 3" : "Ex.: 1.500,00"} value={form.valor} onChange={(e) => { setForm({ ...form, valor: e.target.value }); forcar((n) => n + 1); }} />
      </div>
    </div>
  );
  const blocos = (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
      {F > 0 && <Bloco titulo="Venda pela FIPE" base={F} c={cFipe} sd={sd} />}
      {P > 0 && <Bloco titulo="Venda pelo valor pretendido" base={P} c={cPret} sd={sd} />}
    </div>
  );

  if (sd) {
    return (
      <section className="sd-card" style={{ marginBottom: 18 }}>
        <div className="sd-head">
          <div className="sd-icon"><Percent size={18} /></div>
          <div><h2 className="sd-h2">Simulação de desconto</h2><p className="sd-hsub">Efeito do desconto no lucro e na margem, com e sem o desconto, para a venda pela FIPE e pelo valor pretendido</p></div>
        </div>
        <div style={{ margin: "14px 0" }}>{campos}</div>
        {blocos}
      </section>
    );
  }
  return (
    <CartaoCalc icone={Percent} titulo="Simulação de desconto" colapsavel={colapsavel}>
      <p className="mb-4 text-xs text-slate-500">Efeito do desconto no lucro e na margem, com e sem o desconto, para a venda pela FIPE e pelo valor pretendido.</p>
      {campos}
      {blocos}
    </CartaoCalc>
  );
}

import { Fragment, useEffect, useMemo, useState } from "react";
import { useAuth } from "../lib/auth";
import { Calculator } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { useRascunho } from "../lib/rascunho";
import { coberturaPorMes } from "../lib/vencimentos";
import { DEPRECIACOES, HORIZONTES, TAXA_PADRAO, compraFuturaCalc, carrosNecessarios, faixaFipe, datasCompraDoMes, distribuirCompras, vencimentoDe } from "../lib/compras";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const TH = { padding: "10px 12px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0" };
const TD = { padding: "10px 12px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" };
const LBL = { fontSize: 12, fontWeight: 700, color: "#475569", display: "block", marginBottom: 6 };
const num = (t) => Number(String(t || "").replace(/\./g, "").replace(",", ".")) || 0;
const mes = (ym) => { const [a, m] = ym.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };
const dataBR = (iso) => { const [a, m, d] = iso.split("-"); return `${d}/${m}/${a}`; };

/** Simulação de compras futuras para cobrir a lacuna de cada mês. Somente administrador (por enquanto). */
export default function ComprasFuturas() {
  const { perfil } = useAuth();
  const pode = perfil?.papel === "admin_master";
  const [form, setForm] = useRascunho("custos.comprasFuturas", { min: "50.000", max: "80.000", passo: "5.000", acima: "4.000", mes: "", horizonte: "30" });
  const [meses, setMeses] = useState([]);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (!pode || !supabaseConfigurado) return undefined;
    const carregar = async () => {
      const { data, error } = await supabase.rpc("vencimentos_estoque");
      if (error) { setErro(error.message); return; }
      setErro(null);
      setMeses(coberturaPorMes(data?.veiculos || [], data?.vencimentos || []));
    };
    carregar();
    const t = setInterval(carregar, 60000);
    return () => clearInterval(t);
  }, [pode]);

  const comLacuna = meses.filter((m) => m.lacuna > 0);
  const mesAlvo = comLacuna.find((m) => m.mes === form.mes) || comLacuna[0] || null;
  const horizonte = Number(form.horizonte) || 30;
  const fipes = useMemo(() => faixaFipe(num(form.min), num(form.max), num(form.passo)), [form.min, form.max, form.passo]);
  const acima = num(form.acima);

  if (!pode) return null;

  // compras programadas para cobrir o vencimento do mês-alvo: no mês anterior (dias 1, 15 e último dia)
  let datasCompra = [];
  if (mesAlvo) {
    const [a, m] = mesAlvo.mes.split("-").map(Number);
    const anterior = m === 1 ? [a - 1, 12] : [a, m - 1];
    datasCompra = datasCompraDoMes(anterior[0], anterior[1]);
  }

  const cabecaTabela = (
    <tr>
      <th style={{ ...TH, textAlign: "left" }} rowSpan={2}>FIPE de referência</th>
      {DEPRECIACOES.map((d) => <th key={d} colSpan={3} style={{ ...TH, textAlign: "center", color: "#2563eb", borderLeft: "1px solid #e2e8f0" }}>Compra com {d}% de depreciação</th>)}
    </tr>
  );

  return (
    <section className="db-card">
      <DbCabeca Icone={Calculator} titulo="Compras futuras" sub="Quantos carros comprar para cobrir a lacuna de cada mês, com a margem de cada opção" />

      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: "#1e293b" }}>
        <div style={{ fontWeight: 800, color: "#1e3a8a", marginBottom: 6 }}>Como o cálculo é feito</div>
        <div><b>1. Lacuna:</b> juros que vencem no mês e a margem do estoque não cobre (aba Vencimentos do estoque).</div>
        <div><b>2. Compra:</b> FIPE de referência − depreciação (30%, 20% ou 15%). Financiamento de 100%, 1 parcela, 3,9% a.m.</div>
        <div><b>3. Juros da compra:</b> juros do mês ÷ 30 × dias até a venda. Quanto mais tempo parado, mais juros.</div>
        <div><b>4. Margem:</b> venda − compra − juros até a venda. Venda pela FIPE ou pelo valor pretendido (FIPE + acréscimo).</div>
        <div><b>5. Carros necessários</b> = lacuna ÷ margem de um carro, arredondado para cima.</div>
        <div><b>6. Datas:</b> as compras entram nos dias 1, 15 e último dia do mês anterior ao vencimento, e cada uma vence 30 dias depois.</div>
      </div>

      {erro && <p style={{ color: "#b91c1c", fontWeight: 700 }}>{erro}</p>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 16 }}>
        <div><label style={LBL} htmlFor="cf-min">FIPE mínima (R$)</label><input id="cf-min" className="db-input" value={form.min} onChange={(e) => setForm({ ...form, min: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-max">Teto de FIPE (R$)</label><input id="cf-max" className="db-input" value={form.max} onChange={(e) => setForm({ ...form, max: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-passo">Passo entre valores (R$)</label><input id="cf-passo" className="db-input" value={form.passo} onChange={(e) => setForm({ ...form, passo: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-acima">Pretendido acima da FIPE (R$)</label><input id="cf-acima" className="db-input" value={form.acima} onChange={(e) => setForm({ ...form, acima: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-mes">Mês a cobrir</label>
          <select id="cf-mes" className="db-input" value={mesAlvo?.mes || ""} onChange={(e) => setForm({ ...form, mes: e.target.value })} disabled={!comLacuna.length}>
            {comLacuna.map((m) => <option key={m.mes} value={m.mes}>{mes(m.mes)} · lacuna {BRL(m.lacuna)}</option>)}
          </select>
        </div>
        <div><label style={LBL} htmlFor="cf-hor">Horizonte de venda (dias)</label>
          <select id="cf-hor" className="db-input" value={form.horizonte} onChange={(e) => setForm({ ...form, horizonte: e.target.value })}>
            {HORIZONTES.map((h) => <option key={h} value={h}>{h} dias</option>)}
          </select>
        </div>
      </div>

      {!mesAlvo && !erro && <p style={{ fontWeight: 700, color: "#059669" }}>O estoque atual cobre o juros de todos os meses. Não há lacuna a cobrir com compras.</p>}

      {mesAlvo && (
        <>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>
            Para cobrir {BRL(mesAlvo.lacuna)} de lacuna em {mes(mesAlvo.mes)}
          </div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14, marginBottom: 16 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead>
                {cabecaTabela}
                <tr>
                  {DEPRECIACOES.map((d) => (
                    <Fragment key={d}>
                      <th style={{ ...TH, borderLeft: "1px solid #e2e8f0" }}>Compra</th>
                      <th style={TH}>Carros · venda FIPE</th>
                      <th style={TH}>Carros · pretendido</th>
                    </Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fipes.map((F) => (
                  <tr key={F}>
                    <td style={{ ...TD, textAlign: "left", fontWeight: 800 }}>{BRL(F)}</td>
                    {DEPRECIACOES.map((d) => {
                      const r = compraFuturaCalc({ fipe: F, depreciacao: d, acimaFipe: acima, horizonte });
                      const cF = carrosNecessarios(mesAlvo.lacuna, r.margemFipe);
                      const cP = carrosNecessarios(mesAlvo.lacuna, r.margemPretendido);
                      return (
                        <Fragment key={d}>
                          <td style={{ ...TD, borderLeft: "1px solid #e2e8f0" }}>{BRL(r.compra)}</td>
                          <td style={{ ...TD, fontWeight: 800, color: cF == null ? "#94a3b8" : "#1d4ed8" }}>{cF == null ? "—" : cF}</td>
                          <td style={{ ...TD, fontWeight: 800, color: cP == null ? "#94a3b8" : "#7c3aed" }}>{cP == null ? "—" : cP}</td>
                        </Fragment>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: -8, marginBottom: 16 }}>Cada célula mostra quantos carros dessa opção cobrem a lacuna do mês, considerando o horizonte de {horizonte} dias.</p>

          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Datas sugeridas para as compras</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 16 }}>
            {datasCompra.map((d) => (
              <div key={d} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 12 }}>
                <div style={{ fontSize: 12, color: "#64748b" }}>Compra em {dataBR(d)}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>Vence em {dataBR(vencimentoDe(d))}</div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Micro e macro: resultado por horizonte de venda</div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>Horizonte</th>
                <th style={TH}>J.E.T até a venda</th>
                <th style={{ ...TH, color: "#1d4ed8" }}>Margem · venda FIPE</th>
                <th style={{ ...TH, color: "#7c3aed" }}>Margem · pretendido</th>
              </tr></thead>
              <tbody>
                {HORIZONTES.map((h) => {
                  const r = compraFuturaCalc({ fipe: fipes[Math.floor(fipes.length / 2)] || 0, depreciacao: 30, acimaFipe: acima, horizonte: h });
                  return (
                    <tr key={h}>
                      <td style={{ ...TD, textAlign: "left", fontWeight: 800 }}>{h} dias</td>
                      <td style={{ ...TD, color: "#b45309" }}>{BRL(r.jetHorizonte)}</td>
                      <td style={{ ...TD, fontWeight: 800, color: r.margemFipe < 0 ? "#b91c1c" : "#059669" }}>{BRL(r.margemFipe)}</td>
                      <td style={{ ...TD, fontWeight: 800, color: r.margemPretendido < 0 ? "#b91c1c" : "#059669" }}>{BRL(r.margemPretendido)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>Exemplo com 30% de depreciação, na FIPE do meio da faixa. Taxa de {TAXA_PADRAO.toString().replace(".", ",")}% a.m.</p>
        </>
      )}
    </section>
  );
}

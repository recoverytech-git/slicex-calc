import { Fragment, useEffect, useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { useRascunho } from "../lib/rascunho";
import { useAuth } from "../lib/auth";
import { coberturaDual, mesesJanela } from "../lib/vencimentos";
import { DEPRECIACOES, HORIZONTES, compraFuturaCalc, carrosNecessarios, faixaFipe, datasCompraDoMes, vencimentoDe, planoMinimoCarros, distribuirCompras } from "../lib/compras";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const TH = { padding: "10px 12px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0" };
const TD = { padding: "10px 12px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" };
const LBL = { fontSize: 12, fontWeight: 700, color: "#475569", display: "block", marginBottom: 6 };
const num = (t) => Number(String(t || "").replace(/\./g, "").replace(",", ".")) || 0;
const mes = (ym) => { const [a, m] = ym.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };
const dataBR = (iso) => { const [a, m, d] = iso.split("-"); return `${d}/${m}/${a}`; };

/** Compras futuras: cobre a lacuna de cada mês pela FIPE e pelo pretendido, com mistura mínima de depreciações. Só administrador. */
export default function ComprasFuturas() {
  const { perfil } = useAuth();
  const pode = perfil?.papel === "admin_master";
  const [form, setForm] = useRascunho("custos.comprasFuturas", { min: "50.000", max: "80.000", passo: "5.000", acima: "4.000", mes: "", horizonte: "30", f30: "", f20: "", f15: "" });
  const [veics, setVeics] = useState([]);
  const [linhas, setLinhas] = useState([]);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (!pode || !supabaseConfigurado) return undefined;
    const carregar = async () => {
      const { data, error } = await supabase.rpc("vencimentos_estoque");
      if (error) { setErro(error.message); return; }
      setErro(null);
      const hoje = data?.hoje || new Date().toISOString().slice(0, 10);
      setLinhas(coberturaDual(data?.veiculos || [], data?.vencimentos || [], mesesJanela(hoje, data?.vencimentos || [], 6), hoje));
      setVeics(data?.veiculos || []);
    };
    carregar();
    const t = setInterval(carregar, 60000);
    return () => clearInterval(t);
  }, [pode]);

  const horizonte = Number(form.horizonte) || 30;
  const acima = num(form.acima);
  const fipes = useMemo(() => faixaFipe(num(form.min), num(form.max), num(form.passo)), [form.min, form.max, form.passo]);
  const teto = fipes.length ? fipes[fipes.length - 1] : 0;
  const mesAlvo = linhas.find((l) => l.mes === form.mes) || linhas.find((l) => l.lacunaFipe > 0 || l.lacunaPret > 0) || linhas[0] || null;

  // mistura mínima de depreciações na FIPE do teto, com cada referência (FIPE e pretendido)
  const mistura = (lacuna, chave) => {
    if (!mesAlvo || !(teto > 0)) return null;
    const m = {};
    DEPRECIACOES.forEach((d) => {
      const fT = num(form[`f${d}`]) || teto;
      const r = compraFuturaCalc({ fipe: fT, depreciacao: d, acimaFipe: acima, horizonte });
      m[`m${d}`] = chave === "fipe" ? r.margemFipe : r.margemPretendido;
    });
    return planoMinimoCarros(lacuna, m);
  };
  const planoF = mesAlvo ? mistura(mesAlvo.lacunaFipe, "fipe") : null;
  const planoP = mesAlvo ? mistura(mesAlvo.lacunaPret, "pret") : null;

  if (!pode) return null;

  // compras sugeridas desde a aquisição: todos os meses com lacuna, com as 3 datas de compra do mês anterior
  const planosMes = linhas.filter((l) => l.lacunaFipe > 0 || l.lacunaPret > 0).map((l) => {
    const pF = mistura(l.lacunaFipe, "fipe");
    const pP = mistura(l.lacunaPret, "pret");
    const [a, m] = l.mes.split("-").map(Number);
    const ant = m === 1 ? [a - 1, 12] : [a, m - 1];
    const datas = datasCompraDoMes(ant[0], ant[1]);
    return { l, pF, pP, datas, distF: pF ? distribuirCompras(pF.total, datas) : [] };
  });

  let datasCompra = [];
  if (mesAlvo) {
    const [a, m] = mesAlvo.mes.split("-").map(Number);
    const ant = m === 1 ? [a - 1, 12] : [a, m - 1];
    datasCompra = datasCompraDoMes(ant[0], ant[1]);
  }

  const celulaCarros = (lacuna, margem) => {
    if (!(lacuna > 0)) return <span style={{ color: "#059669", fontWeight: 700 }}>coberto (0)</span>;
    const n = carrosNecessarios(lacuna, margem);
    return n == null ? <span style={{ color: "#94a3b8" }}>sem margem</span> : n;
  };

  return (
    <section className="db-card">
      <DbCabeca Icone={Calculator} titulo="Compras futuras" sub="Quantos carros comprar para cobrir a lacuna de cada mês, pela FIPE e pelo valor pretendido" />

      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: "#1e293b" }}>
        <div style={{ fontWeight: 800, color: "#1e3a8a", marginBottom: 6 }}>Como o cálculo é feito</div>
        <div><b>1. Lacuna do mês:</b> juros que vencem no mês menos a margem do estoque (calculada pela FIPE e pelo pretendido, na aba Vencimentos).</div>
        <div><b>2. Compra:</b> FIPE de referência − depreciação (30%, 20% ou 15%). Financiamento de 100%, 1 parcela, 3,9% a.m.</div>
        <div><b>3. Juros da compra até a venda:</b> mesma regra do J.E.T (juros do mês ÷ 30 × dias do horizonte).</div>
        <div><b>4. Margem de cada carro:</b> venda − compra − juros. Venda pela FIPE ou pelo pretendido (FIPE + acréscimo).</div>
        <div><b>5. Carros necessários:</b> lacuna ÷ margem de um carro, arredondado para cima. A mistura mostra a combinação com o menor número de carros.</div>
        <div><b>6. Datas:</b> compras nos dias 1, 15 e último dia do mês anterior ao vencimento. Cada uma vence 30 dias depois.</div>
      </div>

      {erro && <p style={{ color: "#b91c1c", fontWeight: 700 }}>{erro}</p>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 16 }}>
        <div><label style={LBL} htmlFor="cf-min">FIPE mínima (R$)</label><input id="cf-min" className="db-input" value={form.min} onChange={(e) => setForm({ ...form, min: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-max">Teto de FIPE (R$)</label><input id="cf-max" className="db-input" value={form.max} onChange={(e) => setForm({ ...form, max: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-passo">Passo entre valores (R$)</label><input id="cf-passo" className="db-input" value={form.passo} onChange={(e) => setForm({ ...form, passo: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-acima">Pretendido acima da FIPE (R$)</label><input id="cf-acima" className="db-input" value={form.acima} onChange={(e) => setForm({ ...form, acima: e.target.value })} /></div>
        <div><label style={LBL} htmlFor="cf-mes">Mês a cobrir</label>
          <select id="cf-mes" className="db-input" value={mesAlvo?.mes || ""} onChange={(e) => setForm({ ...form, mes: e.target.value })}>
            {linhas.map((l) => <option key={l.mes} value={l.mes}>{mes(l.mes)}{l.lacunaFipe > 0 || l.lacunaPret > 0 ? " · com lacuna" : " · coberto"}</option>)}
          </select>
        </div>
        {DEPRECIACOES.map((d) => (
          <div key={d}><label style={LBL} htmlFor={`cf-f${d}`}>FIPE de referência · {d}% (R$)</label><input id={`cf-f${d}`} className="db-input" placeholder={`Vazio = teto (${BRL(teto)})`} value={form[`f${d}`]} onChange={(e) => setForm({ ...form, [`f${d}`]: e.target.value })} /></div>
        ))}
        <div><label style={LBL} htmlFor="cf-hor">Horizonte de venda (dias)</label>
          <select id="cf-hor" className="db-input" value={form.horizonte} onChange={(e) => setForm({ ...form, horizonte: e.target.value })}>
            {HORIZONTES.map((h) => <option key={h} value={h}>{h} dias</option>)}
          </select>
        </div>
      </div>

      {(() => {
        const ativos = veics.filter((v) => v.status !== "vendido" && Number(v.parcelas) === 1);
        const diarioTotal = ativos.reduce((s, v) => s + (Number(v.juros_30) || 0) / 30, 0);
        const acumuladoAteVenda = diarioTotal * horizonte;
        return (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div style={{ border: "1px solid #fde68a", background: "#fffbeb", borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#92400e", textTransform: "uppercase", letterSpacing: 0.6 }}>Juros que o estoque acumula por dia</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#b45309" }}>{BRL(diarioTotal)}</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>{ativos.length} veículo(s) de 1 parcela em estoque</div>
            </div>
            <div style={{ border: "1px solid #fde68a", background: "#fffbeb", borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#92400e", textTransform: "uppercase", letterSpacing: 0.6 }}>Juros acumulado até a venda em {horizonte} dias</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#b45309" }}>{BRL(acumuladoAteVenda)}</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>diário × {horizonte} dias, somado a todo o estoque</div>
            </div>
          </div>
        );
      })()}

      {mesAlvo && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div style={{ border: "1px solid #bfdbfe", background: "#eff6ff", borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#1d4ed8" }}>Cobertura pela FIPE · {mes(mesAlvo.mes)}</div>
              <div style={{ fontSize: 13, marginTop: 6 }}>Juros: <b>{BRL(mesAlvo.juros)}</b> · Lacuna: <b style={{ color: mesAlvo.lacunaFipe > 0 ? "#b91c1c" : "#059669" }}>{mesAlvo.lacunaFipe > 0 ? BRL(mesAlvo.lacunaFipe) : "coberto"}</b></div>
              {planoF && <div style={{ fontSize: 13, marginTop: 6 }}>Mínimo de carros: <b>{planoF.total}</b> ({planoF.a} × 30% + {planoF.b} × 20% + {planoF.c} × 15%)</div>}
            </div>
            <div style={{ border: "1px solid #ddd6fe", background: "#f5f3ff", borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#6d28d9" }}>Cobertura pelo pretendido · {mes(mesAlvo.mes)}</div>
              <div style={{ fontSize: 13, marginTop: 6 }}>Juros: <b>{BRL(mesAlvo.juros)}</b> · Lacuna: <b style={{ color: mesAlvo.lacunaPret > 0 ? "#b91c1c" : "#059669" }}>{mesAlvo.lacunaPret > 0 ? BRL(mesAlvo.lacunaPret) : "coberto"}</b></div>
              {planoP && <div style={{ fontSize: 13, marginTop: 6 }}>Mínimo de carros: <b>{planoP.total}</b> ({planoP.a} × 30% + {planoP.b} × 20% + {planoP.c} × 15%)</div>}
            </div>
          </div>

          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Carros necessários por FIPE de referência</div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14, marginBottom: 16 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 980 }}>
              <thead>
                <tr>
                  <th style={{ ...TH, textAlign: "left" }} rowSpan={2}>FIPE de referência</th>
                  {DEPRECIACOES.map((d) => <th key={d} colSpan={3} style={{ ...TH, textAlign: "center", color: "#2563eb", borderLeft: "1px solid #e2e8f0" }}>{d}% de depreciação</th>)}
                </tr>
                <tr>
                  {DEPRECIACOES.map((d) => (
                    <Fragment key={d}>
                      <th style={{ ...TH, borderLeft: "1px solid #e2e8f0" }}>Compra</th>
                      <th style={{ ...TH, color: "#1d4ed8" }}>Carros · FIPE</th>
                      <th style={{ ...TH, color: "#7c3aed" }}>Carros · pretendido</th>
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
                      return (
                        <Fragment key={d}>
                          <td style={{ ...TD, borderLeft: "1px solid #e2e8f0" }}>{BRL(r.compra)}</td>
                          <td style={{ ...TD, fontWeight: 800, color: "#1d4ed8" }}>{celulaCarros(mesAlvo.lacunaFipe, r.margemFipe)}</td>
                          <td style={{ ...TD, fontWeight: 800, color: "#7c3aed" }}>{celulaCarros(mesAlvo.lacunaPret, r.margemPretendido)}</td>
                        </Fragment>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: "#64748b", marginTop: -8, marginBottom: 16 }}>Cada célula mostra quantos carros dessa opção cobrem a lacuna do mês, considerando o horizonte de {horizonte} dias.</p>

          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Datas sugeridas para as compras (cobrem o vencimento de {mes(mesAlvo.mes)})</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 16 }}>
            {datasCompra.map((d) => (
              <div key={d} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 12 }}>
                <div style={{ fontSize: 12, color: "#64748b" }}>Compra em {dataBR(d)}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>Vence em {dataBR(vencimentoDe(d))}</div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Compras sugeridas desde a aquisição: todos os meses com lacuna</div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14, marginBottom: 16 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>Mês do vencimento</th>
                <th style={TH}>Lacuna pela FIPE</th>
                <th style={{ ...TH, color: "#1d4ed8" }}>Mínimo de carros (FIPE)</th>
                <th style={{ ...TH, textAlign: "left" }}>Compras sugeridas (FIPE)</th>
                <th style={TH}>Lacuna pelo pretendido</th>
                <th style={{ ...TH, color: "#7c3aed" }}>Mínimo de carros (pretendido)</th>
              </tr></thead>
              <tbody>
                {planosMes.length === 0 && <tr><td colSpan={6} style={{ ...TD, textAlign: "left", color: "#059669", fontWeight: 700 }}>Nenhum mês com lacuna no período.</td></tr>}
                {planosMes.map(({ l, pF, pP, datas, distF }) => (
                  <tr key={l.mes}>
                    <td style={{ ...TD, textAlign: "left", fontWeight: 700, textTransform: "capitalize" }}>{mes(l.mes)}</td>
                    <td style={{ ...TD, color: "#b91c1c", fontWeight: 700 }}>{l.lacunaFipe > 0 ? BRL(l.lacunaFipe) : "coberto"}</td>
                    <td style={{ ...TD, fontWeight: 800, color: "#1d4ed8" }}>{pF ? `${pF.total} (${pF.a}×30% + ${pF.b}×20% + ${pF.c}×15%)` : "—"}</td>
                    <td style={{ ...TD, textAlign: "left", fontSize: 13 }}>
                      {distF.length ? distF.map((d) => <div key={d.data}>{dataBR(d.data)}: {d.carros} carro(s) · vence {dataBR(vencimentoDe(d.data))}</div>) : <span style={{ color: "#059669" }}>coberto</span>}
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>datas possíveis: {datas.map(dataBR).join(" · ")}</div>
                    </td>
                    <td style={{ ...TD, color: "#b91c1c", fontWeight: 700 }}>{l.lacunaPret > 0 ? BRL(l.lacunaPret) : "coberto"}</td>
                    <td style={{ ...TD, fontWeight: 800, color: "#7c3aed" }}>{pP ? `${pP.total} (${pP.a}×30% + ${pP.b}×20% + ${pP.c}×15%)` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Micro e macro: quanto o carro rende conforme o tempo até a venda</div>
          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, padding: "12px 14px", marginBottom: 10, fontSize: 13, lineHeight: 1.6 }}>
            <div><b>O que a tabela mostra:</b> um carro comprado hoje, na FIPE do teto e com 30% de depreciação. A coluna "Horizonte" é quantos dias ele fica até ser vendido.</div>
            <div><b>Micro (15 e 30 dias):</b> pouco juros, então a margem é maior. Vender rápido protege o resultado.</div>
            <div><b>Macro (120 a 360 dias):</b> o juros cresce todo dia (juros do mês ÷ 30 × dias), e a margem encolhe. Passar 1 ano parado come a margem.</div>
            <div><b>Margem FIPE</b> = FIPE − compra − juros até a venda. <b>Margem pretendido</b> = (FIPE + acréscimo) − compra − juros até a venda.</div>
            {teto > 0 && (() => {
              const ex = compraFuturaCalc({ fipe: teto, depreciacao: 30, acimaFipe: acima, horizonte: 30 });
              return <div style={{ marginTop: 6 }}><b>Exemplo com a FIPE de {BRL(teto)}:</b> compra {BRL(ex.compra)} → juros do mês {BRL(ex.jurosMes)} → em 30 dias o juros é {BRL(ex.jetHorizonte)} → margem na FIPE {BRL(ex.margemFipe)}.</div>;
            })()}
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", margin: "4px 0 8px" }}>Resultado por horizonte (FIPE do teto)</div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>Horizonte</th>
                <th style={TH}>J.E.T até a venda</th>
                <th style={{ ...TH, color: "#1d4ed8" }}>Margem · FIPE</th>
                <th style={{ ...TH, color: "#7c3aed" }}>Margem · pretendido</th>
              </tr></thead>
              <tbody>
                {HORIZONTES.map((h) => {
                  const r = compraFuturaCalc({ fipe: teto, depreciacao: 30, acimaFipe: acima, horizonte: h });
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
          <p style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>Exemplo com 30% de depreciação, na FIPE do teto da faixa. Mesma regra do J.E.T e do ponto de equilíbrio.</p>
        </>
      )}
    </section>
  );
}

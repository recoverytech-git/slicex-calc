// sem-rascunho: consulta de simulações; a busca por placa não é guardada no navegador
import { useEffect, useMemo, useState } from "react";
import { Search, Trash2, Eye, X, History, Car, ShieldAlert } from "lucide-react";
import Header from "../components/Header";
import BackLink from "../components/BackLink";
import PageTransition from "../components/PageTransition";
import DbCabeca from "../components/DbCabeca";
import { DB_CSS } from "../components/dbEstilos";
import { useAuth } from "../lib/auth";
import { listarSimulacoes, urlsFotos, excluirSimulacao, normalizarPlaca, podeConsultarSimulacoes, placaValida } from "../lib/simulacoes";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHora = (d) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const MELHOR = { avista: "À vista", financiado: "Financiado" };

const CSS = `
.sm-row{transition:background .2s}.sm-row:hover td{background:#f8fafc}
.sm-btn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;font-size:12px;font-weight:700;color:#0f172a;cursor:pointer}
.sm-btn:hover{border-color:#2563eb;color:#2563eb}
.sm-del{border-color:#fecaca;color:#b91c1c;background:#fef2f2}
.sm-del:hover{color:#b91c1c;border-color:#f87171}
.sm-foto{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px;border:1px solid #e2e8f0}
.sm-tl{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #f1f5f9}
.sm-tl:last-child{border-bottom:none}
`;

export default function Simulacoes() {
  const { perfil } = useAuth();
  const permitido = podeConsultarSimulacoes(perfil?.papel);
  const [busca, setBusca] = useState("");
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [aberta, setAberta] = useState(null);
  const [fotos, setFotos] = useState([]);

  const carregar = async () => {
    setCarregando(true); setErro(null);
    const { data, error } = await listarSimulacoes({ placa: busca });
    setCarregando(false);
    if (error) { setErro(error.message); return; }
    setLista(data ?? []);
  };
  useEffect(() => {
    if (!permitido) return;
    const t = setTimeout(carregar, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca, permitido]);

  useEffect(() => {
    if (!aberta) { setFotos([]); return; }
    urlsFotos(aberta.fotos).then(setFotos);
  }, [aberta]);

  // Histórico da placa: variação do valor pretendido entre passagens (mais antigas para as mais recentes)
  const historico = useMemo(() => {
    const p = normalizarPlaca(busca);
    if (!placaValida(p)) return null;
    const mesmas = lista.filter((s) => s.placa === p).slice().reverse();
    if (mesmas.length < 2) return mesmas;
    return mesmas.map((s, i) => {
      const atual = Number(s.dados?.pretendido || 0);
      const anterior = i ? Number(mesmas[i - 1].dados?.pretendido || 0) : null;
      return { ...s, delta: anterior == null ? null : atual - anterior };
    });
  }, [lista, busca]);

  const excluir = async (s) => {
    if (!window.confirm(`Excluir a simulação da placa ${s.placa} de ${dataHora(s.criado_em)}? Esta ação não pode ser desfeita.`)) return;
    const { error } = await excluirSimulacao(s);
    if (error) { setErro(error.message); return; }
    setAberta(null);
    carregar();
  };

  if (!permitido) {
    return (
      <PageTransition>
        <div className="page-bg"><Header subtitle="Simulações salvas" /><main className="db-wrap"><BackLink />
          <section className="db-card" style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <ShieldAlert size={22} color="#b45309" /><span className="db-note">Esta área é restrita ao administrador, proprietário e gerente.</span>
          </section>
        </main></div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="page-bg">
        <style>{DB_CSS + CSS}</style>
        <Header subtitle="Simulações salvas" />
        <main className="db-wrap">
          <BackLink />
          <header className="db-head">
            <div>
              <div className="db-eyebrow">Veículos que nunca entraram no estoque</div>
              <h1 className="db-title"><Car size={24} /> Simulações salvas</h1>
              <p className="db-sub">Histórico das passagens de cada veículo pela loja, com data e hora da avaliação.</p>
            </div>
          </header>

          <section className="db-card">
            <DbCabeca Icone={Search} titulo="Buscar por placa" sub={`${lista.length} simulação(ões) encontrada(s)`} />
            <div style={{ position: "relative", maxWidth: 420 }}>
              <Search size={18} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#64748b" }} />
              <input className="db-input" style={{ paddingLeft: 42 }} value={busca} onChange={(e) => setBusca(e.target.value.toUpperCase())} placeholder="Ex.: ABC1D23" aria-label="Buscar por placa" />
            </div>
          </section>

          {erro && <section className="db-card"><p className="db-note" style={{ color: "#b91c1c", fontWeight: 700 }}>Não foi possível carregar: {erro}</p></section>}

          {historico && historico.length > 0 && (
            <section className="db-card">
              <DbCabeca Icone={History} titulo={`Histórico da placa ${normalizarPlaca(busca)}`} sub="Passagens pela loja e variação do valor pretendido" />
              {historico.map((s) => (
                <div key={s.id} className="sm-tl">
                  <div style={{ minWidth: 150, fontSize: 13, fontWeight: 700 }}>{dataHora(s.criado_em)}</div>
                  <div style={{ flex: 1, fontSize: 13 }}>
                    Pretendido <strong>{BRL(s.dados?.pretendido)}</strong> · KM {s.km ? Number(s.km).toLocaleString("pt-BR") : "—"}
                    {s.observacoes ? <div className="db-note" style={{ marginTop: 4 }}>{s.observacoes}</div> : null}
                  </div>
                  <div>
                    {s.delta == null ? <span className="db-pill db-pill-azul">Primeira passagem</span>
                      : <span className={`db-pill ${s.delta < 0 ? "db-pill-verm" : "db-pill-verde"}`}>{s.delta >= 0 ? "+" : ""}{BRL(s.delta)}</span>}
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className="db-card">
            {carregando && <div className="skeleton" style={{ height: 120, borderRadius: 14 }} />}
            {!carregando && lista.length === 0 && <p className="db-empty">Nenhuma simulação encontrada.</p>}
            {!carregando && lista.length > 0 && (
              <div className="db-tbl-wrap">
                <table className="db-tbl">
                  <thead><tr>
                    <th>Data e hora</th><th>Placa</th><th className="db-r">KM</th><th className="db-r">FIPE</th><th className="db-r">Pretendido</th><th>Melhor opção</th><th className="db-r">Fotos</th><th>Registrado por</th><th className="db-r">Ações</th>
                  </tr></thead>
                  <tbody>
                    {lista.map((s) => (
                      <tr key={s.id} className="sm-row">
                        <td>{dataHora(s.criado_em)}</td>
                        <td style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700 }}>{s.placa}</td>
                        <td className="db-r">{s.km ? Number(s.km).toLocaleString("pt-BR") : "—"}</td>
                        <td className="db-r">{BRL(s.dados?.fipe)}</td>
                        <td className="db-r" style={{ fontWeight: 700 }}>{BRL(s.dados?.pretendido)}</td>
                        <td><span className="db-pill db-pill-azul">{MELHOR[s.dados?.melhorPretendido] ?? "—"}</span></td>
                        <td className="db-r">{s.fotos?.length ?? 0}</td>
                        <td>{s.criado_por_nome || "—"}</td>
                        <td className="db-r" style={{ whiteSpace: "nowrap" }}>
                          <button type="button" className="sm-btn" onClick={() => setAberta(s)}><Eye size={13} /> Ver</button>{" "}
                          <button type="button" className="sm-btn sm-del" onClick={() => excluir(s)}><Trash2 size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>

        {aberta && (() => {
          const d = aberta.dados || {};
          const inp = d.inputs || { fipe: d.fipe, compra: d.compra, pretendido: d.pretendido, custos: d.custos, tipoCapital: d.tipoCapital, entrada: d.entrada, taxa: d.taxa, meses: d.meses, sistema: d.sistema };
          const res = d.resultados || null;
          const pct = (x) => (x == null || Number.isNaN(x) ? "—" : `${Number(x).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`);
          const linha = (rot, val, cor) => (
            <div key={rot} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #f1f5f9", fontSize: 13 }}>
              <span style={{ color: "#64748b" }}>{rot}</span><strong style={{ color: cor || "#0f172a" }}>{val}</strong>
            </div>
          );
          const projecao = (titulo, valorVenda, b) => {
            if (!b) return null;
            const mAv = valorVenda > 0 ? (b.avista.resultadoLiquido / valorVenda) * 100 : null;
            const finRows = res?.financiado && b.comFin ? [
              linha("Juros do financiamento", BRL(res.financiado.juros), "#b45309"),
              linha("Investimento financiado", BRL(b.comFin.investimentoTotal)),
              linha("Resultado líquido financiado", BRL(b.comFin.resultadoLiquido), b.comFin.resultadoLiquido < 0 ? "#b91c1c" : "#059669"),
              linha("Margem financiada", pct(valorVenda > 0 ? (b.comFin.resultadoLiquido / valorVenda) * 100 : null)),
            ] : [];
            return (
              <div className="db-card" style={{ padding: 16 }}>
                <div className="db-h3" style={{ fontSize: 14, marginBottom: 6 }}>{titulo} · venda de {BRL(valorVenda)}</div>
                <div className="db-eyebrow" style={{ marginTop: 8 }}>Capital próprio (à vista)</div>
                {linha("Investimento total", BRL(b.avista.investimentoTotal))}
                {linha("Resultado líquido", BRL(b.avista.resultadoLiquido), b.avista.resultadoLiquido < 0 ? "#b91c1c" : "#059669")}
                {linha("Margem", pct(mAv))}
                {res?.financiado && <div className="db-eyebrow" style={{ marginTop: 10 }}>Financiado</div>}
                {finRows}
                <p style={{ margin: "10px 0 0", fontSize: 12, fontWeight: 700, color: "#2563eb" }}>
                  Melhor opção: {b.melhor === "avista" ? "capital próprio" : "financiado"}{res?.financiado ? ` · diferença de ${BRL(Math.abs(b.diferenca))}` : ""}
                </p>
              </div>
            );
          };
          return (
            <div role="dialog" aria-label="Detalhes da simulação" onClick={(e) => { if (e.target === e.currentTarget) setAberta(null); }}
              style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(15,23,42,.45)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
              <div className="db-card" style={{ width: "100%", maxWidth: 920, maxHeight: "92vh", overflow: "auto" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14, gap: 12 }}>
                  <div>
                    <div className="db-eyebrow">Simulação de {dataHora(aberta.criado_em)}{aberta.criado_por_nome ? ` · ${aberta.criado_por_nome}` : ""}</div>
                    <div className="db-h3" style={{ fontFamily: "ui-monospace, monospace", fontSize: 20 }}>{aberta.placa}</div>
                    <div className="db-sub2">KM {aberta.km ? Number(aberta.km).toLocaleString("pt-BR") : "—"}</div>
                  </div>
                  <button type="button" className="sm-btn" onClick={() => setAberta(null)} aria-label="Fechar"><X size={14} /></button>
                </div>

                <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", marginBottom: 14 }}>
                  <div className="db-card" style={{ padding: 16 }}>
                    <div className="db-h3" style={{ fontSize: 14, marginBottom: 6 }}>Valores da operação</div>
                    {linha("Valor FIPE", BRL(inp.fipe))}
                    {linha("Valor de compra", BRL(inp.compra))}
                    {linha("Valor de venda pretendido", BRL(inp.pretendido))}
                    {linha("Custos adicionais", BRL(inp.custos))}
                    {linha("Tipo de capital", inp.tipoCapital || "—")}
                    {inp.tipoCapital === "Financiamento" && <>
                      {linha("Valor financiado", BRL(inp.valorFinanciado ?? inp.compra))}
                      {linha("Entrada", BRL(inp.entrada))}
                      {linha("Taxa mensal", pct(inp.taxa))}
                      {linha("Parcelas", `${inp.meses ?? "—"} meses`)}
                      {linha("Sistema", inp.sistema || "—")}
                    </>}
                  </div>
                  <div className="db-card" style={{ padding: 16 }}>
                    <div className="db-h3" style={{ fontSize: 14, marginBottom: 6 }}>Observações</div>
                    <p style={{ fontSize: 14, color: "#0f172a", whiteSpace: "pre-line", margin: 0 }}>{aberta.observacoes || "Sem observações."}</p>
                  </div>
                </div>

                {res ? (
                  <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", marginBottom: 14 }}>
                    {projecao("Venda pela FIPE", inp.fipe, res.pelaFipe)}
                    {projecao("Venda pelo valor pretendido", inp.pretendido, res.pelaPretendido)}
                  </div>
                ) : (
                  <p className="db-note" style={{ marginBottom: 14 }}>Esta simulação foi salva antes do detalhamento completo. Mostramos apenas o resumo guardado.</p>
                )}

                {fotos.length > 0 && (
                  <>
                    <div className="db-h3" style={{ fontSize: 14, marginBottom: 8 }}>Fotos ({fotos.length})</div>
                    <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))" }}>
                      {fotos.map((u, i) => <img key={i} src={u} alt={`Foto ${i + 1}`} className="sm-foto" loading="lazy" />)}
                    </div>
                  </>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
                  <button type="button" className="sm-btn sm-del" onClick={() => excluir(aberta)}><Trash2 size={13} /> Excluir simulação</button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </PageTransition>
  );
}

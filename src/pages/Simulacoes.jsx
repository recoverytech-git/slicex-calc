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

        {aberta && (
          <div role="dialog" aria-label="Detalhes da simulação" onClick={(e) => { if (e.target === e.currentTarget) setAberta(null); }}
            style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(15,23,42,.45)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
            <div className="db-card" style={{ width: "100%", maxWidth: 760, maxHeight: "90vh", overflow: "auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div><div className="db-eyebrow">Simulação de {dataHora(aberta.criado_em)}</div><div className="db-h3" style={{ fontFamily: "ui-monospace, monospace" }}>{aberta.placa}</div></div>
                <button type="button" className="sm-btn" onClick={() => setAberta(null)} aria-label="Fechar"><X size={14} /></button>
              </div>
              <div className="db-kgrid" style={{ marginBottom: 14 }}>
                <div className="db-kpi"><span className="db-kpi-l">FIPE</span><div className="db-kpi-v">{BRL(aberta.dados?.fipe)}</div></div>
                <div className="db-kpi"><span className="db-kpi-l">Compra</span><div className="db-kpi-v">{BRL(aberta.dados?.compra)}</div></div>
                <div className="db-kpi"><span className="db-kpi-l">Pretendido</span><div className="db-kpi-v">{BRL(aberta.dados?.pretendido)}</div></div>
              </div>
              {aberta.observacoes && <p style={{ fontSize: 14, color: "var(--text)", whiteSpace: "pre-line" }}><strong>Observações:</strong> {aberta.observacoes}</p>}
              {fotos.length > 0 && (
                <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", marginTop: 12 }}>
                  {fotos.map((u, i) => <img key={i} src={u} alt={`Foto ${i + 1}`} className="sm-foto" loading="lazy" />)}
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
                <button type="button" className="sm-btn sm-del" onClick={() => excluir(aberta)}><Trash2 size={13} /> Excluir simulação</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}

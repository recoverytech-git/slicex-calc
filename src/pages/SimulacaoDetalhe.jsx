// sem-rascunho: página de consulta de uma simulação salva
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FileDown, Trash2, Car, MessageSquare, Calculator, Target, Scale, ShieldAlert } from "lucide-react";
import Header from "../components/Header";
import BackLink from "../components/BackLink";
import PageTransition from "../components/PageTransition";
import DbCabeca from "../components/DbCabeca";
import { DB_CSS } from "../components/dbEstilos";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { urlsFotos, excluirSimulacao, podeConsultarSimulacoes } from "../lib/simulacoes";
import { gerarPdfSimulacaoSalva } from "../lib/simulacaoPdf";
import { carregarLogo, emitidoPor } from "../lib/relatorioPdf";
import logoPadrao from "../assets/logo.png";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PCT = (n) => (n == null || Number.isNaN(n) ? "—" : `${Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`);
const dataHora = (d) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const CSS = `
.sd-page{display:grid;gap:18px;grid-template-columns:1fr}
@media (min-width:880px){.sd-page{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.sd-full{grid-column:1 / -1}
.sd-linha{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #f1f5f9;font-size:13px;gap:12px}
.sd-linha span:first-child{color:#64748b}
.sd-linha strong{font-variant-numeric:tabular-nums;color:#0f172a;text-align:right}
.sd-foto{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:14px;border:1px solid #e2e8f0}
.sd-btn{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 16px;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#0f172a}
.sd-btn-p{background:#2563eb;border-color:#2563eb;color:#fff;box-shadow:0 8px 16px -4px rgba(37,99,235,.35)}
.sd-btn-d{border-color:#fecaca;color:#b91c1c;background:#fef2f2}
`;

function Linha({ rot, val, cor }) {
  return <div className="sd-linha"><span>{rot}</span><strong style={cor ? { color: cor } : undefined}>{val}</strong></div>;
}

function Projecao({ titulo, valorVenda, b, res }) {
  if (!b) return null;
  const mAv = valorVenda > 0 ? (b.avista.resultadoLiquido / valorVenda) * 100 : null;
  return (
    <section className="db-card">
      <DbCabeca Icone={Target} titulo={titulo} sub={`Venda de ${BRL(valorVenda)}`} />
      <div className="db-eyebrow" style={{ marginTop: 6 }}>Capital próprio (à vista)</div>
      <Linha rot="Investimento total" val={BRL(b.avista.investimentoTotal)} />
      <Linha rot="Resultado líquido" val={BRL(b.avista.resultadoLiquido)} cor={b.avista.resultadoLiquido < 0 ? "#b91c1c" : "#059669"} />
      <Linha rot="Margem" val={PCT(mAv)} />
      {res?.financiado && <>
        <div className="db-eyebrow" style={{ marginTop: 12 }}>Financiado</div>
        <Linha rot="Juros do financiamento" val={BRL(res.financiado.juros)} cor="#b45309" />
        <Linha rot="Investimento financiado" val={BRL(b.comFin.investimentoTotal)} />
        <Linha rot="Resultado líquido financiado" val={BRL(b.comFin.resultadoLiquido)} cor={b.comFin.resultadoLiquido < 0 ? "#b91c1c" : "#059669"} />
        <Linha rot="Margem financiada" val={PCT(valorVenda > 0 ? (b.comFin.resultadoLiquido / valorVenda) * 100 : null)} />
      </>}
      <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 700, color: "#2563eb", display: "flex", gap: 6, alignItems: "center" }}>
        <Scale size={14} /> Melhor opção: {b.melhor === "avista" ? "capital próprio" : "financiado"}{res?.financiado ? ` · diferença de ${BRL(Math.abs(b.diferenca))}` : ""}
      </p>
    </section>
  );
}

export default function SimulacaoDetalhe() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { perfil } = useAuth();
  const permitido = podeConsultarSimulacoes(perfil?.papel);
  const [sim, setSim] = useState(null);
  const [fotos, setFotos] = useState([]);
  const [erro, setErro] = useState(null);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    if (!permitido || !supabaseConfigurado) return;
    supabase.from("simulacoes_veiculo")
      .select("id, placa, km, observacoes, dados, fotos, criado_em, criado_por_nome")
      .eq("id", id).maybeSingle()
      .then(({ data, error }) => { if (error) setErro(error.message); else setSim(data); });
  }, [id, permitido]);

  useEffect(() => {
    if (!sim?.fotos?.length) { setFotos([]); return; }
    urlsFotos(sim.fotos).then(setFotos);
  }, [sim]);

  if (!permitido) {
    return (
      <PageTransition>
        <div className="page-bg"><Header subtitle="Simulação" /><main className="db-wrap"><BackLink />
          <section className="db-card" style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <ShieldAlert size={22} color="#b45309" /><span className="db-note">Esta área é restrita ao administrador, proprietário e gerente.</span>
          </section>
        </main></div>
      </PageTransition>
    );
  }

  const exportar = async () => {
    if (!sim) return;
    setExportando(true);
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const logo = await carregarLogo(logoPadrao);
      const dataUrls = [];
      for (const u of fotos) {
        try {
          const blob = await (await fetch(u)).blob();
          const data = await new Promise((resolve) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = () => resolve(null); fr.readAsDataURL(blob); });
          if (data) dataUrls.push(data);
        } catch { /* foto indisponível no relatório */ }
      }
      await gerarPdfSimulacaoSalva({ jsPDF, autoTable, sim, fotos: dataUrls, logo, emitido: emitidoPor(perfil) });
    } finally {
      setExportando(false);
    }
  };

  const excluir = async () => {
    if (!sim) return;
    if (!window.confirm(`Excluir a simulação da placa ${sim.placa} de ${dataHora(sim.criado_em)}? Esta ação não pode ser desfeita.`)) return;
    const { error } = await excluirSimulacao(sim);
    if (error) { setErro(error.message); return; }
    navigate("/simulacoes");
  };

  const d = sim?.dados || {};
  const inp = d.inputs || { fipe: d.fipe, compra: d.compra, pretendido: d.pretendido, custos: d.custos, tipoCapital: d.tipoCapital, entrada: d.entrada, taxa: d.taxa, meses: d.meses, sistema: d.sistema };
  const res = d.resultados || null;

  return (
    <PageTransition>
      <div className="page-bg">
        <style>{DB_CSS + CSS}</style>
        <Header subtitle="Simulação salva" />
        <main className="db-wrap">
          <BackLink />
          {erro && <section className="db-card"><p className="db-note" style={{ color: "#b91c1c", fontWeight: 700 }}>{erro}</p></section>}
          {!sim && !erro && <div className="skeleton" style={{ height: 160, borderRadius: 18 }} />}

          {sim && (
            <>
              <header className="db-head">
                <div>
                  <div className="db-eyebrow">Simulação de {dataHora(sim.criado_em)}{sim.criado_por_nome ? ` · ${sim.criado_por_nome}` : ""}</div>
                  <h1 className="db-title" style={{ fontFamily: "ui-monospace, monospace" }}>{sim.placa}</h1>
                  <p className="db-sub">KM {sim.km ? Number(sim.km).toLocaleString("pt-BR") : "—"} · veículo que nunca entrou no estoque</p>
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button type="button" className="sd-btn sd-btn-p" onClick={exportar} disabled={exportando}><FileDown size={16} /> {exportando ? "Gerando PDF…" : "Exportar PDF"}</button>
                  <button type="button" className="sd-btn sd-btn-d" onClick={excluir}><Trash2 size={15} /> Excluir</button>
                </div>
              </header>

              <div className="sd-page">
                <section className="db-card">
                  <DbCabeca Icone={Car} titulo="Veículo" sub="Somente dados do veículo" />
                  <Linha rot="Placa" val={sim.placa} />
                  <Linha rot="Quilometragem" val={sim.km ? `${Number(sim.km).toLocaleString("pt-BR")} km` : "—"} />
                  <Linha rot="Data da avaliação" val={dataHora(sim.criado_em)} />
                  <Linha rot="Registrado por" val={sim.criado_por_nome || "—"} />
                </section>

                <section className="db-card">
                  <DbCabeca Icone={Calculator} titulo="Valores da operação" sub="Mesmos valores da tela do Simulador" />
                  <Linha rot="Valor FIPE" val={BRL(inp.fipe)} />
                  <Linha rot="Valor de compra" val={BRL(inp.compra)} />
                  <Linha rot="Valor de venda pretendido" val={BRL(inp.pretendido)} />
                  <Linha rot="Custos adicionais" val={BRL(inp.custos)} />
                  <Linha rot="Tipo de capital" val={inp.tipoCapital || "—"} />
                  {inp.tipoCapital === "Financiamento" && <>
                    <Linha rot="Valor financiado" val={BRL(inp.valorFinanciado ?? inp.compra)} />
                    <Linha rot="Entrada" val={BRL(inp.entrada)} />
                    <Linha rot="Taxa mensal" val={PCT(inp.taxa)} />
                    <Linha rot="Parcelas" val={`${inp.meses ?? "—"} meses`} />
                    <Linha rot="Sistema" val={inp.sistema || "—"} />
                  </>}
                </section>

                <section className="db-card sd-full">
                  <DbCabeca Icone={MessageSquare} titulo="Observações" sub="Estado do veículo, detalhes e avarias" />
                  <p style={{ fontSize: 15, color: "var(--text)", whiteSpace: "pre-line", margin: 0, lineHeight: 1.7 }}>{sim.observacoes || "Sem observações registradas."}</p>
                </section>

                {res ? (
                  <>
                    <Projecao titulo="Venda pela FIPE" valorVenda={inp.fipe} b={res.pelaFipe} res={res} />
                    <Projecao titulo="Venda pelo valor pretendido" valorVenda={inp.pretendido} b={res.pelaPretendido} res={res} />
                  </>
                ) : (
                  <section className="db-card sd-full"><p className="db-note">Esta simulação foi salva antes do detalhamento completo. Os valores acima são o resumo guardado.</p></section>
                )}

                {fotos.length > 0 && (
                  <section className="db-card sd-full">
                    <DbCabeca Icone={Car} titulo={`Fotos (${fotos.length})`} sub="Clique na imagem para ampliar" />
                    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
                      {fotos.map((u, i) => (
                        <a key={i} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`Foto ${i + 1}`} className="sd-foto" loading="lazy" /></a>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </PageTransition>
  );
}

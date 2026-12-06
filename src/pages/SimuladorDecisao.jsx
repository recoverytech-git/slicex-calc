import ProjecaoJet from "../components/ProjecaoJet";
import SimulacaoDesconto from "../components/SimulacaoDesconto";
import logoPadrao from "../assets/logo.png";
import { carregarLogo } from "../lib/relatorioPdf";
import { parseMoeda, mascararReais } from "../lib/moeda";
import { useEffect, useMemo, useState } from "react";
import { Save, ImagePlus, AlertTriangle, CheckCircle2, MessageSquare, X } from "lucide-react";
import { salvarSimulacao, verificarPlaca, placaValida, normalizarPlaca } from "../lib/simulacoes";
import { useAuth } from "../lib/auth";
import { Calculator, Car, Target, Banknote, Percent, CalendarDays, Landmark, Scale, FileDown } from "lucide-react";
import { gerarPdfSimulacao } from "../lib/simuladorPdf";
import PageTransition from "../components/PageTransition";
import Header from "../components/Header";
import BackLink from "../components/BackLink";
import { useRascunho } from "../lib/rascunho";
import { simularDecisao } from "../lib/decisao";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PCT = (n) => (n == null ? "—" : `${Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`);

const CSS = `
.sd-wrap{max-width:1440px;margin:0 auto;padding:24px 16px 48px;display:flex;flex-direction:column;gap:20px}
@media (min-width:640px){.sd-wrap{padding:24px 24px 48px}}
@media (min-width:1024px){.sd-wrap{padding:24px 32px 48px}}
.sd-card{background:var(--surface);border:1px solid rgba(226,232,240,.8);border-radius:20px;box-shadow:0 1px 3px rgba(15,23,42,.03),0 10px 25px -5px rgba(15,23,42,.04);padding:22px}
.sd-eyebrow{font-family:Inter,system-ui,sans-serif;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#64748b}
.sd-title{font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-size:26px;font-weight:800;letter-spacing:-.02em;color:var(--text);margin:4px 0 4px}
.sd-sub{font-size:13px;color:var(--text-dim);margin:0}
.sd-head{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.sd-icon{width:40px;height:40px;min-width:40px;border-radius:12px;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;border:1px solid #dbeafe}
.sd-h2{font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-size:16px;font-weight:800;color:var(--text);margin:0}
.sd-hsub{font-size:12px;color:var(--text-dim);margin:2px 0 0}
.sd-row{display:grid;gap:14px;grid-template-columns:1fr}
@media (min-width:640px){.sd-row{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:1024px){.sd-row{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (min-width:1280px){.sd-row.sd-row-5{grid-template-columns:repeat(5,minmax(0,1fr))}}
.sd-row+.sd-row{margin-top:16px}
.sd-label{display:block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#64748b;margin-bottom:6px;white-space:nowrap}
.sd-input{width:100%;height:44px;padding:0 14px;border-radius:12px;border:1px solid #cbd5e1;background:#fff;font-size:14px;color:#0f172a;outline:none;transition:border-color .2s,box-shadow .2s;box-sizing:border-box}
.sd-input:focus{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.15)}
.sd-input::placeholder{color:#94a3b8}
.sd-results{display:grid;gap:16px;grid-template-columns:1fr}
@media (min-width:1024px){.sd-results{grid-template-columns:repeat(2,minmax(0,1fr))}}
.sd-tile{border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;background:#f8fafc}
.sd-tile-l{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#64748b}
.sd-tile-v{font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-size:20px;font-weight:800;color:#0f172a;margin-top:4px;font-variant-numeric:tabular-nums}
.sd-line{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #eef2f7;font-size:13px}
.sd-line span:first-child{color:#64748b}
.sd-line strong{font-variant-numeric:tabular-nums;color:#0f172a}
.sd-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.04em}
.sd-badge-ok{background:#ecfdf5;color:#059669;border:1px solid #a7f3d0}
.sd-badge-warn{background:#fffbeb;color:#b45309;border:1px solid #fde68a}
.sd-best{box-shadow:0 0 0 2px #10b981,0 10px 25px -5px rgba(16,185,129,.2)}
.sd-btn-pdf{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 18px;border-radius:12px;background:#2563eb;color:#fff;font-size:13px;font-weight:700;border:none;cursor:pointer;box-shadow:0 8px 16px -4px rgba(37,99,235,.35)}
.sd-btn-pdf:disabled{opacity:.5;cursor:not-allowed}
.sd-empty{text-align:center;color:#64748b;font-size:14px;padding:28px 12px}
`;

function Campo({ rotulo, value, onChange, inputMode = "decimal", placeholder, readOnly = false }) {
  return (
    <div>
      <label className="sd-label">{rotulo}</label>
      <input className="sd-input" inputMode={inputMode} value={value} onChange={onChange} placeholder={placeholder} readOnly={readOnly} style={readOnly ? { background: "#f1f5f9", color: "#475569", cursor: "not-allowed" } : undefined} />
    </div>
  );
}

function Seletor({ rotulo, value, onChange, opcoes }) {
  return (
    <div>
      <label className="sd-label">{rotulo}</label>
      <select className="sd-input" value={value} onChange={onChange} style={{ cursor: "pointer" }}>
        {opcoes.map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
}

/** Miniatura de uma foto selecionada, com botão para remover antes de salvar. */
function MiniaturaFoto({ arquivo, numero, onRemover }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    const url = URL.createObjectURL(arquivo);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);
  return (
    <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", border: "1px solid #e2e8f0", aspectRatio: "4 / 3", background: "#f8fafc" }}>
      {src && <img src={src} alt={`Foto ${numero}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      <span style={{ position: "absolute", left: 6, bottom: 6, fontSize: 11, fontWeight: 700, color: "#fff", background: "rgba(15,23,42,.65)", padding: "2px 7px", borderRadius: 999 }}>{numero}</span>
      <button type="button" onClick={onRemover} aria-label={`Remover foto ${numero}`}
        style={{ position: "absolute", top: 6, right: 6, width: 24, height: 24, borderRadius: 999, border: "none", background: "rgba(15,23,42,.7)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
        <X size={13} />
      </button>
    </div>
  );
}

export default function SimuladorDecisao() {
  const [v, setV] = useRascunho("simulador.form", { placa: "", km: "", observacoes: "", fipe: "", compra: "", pretendido: "", custos: "", tipoCapital: "Próprio", valorFinanciado: "", entrada: "", taxa: "3.9", meses: "1", sistema: "Price" });
  const num = (k) => { const x = parseMoeda(v[k]); return Number.isFinite(x) ? x : 0; };
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const setMoeda = (k) => (e) => setV({ ...v, [k]: mascararReais(e.target.value).exibicao });
  const r = useMemo(() => simularDecisao({
    fipe: num("fipe"), compra: num("compra"), pretendido: num("pretendido"), custos: num("custos"),
    tipoCapital: v.tipoCapital, valorFinanciado: num("compra"), entrada: num("entrada"),
    taxa: num("taxa"), meses: num("meses"), sistema: v.sistema,
  }), [v]);
  const temValores = num("compra") > 0 && (num("fipe") > 0 || num("pretendido") > 0);
  const { perfil } = useAuth();
  const [arquivos, setArquivos] = useState([]);
  const [statusPlaca, setStatusPlaca] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [msgSalvar, setMsgSalvar] = useState(null);
  const placaN = normalizarPlaca(v.placa);
  const kmNum = parseInt(String(v.km || "").replace(/\D/g, ""), 10) || 0;
  useEffect(() => {
    if (!placaValida(placaN)) { setStatusPlaca(null); return; }
    const t = setTimeout(async () => {
      const { data, error } = await verificarPlaca(placaN);
      setStatusPlaca(error ? { erro: error.message } : data);
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placaN]);
  const bloqueada = !!statusPlaca?.no_estoque;
  const podeSalvar = temValores && placaValida(placaN) && !bloqueada && !salvando;
  const dataCurta = (d) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const selecionarFotos = (e) => {
    const novas = Array.from(e.target.files || []);
    e.target.value = "";
    setArquivos((atuais) => [...atuais, ...novas].slice(0, 15));
  };
  const salvar = async () => {
    setSalvando(true); setMsgSalvar(null);
    const dados = {
      // resumo (para a lista) + simulação completa (para o detalhe, igual à tela do Simulador)
      fipe: num("fipe"), compra: num("compra"), pretendido: num("pretendido"), melhorPretendido: r.pelaPretendido.melhor,
      inputs: {
        fipe: num("fipe"), compra: num("compra"), pretendido: num("pretendido"), custos: num("custos"),
        tipoCapital: v.tipoCapital, valorFinanciado: v.tipoCapital === "Financiamento" ? num("compra") : 0,
        entrada: num("entrada"), taxa: num("taxa"), meses: num("meses"), sistema: v.sistema,
      },
      resultados: { pelaFipe: r.pelaFipe, pelaPretendido: r.pelaPretendido, financiado: r.financiado },
    };
    const { error } = await salvarSimulacao({ perfil, placa: placaN, km: kmNum, observacoes: v.observacoes, dados, arquivos });
    setSalvando(false);
    if (error) { setMsgSalvar({ tipo: "erro", texto: error.message }); return; }
    setMsgSalvar({ tipo: "ok", texto: "Simulação salva no histórico da placa." });
    setArquivos([]);
    setV((p) => ({ ...p, placa: "", km: "", observacoes: "" }));
    setStatusPlaca(null);
  };
  const cardVeiculo = (
    <section className="sd-card" style={{ marginBottom: 18 }}>
      <div className="sd-head">
        <div className="sd-icon"><Car size={18} /></div>
        <div><h2 className="sd-h2">Veículo da avaliação</h2><p className="sd-hsub">Somente dados do veículo. Nenhum dado do cliente é guardado.</p></div>
      </div>
      <div className="sd-row sd-row-2">
        <div><label className="sd-label">Placa</label>
          <input className="sd-input" value={v.placa} onChange={(e) => setV({ ...v, placa: e.target.value.toUpperCase() })} placeholder="ABC1D23" maxLength={8} style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700 }} /></div>
        <div><label className="sd-label">Quilometragem atual</label>
          <input className="sd-input" inputMode="numeric" value={v.km ? kmNum.toLocaleString("pt-BR") : ""} onChange={(e) => setV({ ...v, km: e.target.value.replace(/\D/g, "") })} placeholder="Ex.: 85.000" /></div>
      </div>
      {statusPlaca && !statusPlaca.erro && (
        <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 700, color: bloqueada ? "#b91c1c" : statusPlaca.simulacoes ? "#b45309" : "#059669", display: "flex", gap: 8, alignItems: "center" }}>
          {bloqueada ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
          {bloqueada
            ? "Esta placa já está cadastrada no estoque. Simulações são só para veículos que nunca entraram no estoque."
            : statusPlaca.simulacoes
              ? `Já existe ${statusPlaca.simulacoes} simulação(ões) desta placa. Última em ${dataCurta(statusPlaca.ultima)}. Esta será mais uma passagem no histórico.`
              : "Placa nova: nenhuma simulação anterior."}
        </p>
      )}
      <div style={{ marginTop: 16 }}>
        <label className="sd-label">Fotos (até 15) · {arquivos.length} selecionada(s)</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginTop: 6 }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, height: 42, padding: "0 16px", borderRadius: 12, border: "1px dashed #93c5fd", background: "#eff6ff", color: "#2563eb", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            <ImagePlus size={16} /> Adicionar fotos
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selecionarFotos} style={{ display: "none" }} />
          </label>
          {arquivos.length > 0 && <button type="button" onClick={() => setArquivos([])} style={{ background: "none", border: "none", color: "#b91c1c", fontWeight: 700, cursor: "pointer", fontSize: 13 }}>Remover todas</button>}
        </div>
        {arquivos.length > 0 && (
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", marginTop: 12 }}>
            {arquivos.map((f, idx) => <MiniaturaFoto key={`${f.name}-${idx}`} arquivo={f} numero={idx + 1} onRemover={() => setArquivos((a) => a.filter((_, k) => k !== idx))} />)}
          </div>
        )}
        <p className="sd-hsub" style={{ marginTop: 10 }}>JPG, PNG ou WebP até 8 MB cada. Fotos grandes são reduzidas automaticamente antes de salvar.</p>
      </div>
    </section>
  );
  const cardObservacoes = (
    <section className="sd-card" style={{ marginBottom: 18 }}>
      <div className="sd-head">
        <div className="sd-icon"><MessageSquare size={18} /></div>
        <div><h2 className="sd-h2">Observações</h2><p className="sd-hsub">Estado do veículo, detalhes e avarias.</p></div>
      </div>
      <textarea className="sd-input" style={{ height: "auto", minHeight: 96, padding: 12 }} rows={4} value={v.observacoes} onChange={(e) => setV({ ...v, observacoes: e.target.value })} placeholder="Ex.: pneus novos, arranhão na porta traseira" />
      {msgSalvar && <p style={{ margin: "12px 0 0", fontSize: 13, fontWeight: 700, color: msgSalvar.tipo === "ok" ? "#059669" : "#b91c1c" }}>{msgSalvar.texto}</p>}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
        <button type="button" className="sd-btn-pdf" disabled={!podeSalvar} onClick={salvar} style={{ opacity: podeSalvar ? 1 : 0.5 }}>
          <Save size={16} /> {salvando ? "Salvando…" : "Salvar simulação"}
        </button>
      </div>
    </section>
  );

  const gerarPdf = async () => gerarPdfSimulacao({ logo: await carregarLogo(logoPadrao),
    entradas: [
      ["Valor FIPE", BRL(num("fipe"))],
      ["Valor de compra", BRL(num("compra"))],
      ["Valor pretendido", BRL(num("pretendido"))],
      ["Custos adicionais", BRL(num("custos"))],
      ["Tipo de capital", v.tipoCapital],
      ...(v.tipoCapital === "Financiamento" ? [
        ["Valor financiado", BRL(num("compra"))],
        ["Entrada", BRL(num("entrada"))],
        ["Taxa mensal", PCT(num("taxa"))],
        ["Parcelas", `${num("meses")}x (${v.sistema})`],
      ] : []),
    ],
    r, BRL, PCT,
  });
  const financiando = v.tipoCapital === "Financiamento";

  const bloco = (titulo, Icone, b, valorVenda) => {
    const margemAv = valorVenda > 0 ? (b.avista.resultadoLiquido / valorVenda) * 100 : null;
    const margemFin = valorVenda > 0 ? (b.comFin.resultadoLiquido / valorVenda) * 100 : null;
    const melhorAv = b.melhor === "avista";
    return (
      <section className={`sd-card ${r.financiado && melhorAv ? "sd-best" : ""}`}>
        <div className="sd-head">
          <div className="sd-icon"><Icone size={18} /></div>
          <div>
            <h2 className="sd-h2">{titulo}</h2>
            <p className="sd-hsub">Valor de venda considerado: {BRL(valorVenda)}</p>
          </div>
        </div>

        <div className="sd-results" style={{ gridTemplateColumns: "1fr", marginBottom: 14 }}>
          <div className="sd-tile">
            <div className="sd-tile-l">À vista · resultado líquido</div>
            <div className="sd-tile-v" style={{ color: b.avista.resultadoLiquido < 0 ? "#b91c1c" : "#059669" }}>{BRL(b.avista.resultadoLiquido)}</div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>Margem {PCT(margemAv)}</div>
          </div>
          {r.financiado && (
            <div className="sd-tile">
              <div className="sd-tile-l">Financiado · resultado líquido</div>
              <div className="sd-tile-v" style={{ color: b.comFin.resultadoLiquido < 0 ? "#b91c1c" : "#059669" }}>{BRL(b.comFin.resultadoLiquido)}</div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>Margem {PCT(margemFin)}</div>
            </div>
          )}
        </div>

        <div className="sd-line"><span>Investimento à vista</span><strong>{BRL(b.avista.investimentoTotal)}</strong></div>
        {r.financiado && <>
          <div className="sd-line"><span>Juros do financiamento ({r.financiado.sistema}, {r.financiado.n}x)</span><strong style={{ color: "#b45309" }}>{BRL(b.comFin.custosTotais - b.avista.totalCustosAdicionais)}</strong></div>
          <div className="sd-line"><span>Investimento financiado</span><strong>{BRL(b.comFin.investimentoTotal)}</strong></div>
        </>}

        <div style={{ marginTop: 14 }}>
          {r.financiado ? (
            <span className={`sd-badge ${b.diferenca >= 0 ? "sd-badge-ok" : "sd-badge-warn"}`}>
              <Scale size={13} /> Melhor: {melhorAv ? "à vista" : "financiado"} · diferença {BRL(Math.abs(b.diferenca))}
            </span>
          ) : (
            <span className="sd-badge sd-badge-ok"><Banknote size={13} /> Compra à vista</span>
          )}
        </div>
      </section>
    );
  };

  return (
    <PageTransition>
      <div className="page-bg min-h-screen">
        <style>{CSS}</style>
        <Header subtitle="Simulador: comprar à vista x financiar" />
        <main className="sd-wrap">
          <BackLink />

          <header>
            <div className="sd-eyebrow">Análise de decisão</div>
            <h1 className="sd-title">Simulador de decisão</h1>
            <p className="sd-sub">Mesma lógica do Calcula-Car. Nada é salvo no estoque.</p>
          </header>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="sd-btn-pdf" disabled={!temValores} onClick={() => gerarPdf()}>
              <FileDown size={16} /> Gerar PDF para o cliente
            </button>
          </div>

          {cardVeiculo}
          <section className="sd-card">
            <div className="sd-head">
              <div className="sd-icon"><Calculator size={18} /></div>
              <div>
                <h2 className="sd-h2">Dados da operação</h2>
                <p className="sd-hsub">Informe os valores do veículo e o tipo de capital</p>
              </div>
            </div>
            <div className="sd-row sd-row-5">
              <Campo rotulo="Valor FIPE (R$)" value={mascararReais(v.fipe).exibicao} onChange={setMoeda("fipe")} />
              <Campo rotulo="Valor de compra (R$)" value={mascararReais(v.compra).exibicao} onChange={setMoeda("compra")} />
              <Campo rotulo="Valor pretendido (R$)" value={mascararReais(v.pretendido).exibicao} onChange={setMoeda("pretendido")} />
              <Campo rotulo="Custos adicionais (R$)" value={mascararReais(v.custos).exibicao} onChange={setMoeda("custos")} />
              <Seletor rotulo="Tipo de capital" value={v.tipoCapital} onChange={(e) => { const t = e.target.value; setV((p) => ({ ...p, tipoCapital: t, ...(t === "Financiamento" ? { taxa: "3.9", meses: "1" } : {}) })); }} opcoes={["Próprio", "Financiamento"]} />
            </div>

            {financiando && (
              <>
                <div className="sd-head" style={{ margin: "22px 0 16px" }}>
                  <div className="sd-icon"><Landmark size={18} /></div>
                  <div>
                    <h2 className="sd-h2">Financiamento</h2>
                    <p className="sd-hsub">Valor financiado menos a entrada, com juros pela tabela escolhida</p>
                  </div>
                </div>
                <div className="sd-row sd-row-5">
                  <Campo rotulo="Valor financiado (R$)" value={mascararReais(v.compra).exibicao} onChange={() => {}} readOnly />
                  <Campo rotulo="Entrada (R$)" value={mascararReais(v.entrada).exibicao} onChange={setMoeda("entrada")} />
                  <Campo rotulo="Taxa mensal (%)" value={v.taxa} onChange={set("taxa")} />
                  <Campo rotulo="Parcelas (meses)" value={v.meses} onChange={set("meses")} inputMode="numeric" />
                  <Seletor rotulo="Sistema" value={v.sistema} onChange={set("sistema")} opcoes={["Price", "SAC"]} />
                </div>
              </>
            )}
          </section>

          {cardObservacoes}
          <ProjecaoJet jm={r.financiado?.juros ?? 0} parcelas={num("meses") || null} padraoHoje variante="sd" titulo="Projeção de J.E.T da simulação" sub="Simulação começa hoje: juros do financiamento até a data escolhida" />
          <SimulacaoDesconto variante="sd" fipe={num("fipe")} compra={num("compra")} pretendido={num("pretendido")} custos={num("custos")} juros={r.financiado?.juros ?? 0} />
          {temValores ? (
            <div className="sd-results">
              {bloco("Venda pela FIPE", Car, r.pelaFipe, num("fipe"))}
              {bloco("Venda pelo valor pretendido", Target, r.pelaPretendido, num("pretendido"))}
            </div>
          ) : (
            <section className="sd-card"><p className="sd-empty">Informe o valor de compra e a FIPE ou o valor pretendido para ver a simulação.</p></section>
          )}
        </main>
      </div>
    </PageTransition>
  );
}

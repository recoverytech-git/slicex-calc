import { useEffect, useState } from "react";
import { CalendarClock, Info } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { usePermissaoPropria } from "../lib/permissoes";
import { coberturaDual, mesesJanela, alocarPagamentos } from "../lib/vencimentos";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const X = (n) => (n == null ? "—" : `${Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x`);
const dataBR = (iso) => { const [a, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${a}`; };
const TH = { padding: "10px 12px", fontSize: 11, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "#64748b", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #e2e8f0" };
const TD = { padding: "11px 12px", fontSize: 14, textAlign: "right", borderBottom: "1px solid #f1f5f9", fontVariantNumeric: "tabular-nums" };
const mesPorExtenso = (ym) => { const [a, m] = ym.split("-").map(Number); return new Date(a, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); };

/** Vencimentos do estoque: juros a vencer por mês (6+ meses), abatimento por venda, cobertura pela FIPE e pelo pretendido. */
export default function VencimentosEstoque() {
  const perm = usePermissaoPropria();
  const pode = perm.podeVer("ver_valores_financeiros");
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  const [statusFiltro, setStatusFiltro] = useState("todos");
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    if (!pode || !supabaseConfigurado) return undefined;
    const carregar = async () => {
      const { data, error } = await supabase.rpc("vencimentos_estoque");
      if (error) { setErro(error.message); return; }
      setErro(null);
      setDados(data || { veiculos: [], vencimentos: [], hoje: new Date().toISOString().slice(0, 10) });
      setAtualizadoEm(new Date());
    };
    carregar();
    const t = setInterval(carregar, 60000);
    const aoVoltar = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", aoVoltar); };
  }, [pode]);

  if (!pode) return null;
  const hoje = dados?.hoje || new Date().toISOString().slice(0, 10);
  const vencs = dados?.vencimentos || [];
  const veics = dados?.veiculos || [];
  const meses = mesesJanela(hoje, vencs, 6);
  const linhas = coberturaDual(veics, vencs, meses, hoje);
  const soma = (k) => linhas.reduce((s, l) => s + (l[k] || 0), 0);
  const jetHoje = veics.filter((v) => v.status !== "vendido").reduce((s, v) => s + (Number(v.saldo_juros ?? v.juros_hoje) || 0), 0);
  const alocados = alocarPagamentos(vencs, veics);
  const todos = veics.map((v) => ({ v, itens: alocados.filter((x) => x.id === v.id).sort((a, b) => a.vencimento.localeCompare(b.vencimento)) }));
  const filtrados = statusFiltro === "todos" ? todos : todos.filter(({ v }) => v.status === statusFiltro);
  const POR_PAGINA = 6;
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const porVeiculo = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  const STATUS = [["todos", "Todos"], ["em_preparacao", "Em preparação"], ["disponivel", "Disponível"], ["reservado", "Reservado"], ["vendido", "Vendido"]];

  return (
    <section className="db-card">
      <DbCabeca Icone={CalendarClock} titulo="Vencimentos do estoque" sub={`Juros a vencer mês a mês · atualizado às ${atualizadoEm ? atualizadoEm.toLocaleTimeString("pt-BR") : "…"}`} />
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 14, padding: "14px 16px", marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: "#1e293b" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "#1e3a8a", marginBottom: 6 }}><Info size={15} /> Como ler esta tabela</div>
        <div><b>Vencimento:</b> cada veículo vence 30 dias após a data de aquisição. Financiamentos com várias parcelas vencem uma parcela a cada 30 dias, a partir da aquisição.</div>
        <div><b>Juros a vencer:</b> o juros contratado que vence naquele mês. É o valor do contrato, não o acumulado até hoje.</div>
        <div><b>Abatido na venda:</b> veículo vendido antes do vencimento. O juros a vencer é pago pela própria venda e sai da lacuna.</div>
        <div><b>Margem</b> = FIPE (ou pretendido) − compra − J.E.T até hoje. <b>Cobertura</b> = margem ÷ juros do mês. <b>Lacuna</b> = juros − margem.</div>
        <div style={{ marginTop: 6 }}><b>Por que o total de vencimentos é diferente do J.E.T?</b> O J.E.T é o juros já acumulado até hoje. Os vencimentos somam o juros contratado que ainda vai vencer. Os dois valores medem coisas diferentes.</div>
      </div>
      {erro && <p style={{ color: "#b91c1c", fontWeight: 700 }}>{erro}</p>}
      {!erro && !dados && <div className="skeleton" style={{ height: 120, borderRadius: 14 }} />}
      {dados && (
        <>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14, marginBottom: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1040 }}>
              <thead>
                <tr>
                  <th style={{ ...TH, textAlign: "left" }} rowSpan={2}>Mês</th>
                  <th style={TH} rowSpan={2}>Veículos</th>
                  <th style={{ ...TH, color: "#b45309" }} rowSpan={2}>Juros a vencer</th>
                  <th style={{ ...TH, color: "#0f766e" }} rowSpan={2}>Pago</th>
                  <th style={{ ...TH, color: "#b91c1c" }} rowSpan={2}>Em aberto</th>
                  <th style={{ ...TH, color: "#0f766e" }} rowSpan={2}>Abatido na venda</th>
                  <th colSpan={3} style={{ ...TH, textAlign: "center", color: "#1d4ed8", borderLeft: "1px solid #e2e8f0" }}>Pela FIPE</th>
                  <th colSpan={3} style={{ ...TH, textAlign: "center", color: "#7c3aed", borderLeft: "1px solid #e2e8f0" }}>Pelo pretendido</th>
                </tr>
                <tr>
                  <th style={{ ...TH, borderLeft: "1px solid #e2e8f0" }}>Margem</th><th style={TH}>Cobertura</th><th style={{ ...TH, color: "#b91c1c" }}>Lacuna</th>
                  <th style={{ ...TH, borderLeft: "1px solid #e2e8f0" }}>Margem</th><th style={TH}>Cobertura</th><th style={{ ...TH, color: "#b91c1c" }}>Lacuna</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.mes} style={{ background: l.vencido ? "#fef2f2" : undefined }}>
                    <td style={{ ...TD, textAlign: "left", fontWeight: 700, textTransform: "capitalize" }}>
                      {mesPorExtenso(l.mes)} {l.vencido && <span style={{ fontSize: 11, color: "#b91c1c", fontWeight: 800 }}>· passou</span>}
                      <div style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{l.placas.join(", ") || "sem vencimento"}{l.placasAbat.length ? ` · abatido: ${l.placasAbat.join(", ")}` : ""}</div>
                    </td>
                    <td style={TD}>{l.qtd}</td>
                    <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{l.juros > 0 ? BRL(l.juros) : "—"}</td>
                    <td style={{ ...TD, fontWeight: 700, color: "#0f766e" }}>{l.pago > 0 ? BRL(l.pago) : "—"}</td>
                    <td style={{ ...TD, fontWeight: 800, color: l.aberto > 0 ? "#b91c1c" : "#059669" }}>{l.juros > 0 ? BRL(l.aberto) : "—"}</td>
                    <td style={{ ...TD, fontWeight: 700, color: "#0f766e" }}>{l.abatido > 0 ? BRL(l.abatido) : "—"}</td>
                    <td style={{ ...TD, borderLeft: "1px solid #e2e8f0", color: l.margemFipe < 0 ? "#b91c1c" : "#334155" }}>{l.juros > 0 ? BRL(l.margemFipe) : "—"}</td>
                    <td style={{ ...TD, fontWeight: 800, color: l.cobFipe != null && l.cobFipe < 1 ? "#b91c1c" : "#059669" }}>{X(l.cobFipe)}</td>
                    <td style={{ ...TD, fontWeight: 800, color: l.lacunaFipe > 0 ? "#b91c1c" : "#059669" }}>{l.juros === 0 ? "sem juros" : l.lacunaFipe > 0 ? BRL(l.lacunaFipe) : "coberto"}</td>
                    <td style={{ ...TD, borderLeft: "1px solid #e2e8f0", color: l.margemPret < 0 ? "#b91c1c" : "#334155" }}>{l.juros > 0 ? BRL(l.margemPret) : "—"}</td>
                    <td style={{ ...TD, fontWeight: 800, color: l.cobPret != null && l.cobPret < 1 ? "#b91c1c" : "#059669" }}>{X(l.cobPret)}</td>
                    <td style={{ ...TD, fontWeight: 800, color: l.lacunaPret > 0 ? "#b91c1c" : "#059669" }}>{l.juros === 0 ? "sem juros" : l.lacunaPret > 0 ? BRL(l.lacunaPret) : "coberto"}</td>
                  </tr>
                ))}
                <tr style={{ background: "#f8fafc" }}>
                  <td style={{ ...TD, textAlign: "left", fontWeight: 800 }}>Total do período</td>
                  <td style={TD}>—</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{BRL(soma("juros"))}</td>
                  <td style={{ ...TD, fontWeight: 700, color: "#0f766e" }}>{BRL(soma("pago"))}</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#b91c1c" }}>{BRL(soma("aberto"))}</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#0f766e" }}>{BRL(soma("abatido"))}</td>
                  <td style={TD} colSpan={2}>—</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#b91c1c" }}>{BRL(soma("lacunaFipe"))}</td>
                  <td style={TD} colSpan={2}>—</td>
                  <td style={{ ...TD, fontWeight: 800, color: "#b91c1c" }}>{BRL(soma("lacunaPret"))}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginBottom: 18 }}>
            <div style={{ border: "1px solid #fde68a", background: "#fffbeb", borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#92400e" }}>J.E.T acumulado hoje (carteira)</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#b45309" }}>{BRL(jetHoje)}</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>Juros já transcorrido nos veículos ativos.</div>
            </div>
            <div style={{ border: "1px solid #bfdbfe", background: "#eff6ff", borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#1d4ed8" }}>Juros a vencer nos meses (tabela)</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#1d4ed8" }}>{BRL(soma("juros"))}</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>Juros contratado que ainda vai vencer na janela.</div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, margin: "4px 0 10px" }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>Veículo por veículo: J.E.T até hoje (ou até a venda), pagamentos e saldo</div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, color: "#475569" }}>
              Status
              <select value={statusFiltro} onChange={(e) => { setStatusFiltro(e.target.value); setPagina(1); }} style={{ padding: "7px 10px", borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 13, background: "#fff" }}>
                {STATUS.map(([val, rot]) => <option key={val} value={val}>{rot}</option>)}
              </select>
            </label>
          </div>
          <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead><tr>
                <th style={{ ...TH, textAlign: "left" }}>Veículo</th>
                <th style={{ ...TH, textAlign: "left" }}>Aquisição</th>
                <th style={{ ...TH, textAlign: "left" }}>Status</th>
                <th style={{ ...TH, color: "#b45309" }}>J.E.T até hoje / venda</th>
                <th style={{ ...TH, color: "#0f766e" }}>Pagamentos</th>
                <th style={{ ...TH, color: "#b91c1c" }}>Saldo de juros</th>
                <th style={{ ...TH, textAlign: "left" }}>Vencimentos</th>
              </tr></thead>
              <tbody>
                {porVeiculo.map(({ v, itens }) => {
                  const jet = Number(v.jet_ate ?? v.juros_hoje) || 0;
                  const pago = Number(v.juros_pago) || 0;
                  const saldo = Number(v.saldo_juros ?? (jet - pago));
                  return (
                    <tr key={v.id}>
                      <td style={{ ...TD, textAlign: "left", fontWeight: 700 }}>{v.modelo}<div style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{v.placa}</div></td>
                      <td style={{ ...TD, textAlign: "left" }}>{dataBR(v.aquis)}</td>
                      <td style={{ ...TD, textAlign: "left" }}>{v.status}</td>
                      <td style={{ ...TD, fontWeight: 800, color: "#b45309" }}>{BRL(jet)}</td>
                      <td style={{ ...TD, fontWeight: 700, color: "#0f766e" }}>{BRL(pago)}</td>
                      <td style={{ ...TD, fontWeight: 800, color: saldo > 0 ? "#b91c1c" : "#059669" }}>{BRL(saldo)}</td>
                      <td style={{ ...TD, textAlign: "left" }}>
                        {itens.length === 0 && <span style={{ color: "#64748b" }}>sem financiamento</span>}
                        {itens.map((x) => (
                          <div key={`${x.parcela}-${x.vencimento}`} style={{ fontSize: 13 }}>
                            {x.parcela > 1 ? `Parcela ${x.parcela} · ` : `Venc. ${x.parcela} · `}{dataBR(x.vencimento)} · <b style={{ color: "#b45309" }}>{BRL(x.juros)}</b> · <span style={{ color: "#0f766e" }}>pago {BRL(x.pago)}</span> · <span style={{ color: x.aberto > 0 ? "#b91c1c" : "#059669", fontWeight: 700 }}>aberto {BRL(x.aberto)}</span>
                            {v.status === "vendido" && x.venda && x.vencimento > x.venda && <span style={{ color: "#0f766e", fontWeight: 700 }}> · abatido na venda</span>}
                            {v.status === "vendido" && x.venda && x.vencimento <= x.venda && <span style={{ color: "#64748b" }}> · vencido antes da venda</span>}
                          </div>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>{filtrados.length} veículo(s) · mostrando {porVeiculo.length} nesta página (máximo {POR_PAGINA})</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button type="button" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} style={{ height: 34, padding: "0 14px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#fff", fontWeight: 700, cursor: paginaAtual <= 1 ? "not-allowed" : "pointer", opacity: paginaAtual <= 1 ? 0.5 : 1 }}>Anterior</button>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#334155" }}>Página {paginaAtual} de {totalPaginas}</span>
              <button type="button" disabled={paginaAtual >= totalPaginas} onClick={() => setPagina(paginaAtual + 1)} style={{ height: 34, padding: "0 14px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#fff", fontWeight: 700, cursor: paginaAtual >= totalPaginas ? "not-allowed" : "pointer", opacity: paginaAtual >= totalPaginas ? 0.5 : 1 }}>Próxima</button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

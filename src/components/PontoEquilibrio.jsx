import { useState } from "react";
import { Scale, ChevronDown, ChevronUp } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { usePermissaoPropria } from "../lib/permissoes";
import { pontoEquilibrio } from "../lib/equilibrio";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Preço mínimo para não ter prejuízo, por prazo. Visível pela permissão "ponto de equilíbrio" e pelos valores financeiros. */
export default function PontoEquilibrio({ veiculo, financiamento, custos, financeiro }) {
  const perm = usePermissaoPropria();
  const [aberto, setAberto] = useState(false);
  if (!financeiro || !perm.podeVer("ver_ponto_equilibrio") || !veiculo) return null;
  const totalCustos = (custos || []).reduce((s, c) => s + Number(c.valor || 0), 0);
  const rows = pontoEquilibrio({
    compra: veiculo.preco_compra,
    custos: totalCustos,
    jm: financiamento?.total_juros,
    parcelas: financiamento ? Number(financiamento.quantidade_parcelas) : null,
    fipe: veiculo.valor_fipe,
    pretendido: veiculo.preco_venda_pretendido,
  });
  return (
    <section className="db-card" style={{ margin: "0 16px 12px", padding: "12px 16px" }}>
      <button type="button" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}
        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "none", border: 0, padding: 0, cursor: "pointer", color: "var(--text)" }}>
        <DbCabeca Icone={Scale} titulo="Ponto de equilíbrio" sub="Preço mínimo para não ter prejuízo, por prazo" />
        {aberto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {aberto && (
        <div className="db-tbl-wrap" style={{ marginTop: 10 }}>
          <table className="db-tbl">
            <thead><tr><th>Prazo</th><th className="db-r">Juros no prazo</th><th className="db-r">Preço mínimo</th><th className="db-r">Folga sobre o pretendido</th><th className="db-r">Diferença para a FIPE</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.prazo}>
                  <td>{r.prazo === 360 ? "360 dias (1 ano)" : `${r.prazo} dias`}</td>
                  <td className="db-r">{BRL(r.juros)}</td>
                  <td className="db-r" style={{ fontWeight: 800 }}>{BRL(r.minimo)}</td>
                  <td className="db-r" style={{ color: r.folgaPretendido == null ? "var(--text-mute)" : r.folgaPretendido < 0 ? "#b91c1c" : "#059669", fontWeight: 700 }}>
                    {r.folgaPretendido == null ? "—" : BRL(r.folgaPretendido)}
                  </td>
                  <td className="db-r">{r.vsFipe == null ? "—" : BRL(r.vsFipe)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

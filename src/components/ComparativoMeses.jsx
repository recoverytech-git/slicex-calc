import { useEffect, useState } from "react";
import { ArrowLeftRight, TrendingUp, TrendingDown, Minus } from "lucide-react";
import DbCabeca from "./DbCabeca";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { usePermissaoPropria } from "../lib/permissoes";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const NUM = (n) => Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 });

/** Variação percentual; quando o anterior é zero, não há base de comparação. */
function variacao(atual, anterior) {
  if (!anterior) return null;
  return ((atual - anterior) / Math.abs(anterior)) * 100;
}

function Tendencia({ valor, bomQuandoSobe = true }) {
  if (valor == null) return <span style={{ color: "var(--text-mute)" }}>sem base</span>;
  const sobe = valor > 0.01, cai = valor < -0.01;
  const bom = bomQuandoSobe ? sobe : cai;
  const ruim = bomQuandoSobe ? cai : sobe;
  const cor = bom ? "#059669" : ruim ? "#b91c1c" : "var(--text-dim)";
  const Icone = sobe ? TrendingUp : cai ? TrendingDown : Minus;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, color: cor }}>
      <Icone size={14} /> {valor >= 0 ? "+" : ""}{valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
    </span>
  );
}

/** Mês atual lado a lado com o mês anterior. Visível pela permissão "comparativo entre meses". */
export default function ComparativoMeses() {
  const perm = usePermissaoPropria();
  const pode = perm.podeVer("ver_comparativo_meses");
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);

  useEffect(() => {
    if (!pode || !supabaseConfigurado) return;
    supabase.rpc("comparativo_mensal").then(({ data, error }) => {
      if (error) setErro(error.message);
      else setDados(data || {});
    });
  }, [pode]);

  if (!pode) return null;

  const at = dados?.atual || { vendas: 0, receita: 0, investimento: 0, juros: 0, resultado: 0 };
  const an = dados?.anterior || { vendas: 0, receita: 0, investimento: 0, juros: 0, resultado: 0 };
  const margem = (x) => (x.receita ? (x.resultado / x.receita) * 100 : 0);

  const linhas = [
    { rotulo: "Veículos vendidos", a: at.vendas, b: an.vendas, fmt: NUM, bomQuandoSobe: true },
    { rotulo: "Receita", a: at.receita, b: an.receita, fmt: BRL, bomQuandoSobe: true },
    { rotulo: "Investimento", a: at.investimento, b: an.investimento, fmt: BRL, bomQuandoSobe: false },
    { rotulo: "Juros", a: at.juros, b: an.juros, fmt: BRL, bomQuandoSobe: false },
    { rotulo: "Resultado líquido", a: at.resultado, b: an.resultado, fmt: BRL, bomQuandoSobe: true },
  ];

  return (
    <section className="db-card">
      <DbCabeca Icone={ArrowLeftRight} titulo="Comparativo entre meses" sub="Mês atual lado a lado com o mês anterior, pelas vendas realizadas" />
      {erro && <p className="db-note" style={{ color: "#b91c1c" }}>{erro}</p>}
      {!erro && dados && (
        <div className="db-tbl-wrap">
          <table className="db-tbl">
            <thead><tr><th>Indicador</th><th className="db-r">Mês atual</th><th className="db-r">Mês anterior</th><th className="db-r">Variação</th></tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.rotulo}>
                  <td>{l.rotulo}</td>
                  <td className="db-r">{l.fmt(l.a)}</td>
                  <td className="db-r">{l.fmt(l.b)}</td>
                  <td className="db-r"><Tendencia valor={variacao(l.a, l.b)} bomQuandoSobe={l.bomQuandoSobe} /></td>
                </tr>
              ))}
              <tr>
                <td>Margem líquida</td>
                <td className="db-r">{margem(at).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
                <td className="db-r">{margem(an).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
                <td className="db-r"><Tendencia valor={margem(at) - margem(an)} bomQuandoSobe /></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="db-note" style={{ marginTop: 10 }}>A variação da margem é em pontos percentuais.</p>
    </section>
  );
}

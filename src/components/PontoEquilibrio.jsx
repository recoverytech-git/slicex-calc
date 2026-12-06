import { Scale } from "lucide-react";
import CartaoCalc from "./CartaoCalc";
import { usePermissaoPropria } from "../lib/permissoes";
import { pontoEquilibrio } from "../lib/equilibrio";

const BRL = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Preço mínimo para não ter prejuízo, por prazo. Visível pela permissão "ponto de equilíbrio" e pelos valores financeiros. */
export default function PontoEquilibrio({ veiculo, financiamento, custos, financeiro }) {
  const perm = usePermissaoPropria();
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
    <CartaoCalc icone={Scale} titulo="Ponto de equilíbrio" colapsavel>
      <p className="mb-3 text-xs text-slate-500">Preço mínimo para não ter prejuízo, por prazo.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="py-2 font-bold">Prazo</th>
              <th className="py-2 text-right font-bold">Juros no prazo</th>
              <th className="py-2 text-right font-bold">Preço mínimo</th>
              <th className="py-2 text-right font-bold">Folga sobre o pretendido</th>
              <th className="py-2 text-right font-bold">Diferença para a FIPE</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.prazo} className="border-t border-slate-100">
                <td className="py-2.5 font-semibold text-slate-800">{r.prazo === 360 ? "360 dias (1 ano)" : `${r.prazo} dias`}</td>
                <td className="py-2.5 text-right tabular-nums text-slate-600">{BRL(r.juros)}</td>
                <td className="py-2.5 text-right font-bold tabular-nums text-slate-900">{BRL(r.minimo)}</td>
                <td className={`py-2.5 text-right font-bold tabular-nums ${r.folgaPretendido == null ? "text-slate-400" : r.folgaPretendido < 0 ? "text-red-600" : "text-emerald-700"}`}>
                  {r.folgaPretendido == null ? "—" : BRL(r.folgaPretendido)}
                </td>
                <td className="py-2.5 text-right tabular-nums text-slate-600">{r.vsFipe == null ? "—" : BRL(r.vsFipe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CartaoCalc>
  );
}

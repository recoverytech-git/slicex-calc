import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

/**
 * Cartão no padrão visual da Calcula-Car: moldura, cabeçalho com ícone e título em caixa alta.
 * colapsavel: o cabeçalho vira botão que mostra/esconde o conteúdo.
 */
export default function CartaoCalc({ icone: Icone, titulo, children, colapsavel = false, aberto = false, style }) {
  const [abertoEstado, setAbertoEstado] = useState(aberto);
  const mostra = !colapsavel || abertoEstado;
  const cabecalho = (
    <>
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-brand-600/10 shadow-sm">
        {Icone && <Icone size={16} />}
      </span>
      <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">{titulo}</h2>
    </>
  );
  return (
    <div className="cc-novo">
      <section className="depth-card rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-sm" style={style}>
        {colapsavel ? (
          <button type="button" onClick={() => setAbertoEstado((v) => !v)} aria-expanded={abertoEstado}
            className="flex w-full items-center justify-between gap-2.5 text-left">
            <span className="flex items-center gap-2.5">{cabecalho}</span>
            {abertoEstado ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
          </button>
        ) : (
          <div className="flex items-center gap-2.5">{cabecalho}</div>
        )}
        {mostra && <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>}
      </section>
    </div>
  );
}

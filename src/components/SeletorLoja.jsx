import { useEffect, useState } from "react";
import { Store } from "lucide-react";
import { useAuth } from "../lib/auth";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { getLojaAtiva, setLojaAtiva, LOJA_TODAS } from "../lib/loja";

/** Seletor de loja do administrador master: "Minha loja", "Todas as lojas" e cada loja cadastrada. */
export default function SeletorLoja() {
  const { perfil } = useAuth();
  const admin = perfil?.papel === "admin_master";
  const [lojas, setLojas] = useState([]);
  const [banco, setBanco] = useState(null);

  useEffect(() => {
    if (!admin || !supabaseConfigurado) return;
    supabase.rpc("listar_lojas").then(({ data, error }) => {
      if (!error) setLojas(data || []);
    });
    supabase.rpc("diagnostico_loja").then(({ data, error }) => {
      if (!error) setBanco(data || null);
    });
  }, [admin]);

  if (!admin) return null;
  const pequena = typeof window !== "undefined" && window.innerWidth < 720;

  const propria = perfil?.organizacao_id;
  const outras = lojas.filter((l) => l.id !== propria);
  const valorAtual = getLojaAtiva() || "";

  const aoMudar = (e) => {
    setLojaAtiva(e.target.value || null);
    window.location.reload();
  };

  return (
    <>
    <label className="sel-loja" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 12px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--bg-card)", color: "var(--text)", fontSize: 13, fontWeight: 700 }}>
      <Store size={15} aria-hidden="true" />
      <select aria-label="Selecionar loja" value={valorAtual} onChange={aoMudar} style={{ background: "transparent", border: "none", color: "inherit", fontSize: 13, fontWeight: 700, outline: "none", cursor: "pointer", maxWidth: "min(200px, 34vw)", minWidth: 0 }}>
        <option value="">Minha loja</option>
        <option value={LOJA_TODAS}>Todas as lojas</option>
        {outras.map((l) => <option key={l.id} value={l.id}>{l.nome}{l.ativa ? "" : " (inativa)"}</option>)}
      </select>
    </label>
      {banco && !pequena && (
        <span title="Loja que o banco de dados está usando nas consultas" style={{ fontSize: 11, fontWeight: 700, color: "var(--text-mute)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "min(160px, 26vw)" }}>
          Banco usando: {banco.loja_usada_pelo_banco === propria ? "Minha loja" : (lojas.find((l) => l.id === banco.loja_usada_pelo_banco)?.nome || banco.loja_usada_pelo_banco || "—")}
        </span>
      )}
    </>
  );
}

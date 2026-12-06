import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ShieldCheck, Save, Loader2, ShieldAlert } from "lucide-react";
import Header from "../components/Header";
import BackLink from "../components/BackLink";
import PageTransition from "../components/PageTransition";
import DbCabeca from "../components/DbCabeca";
import { DB_CSS } from "../components/dbEstilos";
import { supabase, supabaseConfigurado } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { PERMISSOES, lerPermissoes, gravarPermissoes } from "../lib/permissoes";
import { useRascunho } from "../lib/rascunho";

const PAPEL = { admin_master: "Administrador", proprietario: "Lojista", gerente: "Gerente", vendedor: "Vendedor" };

export default function UsuarioPermissoes() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { perfil } = useAuth();
  const gestor = ["admin_master", "proprietario"].includes(perfil?.papel);
  const [alvo, setAlvo] = useState(null);
  const [mapa, setMapa] = useRascunho(`usr.perm.${id}`, {});
  const [msg, setMsg] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!gestor || !supabaseConfigurado) return;
    supabase.from("perfis").select("id, nome, papel").eq("id", id).maybeSingle().then(({ data }) => setAlvo(data));
    lerPermissoes(id).then((m) => setMapa((atual) => (Object.keys(atual).length ? atual : m)));
  }, [id, gestor]);

  if (!gestor) {
    return (
      <PageTransition>
        <div className="page-bg"><Header subtitle="Permissões" /><main className="db-wrap"><BackLink />
          <section className="db-card" style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <ShieldAlert size={22} color="#b45309" /><span className="db-note">Esta área é restrita ao administrador e ao lojista.</span>
          </section>
        </main></div>
      </PageTransition>
    );
  }

  const automatico = alvo && ["admin_master", "proprietario"].includes(alvo.papel);
  const alternar = (chave) => setMapa((m) => ({ ...m, [chave]: !m[chave] }));

  const salvar = async () => {
    setSalvando(true);
    setMsg(null);
    const { error } = await gravarPermissoes(id, mapa);
    setSalvando(false);
    setMsg(error ? { tipo: "erro", texto: error.message } : { tipo: "ok", texto: "Permissões salvas. Valem a partir do próximo acesso do usuário." });
  };

  const grupos = [...new Set(PERMISSOES.map((p) => p.grupo))];

  return (
    <PageTransition>
      <div className="page-bg">
        <style>{DB_CSS}</style>
        <Header subtitle="Permissões do usuário" />
        <main className="db-wrap">
          <BackLink />
          <header className="db-head">
            <div>
              <div className="db-eyebrow">Usuários</div>
              <h1 className="db-title"><ShieldCheck size={24} /> {alvo?.nome || "Usuário"}</h1>
              <p className="db-sub">{alvo ? PAPEL[alvo.papel] || alvo.papel : "Carregando…"}</p>
            </div>
          </header>

          {automatico && (
            <section className="db-card" style={{ marginBottom: 16 }}>
              <span className="db-note">Administrador e lojista sempre veem todas as informações. As permissões abaixo não se aplicam a este perfil.</span>
            </section>
          )}

          {grupos.map((g) => (
            <section key={g} className="db-card" style={{ marginBottom: 16 }}>
              <DbCabeca Icone={ShieldCheck} titulo={g} sub={g === "Financeiro" ? "Valores de gestão (somente quando liberados)" : "Informações operacionais"} />
              <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
                {PERMISSOES.filter((p) => p.grupo === g).map((p) => {
                  const marcado = automatico ? true : !!mapa[p.chave];
                  return (
                    <label key={p.chave} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: 14, borderRadius: 14, border: "1px solid var(--border)", background: marcado ? "rgba(68,147,248,0.08)" : "var(--surface)", cursor: automatico ? "default" : "pointer", opacity: automatico ? 0.7 : 1 }}>
                      <input type="checkbox" checked={marcado} disabled={automatico || !gestor} onChange={() => alternar(p.chave)} style={{ marginTop: 3, width: 16, height: 16, accentColor: "#2563eb" }} />
                      <span>
                        <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{p.titulo}</span>
                        <span style={{ display: "block", fontSize: 12, color: "var(--text-dim)", marginTop: 3 }}>{p.dica}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          ))}

          {!automatico && (
            <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              {msg && <span role="status" style={{ fontSize: 13, fontWeight: 700, color: msg.tipo === "ok" ? "#059669" : "#b91c1c" }}>{msg.texto}</span>}
              <button type="button" className="db-btn-prim" onClick={salvar} disabled={salvando}>
                {salvando ? <Loader2 size={15} className="spin" /> : <Save size={15} />} Salvar permissões
              </button>
            </div>
          )}
        </main>
      </div>
    </PageTransition>
  );
}

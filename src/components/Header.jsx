import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import logo from "../assets/logo.png";
import { useMarca } from "../lib/marca";
import Sino from "./Sino";
import SeletorLoja from "./SeletorLoja";

const CSS_HEADER = `@media (max-width:640px){.hdr-titulo{display:none!important}.hdr-logo{height:30px!important}.sel-loja{padding:5px 8px!important;gap:4px!important}.sel-loja select{max-width:118px!important;font-size:12px!important}}`;

export default function Header({ subtitle }) {
  const marca = useMarca();
  const claro = true;
  const logoSrc = claro ? (marca.logo_claro || logo) : (marca.logo_header || logo);
  const logoPadrao = logoSrc === logo;
  return (
    <>
    <div
      style={{
        background: "var(--bg-header)",
        padding: "18px 24px",
        borderBottom: "1px solid var(--border)",
        display: "flex",
        alignItems: "center",
        gap: 16,
      }}
    >
      <style>{CSS_HEADER}</style>
      <Link to="/dashboard" style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <motion.img
          src={logoSrc}
          data-logo
          className="hdr-logo"
          alt="Calcula.car"
          style={{ height: 38, width: "auto", display: "block", filter: claro && logoPadrao ? "invert(1)" : "none" }}
          whileHover={{ scale: 1.04 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        />
        <div className="hdr-titulo" style={{ borderLeft: "1px solid var(--border-strong)", paddingLeft: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text)" }}>
            Calculadoras Financeiras
          </div>
          <div style={{ fontSize: 10, color: "var(--text-mute)", marginTop: 2 }}>
            {subtitle || "Ferramentas para decisões mais inteligentes"}
          </div>
        </div>
      </Link>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12, minWidth: 0, flexShrink: 1 }}>
        <SeletorLoja />
        <Sino />
      </div>
    </div>
    </>
  );
}

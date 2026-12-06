/**
 * Converte valores digitados em número.
 * Aceita "R$ 1.234,56" (BR), "46.000" (milhar sem decimais), "1234.56" (decimal com ponto), "1234" e números.
 * Vazio vira null.
 */
export function numeroBR(v) {
  if (v == null) return null;
  if (typeof v === "number") return isNaN(v) ? null : v;
  let s = String(v).replace(/R\$/g, "").replace(/\s/g, "").trim();
  if (s === "") return null;
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

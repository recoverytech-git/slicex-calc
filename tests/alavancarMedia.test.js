import { describe, it, expect } from "vitest";
import { fipeMedia } from "../src/lib/alavancar";

describe("preço médio da faixa de FIPE", () => {
  it("média entre mínimo e máximo", () => { expect(fipeMedia(30000, 60000)).toBe(45000); });
  it("mínimo igual ao máximo devolve o próprio valor", () => { expect(fipeMedia(50000, 50000)).toBe(50000); });
  it("máximo menor que o mínimo usa o valor informado", () => { expect(fipeMedia(60000, 30000)).toBe(60000); });
  it("sem valores devolve zero", () => { expect(fipeMedia(0, 0)).toBe(0); });
});

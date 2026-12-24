import { afterEach, expect, it, vi } from "vitest";
import { podeRecarregar, RecuperarPagina } from "./RecuperarPagina";

it.each([
  "Unable to preload CSS for /assets/Filtros-antigo.css",
  "Failed to fetch dynamically imported module: /assets/Treinar.js",
  "error loading dynamically imported module: /assets/Treinar.js",
  "Importing a module script failed.",
])("oferece recuperação para %s", mensagem => {
  expect(RecuperarPagina.getDerivedStateFromError(new Error(mensagem))).toEqual({ falhou: true });
});

it("propaga falhas de API e de renderização sem sugerir atualização", () => {
  for (const erro of [new TypeError("Failed to fetch"), new Error("Acervo incompleto"), new Error("render")]) {
    expect(() => RecuperarPagina.getDerivedStateFromError(erro)).toThrow(erro);
  }
});

afterEach(() => { vi.unstubAllGlobals(); });
it("atualiza sozinha uma vez, sem laço e sem internet não tenta", () => {
  const guardado = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => { guardado.set(k, v); } });
  expect(podeRecarregar(1e12, false, "#/temas")).toBe(false);
  expect(podeRecarregar(1e12, true, "#/temas")).toBe(true);
  expect(podeRecarregar(1e12 + 5_000, true, "#/temas")).toBe(false);
  expect(podeRecarregar(1e12 + 61_000, true, "#/temas")).toBe(true);
  for (const rota of ["#/sessao/x", "#/questao/tep-2023:1", "#/planos", "#/conta?modo=criar"]) expect(podeRecarregar(3e12, true, rota)).toBe(false);
  vi.stubGlobal("sessionStorage", { getItem() { throw Error(); } });
  expect(podeRecarregar(2e12, true, "#/temas")).toBe(false);
});
it("preserva o conteúdo fora do menu e mostra a alternativa local quando o módulo falha",()=>{
  const limite=new RecuperarPagina({children:"menu",alternativa:"continuar aqui"});
  expect(limite.render()).toBe("menu");
  limite.state=RecuperarPagina.getDerivedStateFromError(new TypeError("Failed to fetch dynamically imported module: /assets/Portal.js"));
  expect(limite.render()).toBe("continuar aqui");
});

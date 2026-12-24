import { describe, expect, it } from "vitest";
import { secoes } from "../../secoes";
import { GRUPOS, LINKS, LINKS_CELULAR, PRINCIPAIS, RODAPE, ROTAS_DO_SITE, SO_NA_BUSCA, atualNoMenu, estaEm } from "./rotas";

const menu = [...PRINCIPAIS, ...GRUPOS.flatMap((g) => g.itens)];
const destinos = [
  ...menu.map((p) => p.destino), ...SO_NA_BUSCA.map((p) => p.destino),
  ...LINKS.map((l) => l.destino), ...LINKS_CELULAR.map((l) => l.destino), ...RODAPE.flatMap((c) => c.links.map(([d]) => d)),
];
const primeiro = (destino: string) => destino.split("/")[1] ?? "";

describe("catálogo do menu", () => {
  it("abre a caderneta e o cadastro em Minha página", () => {
    expect(RODAPE.flatMap(g=>g.links)).toContainEqual(["/minha-pagina","Minha conta"]);
    expect(menu.find(p=>p.rotulo==="Meus dados")?.destino).toBe("/minha-pagina/perfil");
    expect(destinos).not.toContain("/minha-conta");
  });

  it("oferece o Atlas nas ferramentas do menu e do rodapé", () => {
    expect(PRINCIPAIS.some(p => p.destino === "/atlas")).toBe(true);
    expect(RODAPE.find(g => g.titulo === "Ferramentas")?.links).toContainEqual(["/atlas", "Atlas 3D"]);
  });

  it("todo destino abre uma página que o site conhece", () => {
    for (const d of destinos) {
      expect(d.startsWith("/"), d).toBe(true);
      expect(ROTAS_DO_SITE, d).toContain(primeiro(d));
    }
    // Abaixo de Treinar só existem estas duas páginas fixas (o resto é caderno de prova).
    for (const d of destinos.filter((x) => x.startsWith("/treinar/"))) expect(["/treinar/provas", "/treinar/historico"]).toContain(d);
  });

  it("nenhuma página do site fica fora do menu", () => {
    const noMenu = new Set(menu.map((p) => primeiro(p.destino)));
    for (const rota of ROTAS_DO_SITE.filter((r) => !["sessao", "questao", "menu"].includes(r))) expect(noMenu, rota).toContain(rota);
    for (const s of secoes) expect(noMenu, s.id).toContain(s.id);
    expect(SO_NA_BUSCA.map((p) => p.destino)).toContain("/menu");
  });

  it("não repete nome e só os trechos repetem endereço", () => {
    const nomes = menu.map((p) => p.rotulo);
    expect(new Set(nomes).size).toBe(nomes.length);
    const paginas = menu.filter((p) => !p.trecho).map((p) => p.destino);
    expect(new Set(paginas).size).toBe(paginas.length);
  });

  it("páginas ainda fechadas levam o selo Em preparo", () => {
    for (const s of secoes.filter((x) => !x.pronto)) expect(menu.find((p) => p.destino === "/" + s.id)?.selo, s.id).toBe("Em preparo");
  });

  it("acende um item só, o mais específico", () => {
    expect(atualNoMenu("/treinar", menu)).toBe("/treinar");
    expect(atualNoMenu("/treinar/provas", menu)).toBe("/treinar/provas");
    expect(atualNoMenu("/treinar/tep-2010", menu)).toBe("/treinar");
    expect(atualNoMenu("/resumos/algum-resumo", menu)).toBe("/resumos");
    expect(atualNoMenu("/", menu)).toBe("/");
    expect(atualNoMenu("/menu", menu)).toBeUndefined();
  });

  it("Temas que mais caem está no topo, no celular e no alto do menu; a Revisão segue no menu", () => {
    const barra = LINKS.find((l) => l.destino === "/temas");
    expect(barra?.rotulo).toBe("Temas que mais caem");
    expect(barra?.secundario).toBeUndefined();
    expect(LINKS_CELULAR.map((l) => l.destino)).toContain("/temas");
    expect(LINKS_CELULAR).toHaveLength(6);
    for (const lista of [LINKS, LINKS_CELULAR, PRINCIPAIS]) expect(lista.map((l) => l.destino)).toContain("/ranking");
    expect(LINKS.find((l) => l.destino === "/ranking")?.secundario).toBeUndefined();
    expect(PRINCIPAIS[1].destino).toBe("/temas");
    expect(LINKS.some((l) => l.destino === "/revisao")).toBe(false);
    expect(PRINCIPAIS.map((p) => p.destino)).toContain("/revisao");
  });

  it("a barra acende Treinar na sessão e Desempenho nas conquistas", () => {
    expect(estaEm("/sessao/abc", "/treinar")).toBe(true);
    expect(estaEm("/questao/tep-2010:3", "/treinar")).toBe(true);
    expect(estaEm("/conquistas", "/desempenho")).toBe(true);
    expect(estaEm("/ranking", "/ranking")).toBe(true);
    expect(estaEm("/ranking", "/desempenho")).toBe(false);
    expect(estaEm("/treinar", "/")).toBe(false);
    expect(estaEm("/revisao", "/resumos")).toBe(false);
  });
});

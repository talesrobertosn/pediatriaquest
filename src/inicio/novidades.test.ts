import { expect, it } from "vitest";
import { ROTAS_DO_SITE } from "../componentes/portal/rotas";
import { daConsulta } from "../treino/filtros/consulta";
import { novidades, novo } from "./novidades";

it("abre destinos cadastrados e o filtro das difíceis", () => {
  for (const n of novidades) {
    const url = new URL(n.destino, "https://pedquestoes.com.br");
    expect(ROTAS_DO_SITE.map(r => "/" + r)).toContain(url.pathname);
    if (n.titulo === "Prova real")
      expect(daConsulta(url.searchParams)).toMatchObject({provas:["tep-2019"], estado:"todas"});
    if (n.titulo === "As que mais derrubaram")
      expect(daConsulta(url.searchParams)).toMatchObject({real:"dificil", estado:"todas"});
  }
});

it("exibe o selo durante 21 dias, incluindo a estreia", () => {
  expect(["2026-12-21","2026-12-22","2027-01-11","2027-01-12"].map(d => novo("2026-12-22", d)))
    .toEqual([false,true,true,false]);
});

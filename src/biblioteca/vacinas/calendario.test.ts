import { expect, it } from "vitest";
import { validar } from "../../../scripts/vacinas/formato.mjs";
import exemplo from "../../../scripts/vacinas/exemplo.json";
import { inicioEmMeses } from "./idade";

it("aceita fontes livres, campos extras e uma fonte sem informação", () => {
  expect(validar({...exemplo, extra: 1}).vacinas).toHaveLength(3);
});
it("rejeita referências quebradas, ids repetidos e campos inválidos", () => {
  const v = exemplo.vacinas[0];
  for (const alteracao of [
    {idades:["Outra"]}, {fontes:[exemplo.fontes[0]]}, {vacinas:[v,v]},
    {vacinas:[{...v, doses:[{...v.doses[0], diverge:1}]}]},
    {vacinas:[{...v, naProva:["x"]}]}, {atualizadoEm:"2026-02-30"}
  ]) expect(() => validar({...exemplo,...alteracao})).toThrow();
});
it("conta desde o nascimento e o início das faixas, sem inferir idades", () => {
  expect(["Ao nascer","7 meses","1 ano","5 anos","9 a 14 anos","Gestante","Adolescente"]
    .map(inicioEmMeses)).toEqual([0,7,12,60,108,undefined,undefined]);
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Painel } from "./Pagina";
import real from "../../../public/vacinas/calendario.json";

it.each([real, exemplo])("renderiza cada dose na grade e na lista por idade", dados => {
  const c = validar(dados);
  const html = renderToStaticMarkup(createElement(Painel, {c}));
  expect(html.slice(html.indexOf('class="vac-so-imprimir"')).match(/aria-haspopup="dialog"/g)).toHaveLength(2 * c.vacinas.flatMap(v => v.doses).length);
  expect(html.match(/não é prescrição/gi)).toHaveLength(1);
});

import { caderneta, fontes, idadesDeEstudo, registros, rodada } from "./estudo";

const calendario = validar(real);
it("limita a caderneta por idade, fonte e marcações, sem extrapolar para gestação", () => {
  const primeira = registros(calendario,"Ao nascer","pni");
  const feitas = new Set([primeira[0].chave]);
  expect(caderneta(calendario,"Ao nascer","pni",feitas)).toEqual({linhas:primeira,faltam:primeira.slice(1)});
  expect(caderneta(calendario,"Gestante","pni",feitas).linhas).toEqual([]);
  const {linhas} = caderneta(calendario,"Adolescente","sbp",feitas);
  expect(linhas.every(r => r.d.porFonte.sbp && r.d.idade !== "Gestante")).toBe(true);
  expect(new Set(linhas.map(r => r.chave)).size).toBe(linhas.length);
});
it.each(fontes)("seleciona cinco idades distintas com fonte e página em %s", fonte => {
  for (const inicio of idadesDeEstudo(calendario)) {
    const lista = rodada(calendario,fonte,inicio);
    expect(new Set(lista.map(r => r.idade)).size).toBe(5);
    for (const r of lista) expect(r.doses.every(({d}) => d.idade === r.idade && d.porFonte[fonte] && d.paginas?.[fonte])).toBe(true);
  }
  expect(rodada({...calendario, vacinas:[]},fonte,"Ao nascer")).toEqual([]);
});

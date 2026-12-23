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

import { caderneta, fontes, idadesDeEstudo, registros, diferencas, divergem } from "./estudo";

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

import { acertou, atribuicoes, nomeDose, rodada } from "./rodada";

it.each(fontes)("gera uma única combinação válida por etapa em %s", fonte => {
  const todos = calendario.idades.flatMap(i => registros(calendario,i,fonte));
  for (const inicio of idadesDeEstudo(calendario)) {
    const lista = rodada(calendario,fonte,inicio);
    expect(lista.map(e => e.tipo)).toEqual(["doses","idade","fonte","doses","idade"]);
    for (const e of lista) {
      const opcoes = e.opcoes;
      const combinacoes = Array.from({length:2**opcoes.length},(_,n) => opcoes.filter((_,i) => n & (1<<i)));
      const validas = combinacoes.filter(m => acertou(e,m));
      expect(validas).toHaveLength(1);
      const [resposta] = validas;
      expect(resposta.length).toBeGreaterThan(0);
      expect(resposta.length).toBeLessThan(opcoes.length);
      if (e.tipo === "fonte") {
        const d = e.alvo.d;
        expect(d.diverge).toBe(true);
        expect(fontes.every(f => d.porFonte[f] && d.paginas?.[f])).toBe(true);
        expect(fontes.filter(f => d.porFonte[f] === d.porFonte[e.fonte])).toEqual(resposta);
      } else {
        for (const item of e.itens) {
          expect(todos.filter(t => nomeDose(t)===nomeDose(item))).toHaveLength(1);
          expect(item.d.paginas?.[fonte]).toBeTruthy();
        }
        if (e.tipo === "doses") {
          expect(new Set(e.itens.map(nomeDose)).size).toBe(6);
          expect(resposta).toEqual(e.itens.filter(t => t.d.idade===e.alvo.d.idade).map(t => t.chave));
        } else expect(resposta).toEqual([e.alvo.d.idade]);
      }
    }
  }
  expect(rodada({...calendario, vacinas:[]},fonte,"Ao nascer")).toEqual([]);
});

it("exclui citações duplicadas, condicionais ou sem página", () => {
  const itens = calendario.idades.flatMap(i => registros(calendario,i)).filter(r => atribuicoes(r).length);
  expect(itens.length).toBeGreaterThan(0);
  for (const r of itens) {
    const [f] = atribuicoes(r);
    const outra = fontes.find(x => x!==f)!;
    const d = r.d;
    expect(atribuicoes({...r,d:{...d,paginas:{}}})).toEqual([]);
    for (const valor of [d.porFonte[outra],null,"Se A"]) {
      expect(atribuicoes({...r,d:{...d,porFonte:{...d.porFonte,[f]:valor}}})).toEqual([]);
    }
  }
});

it("preserva o texto original, marcando só as palavras diferentes", () => {
  const d = {...calendario.vacinas[0].doses[0], diverge:true, porFonte:{pni:"A B C D",sbp:"A C D",sbim:"A E C D"}};
  const trechos = diferencas(d,"pni");
  expect(trechos.map(t => t.valor).join("")).toBe(d.porFonte.pni);
  expect(trechos.filter(t => t.destaque).map(t => t.valor)).toEqual(["B"]);
  expect(divergem({...d,porFonte:{pni:"A",sbp:null,sbim:"A"}})).toBe(false);
});

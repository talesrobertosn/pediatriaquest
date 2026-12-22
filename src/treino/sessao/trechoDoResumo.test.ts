import {test,expect} from "vitest";
import {readFileSync} from "node:fs";
import {separar} from "../../biblioteca/leitor/texto";
import {indiceDeResumos} from "../temas/areas";
import {partesDoResumo,semMarcas,trechoMaisRelevante} from "./trechoDoResumo";

const texto=`# Diarreia

Texto de apresentação.

## Definição

Fezes amolecidas e **frequentes** por menos de 14 dias.

## Plano C

A desidratação grave pede hidratação venosa com soro fisiológico.

| Idade | Volume |
|---|---|
| Menor de 1 ano | 30 mL/kg |

## Alta

Orientar sinais de alerta.`;

test("O resumo é dividido pelos títulos e a apresentação fica à parte",()=>{
  const partes=partesDoResumo(separar(texto));
  expect(partes.map(p=>p.titulo)).toEqual(["","Definição","Plano C","Alta"]);
  expect(partes[2].blocos).toHaveLength(2);
});

test("A parte escolhida é a que tem as palavras da questão, e a amostra não é tabela nem leva marcação",()=>{
  const partes=partesDoResumo(separar(texto));
  const t=trechoMaisRelevante(partes,"Lactente com desidratação grave. Infundir soro fisiológico por via venosa.")!;
  expect(t.parte.titulo).toBe("Plano C");
  expect(t.texto).toBe("A desidratação grave pede hidratação venosa com soro fisiológico.");
  expect(t.pontos).toBeGreaterThan(0);
  expect(trechoMaisRelevante(partes,"frequentes")!.texto).not.toContain("*");
});

test("Sem palavra em comum fica a primeira parte com título; resumo sem títulos também funciona",()=>{
  const partes=partesDoResumo(separar(texto));
  expect(trechoMaisRelevante(partes,"xilofone")).toMatchObject({pontos:0,parte:{titulo:"Definição"}});
  const solto=partesDoResumo(separar("Um parágrafo só, sem títulos."));
  expect(trechoMaisRelevante(solto,"parágrafo")!.texto).toBe("Um parágrafo só, sem títulos.");
  expect(trechoMaisRelevante([],"qualquer")).toBeNull();
  expect(semMarcas("## **Título** ==forte==")).toBe("Título forte");
});

test("Todo resumo publicado tem trecho para mostrar, e as 20 primeiras do TEP 2019 que têm resumo o encontram",()=>{
  const resumos:{id:string;titulo:string;texto:string}[]=JSON.parse(readFileSync("public/biblioteca-tep.json","utf8"));
  for(const r of resumos) expect(trechoMaisRelevante(partesDoResumo(separar(r.texto)),r.titulo),r.id).not.toBeNull();
  const temas=JSON.parse(readFileSync("public/provas/temas.json","utf8"));
  const achar=indiceDeResumos(resumos);
  const comResumo=Array.from({length:20},(_,i)=>temas["tep-2019:"+(i+1)]?.subtema).filter(s=>s&&achar(s));
  expect(comResumo.length).toBeGreaterThanOrEqual(10);
});

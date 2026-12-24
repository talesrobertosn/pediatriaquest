import {existsSync,readFileSync} from "node:fs";
import {describe,expect,test} from "vitest";
import {despertares,dicas,duetos,falasDaHora,falasDaMeta,falasDaVolta,falasProprias,insistencia,roncos} from "./falas";
import {revisaoGigi} from "./falasGigi";

type Cartao={id:string;frente:string;verso:string;fonte:{livro:string;edicao:string;pagina:number|string};resumo?:string};
const publico=(arquivo:string)=>new URL("../../public/"+arquivo,import.meta.url);
const ler=(arquivo:string)=>JSON.parse(readFileSync(publico(arquivo),"utf8"));
const resumos=new Set((Object.values(ler("biblioteca-tep.json")) as {id:string}[]).map(r=>r.id));
const cartaoDe=(d:(typeof dicas)[number])=>existsSync(publico(`flashcards/${d.baralho}.json`))
  ?(ler(`flashcards/${d.baralho}.json`).cartoes as Cartao[]).find(c=>c.id===d.id):undefined;

const porExtenso=/\b(dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|metade|dobro|triplo|terços?|quartos?)\b/gi;
const numeros=(t:string)=>[...t.match(/\d+(?:[.,]\d+)*/g)??[],...(t.match(porExtenso)??[]).map(n=>n.toLowerCase())];

/** Os números da dica precisam estar no cartão, fora da etiqueta de fonte (página e capítulo não contam). */
export function numerosSemOrigem(texto:string,cartao:Pick<Cartao,"frente"|"verso">){
  const origem=new Set(numeros(cartao.frente+" "+cartao.verso.replace(/\[\[.*?\]\]/g,"")));
  return numeros(texto).filter(n=>!origem.has(n));
}

describe("dicas da Gigi",()=>{
  test("são muitas, curtas, sem repetição e de áreas variadas",()=>{
    expect(dicas.length).toBeGreaterThanOrEqual(80);
    expect(new Set(dicas.map(d=>d.id)).size).toBe(dicas.length);
    expect(dicas.filter(d=>d.texto.length>160).map(d=>d.id)).toEqual([]);
    expect(new Set(dicas.map(d=>d.baralho.split("/")[0])).size).toBeGreaterThanOrEqual(12);
  });
  test.each(dicas.map(d=>[d.id,d] as const))("%s: origem publicada, fonte igual e nenhum número de fora",(_,dica)=>{
    const cartao=cartaoDe(dica);
    expect(cartao,"cartão de origem").toBeDefined();
    const {livro,edicao,pagina}=cartao!.fonte;
    expect(dica.fonte).toEqual({livro,edicao,pagina});
    expect(dica.resumo).toBe(cartao!.resumo?.split("#")[0]);
    expect(resumos.has(dica.resumo),"resumo publicado").toBe(true);
    expect(numerosSemOrigem(dica.texto,cartao!)).toEqual([]);
  });
  test("a conferência de números pega o que não está na origem",()=>{
    const cartao={frente:"Até quando?",verso:"==Até 2 horas, em dois casos.== [[Tratado, cap. 6, p. 1128]]"};
    expect(numerosSemOrigem("Até 2 horas, em dois casos.",cartao)).toEqual([]);
    expect(numerosSemOrigem("Até 6 horas, em três casos.",cartao)).toEqual(["6","três"]);
  });
  test("nenhuma dica traz dose, e a revisão da pediatra segue marcada como pendente",()=>{
    expect(dicas.filter(d=>/\d\s*(mg|mL|UI|g|gotas)\b|mg\/kg|mcg\/kg|mL\/kg/i.test(d.texto)).map(d=>d.id)).toEqual([]);
    expect(revisaoGigi.conferido).toBe(false);
  });
});

test("Pepê e Tatá têm repertório de sobra, sem fala repetida nem comprida",()=>{
  for(const lista of Object.values(falasProprias)){
    expect(lista.length).toBeGreaterThanOrEqual(60);
    expect(new Set(lista).size).toBe(lista.length);
    expect(lista.filter(f=>f.length>130)).toEqual([]);
  }
});

test("nenhuma fala tem travessão, emoji, itálico ou promessa de quantidade de questões",()=>{
  const soltas=[falasDaHora,falasDaVolta,falasDaMeta,insistencia,duetos].flatMap(function textos(v:unknown):string[]{
    return typeof v==="string"?[v]:v&&typeof v==="object"?Object.values(v).flatMap(textos):[];
  });
  const todas=[...dicas.map(d=>d.texto),...falasProprias.pepe,...falasProprias.tata,...roncos,...despertares,...soltas];
  expect(todas.filter(f=>/[—–*_]|\p{Extended_Pictographic}/u.test(f)||/\d{3,} questões/.test(f)||f!==f.trim()||!f)).toEqual([]);
});

test("as aberturas da Gigi chamam a dica",()=>{
  const aberturas=[...Object.values(falasDaHora).flatMap(h=>h.gigi),...falasDaVolta.gigi,...falasDaMeta.gigi];
  expect(aberturas.filter(a=>!a.endsWith(":"))).toEqual([]);
});

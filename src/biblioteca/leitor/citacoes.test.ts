import {readFileSync} from "node:fs";
import {expect,test} from "vitest";
import {montar,type Resumo} from "../dados";
import {cortarLivro} from "../porta";
import {questoesDaSecao} from "../ligacoes";
import {citacoes,organizarSecoes} from "./citacoes";

const ler=(nome:string)=>JSON.parse(readFileSync("public/"+nome+".json","utf8"));
const resumos:Resumo[]=ler("biblioteca-tep");
const livros=montar(resumos.flatMap(r=>r.aprofundamento?[r,r.aprofundamento]:[r]));
const banco=new Set<string>();
for(const {id} of ler("provas/catalogo")){
  for(const {numero} of ler("provas/"+id))banco.add(id+":"+numero);
}
const ids=(s:string)=>citacoes(s,banco).flatMap(c=>c.ids);

test("converte as grafias da prova e dos simulados apenas quando o destino existe",()=>{
  for(const texto of ["TEP 2019, questão 12","TEP 2019-12","2019-12","2019:12","tep-2019:12",
    "2019, questão 12","questão 12 de 2019","TEP 2019 (questão 12)","2019 (12)"]){
    expect(ids(texto)).toEqual(["tep-2019:12"]);
  }
  expect(ids("questões 14 e 15 de 2017")).toEqual(["tep-2017:14","tep-2017:15"]);
  expect(ids("questões 4 de 2008 e 23 de 2011")).toEqual(["tep-2008:4","tep-2011:23"]);
  expect(ids("sim-meningites-01")).toEqual(["ped-simulado-meningites:1"]);
  expect(ids("ped-simulado-meningites:1")).toEqual(["ped-simulado-meningites:1"]);
  expect(ids("2019-2021, tep-2019:999, TEP 2019, questão 999, sim-meningites-999")).toEqual([]);
  expect(citacoes("Em 2019",banco,["tep-2019:12","tep-2019:13"])).toEqual([]);
  expect(citacoes("Em 2019",banco,["tep-2019:12"])[0].ids).toEqual(["tep-2019:12"]);
});

test("confere os códigos publicados, os links de cada seção e a prévia contra os cadernos reais",()=>{
  const formatos=new Set<string>();
  for(const livro of livros){
    const secoes=organizarSecoes(livro,banco);
    for(const bloco of livro.blocos){
      const resolver=secoes.porBloco.get(bloco.id)!;
      const links=resolver(bloco.texto);
      for(const m of links){
        const original=bloco.texto.slice(m.inicio,m.inicio+m.tamanho);
        formatos.add(original.replace(/\d+/g,"N"));
        expect(m.ids.every(id=>banco.has(id))).toBe(true);
      }
      for(const [codigo] of bloco.texto.matchAll(/\btep-\d{4}:\d+\b/g)){
        expect(links.some(m=>m.ids.includes(codigo))).toBe(banco.has(codigo));
      }
      if(bloco.nivel){
        const publicados=questoesDaSecao(livro,bloco.texto).filter(id=>banco.has(id));
        expect(secoes.inicio.get(bloco.id)).toEqual(expect.arrayContaining(publicados));
      }
    }
    const aberto=cortarLivro(livro);
    const antigos=new Set(aberto.blocos.flatMap(b=>[
      ...b.nivel?questoesDaSecao(aberto,b.texto):[],
      ...b.extra?.tipo==="questoes"?Object.values(b.extra.ids).flat():[],
      ...b.texto.match(/\btep-\d{4}:\d+\b/g)??[],
    ]));
    const previa=organizarSecoes(aberto,banco);
    for(const grupo of previa.fim.values())expect(grupo.every(id=>antigos.has(id))).toBe(true);
    expect([...organizarSecoes(livro,new Set()).fim.values()].flat()).toEqual([]);
  }
  expect([...formatos]).toEqual(expect.arrayContaining(["tep-N:N","N:N","N, questão N","TEP N, questão N",
    "questão N de N","questões N e N de N","questões N de N e N de N","TEP N (questão N)","N (N)","questão N do mesmo ano"]));
});

test.each(["infeccao-urinaria","meningites","cardiopatias-congenitas"])("%s tem convite, citação e lista sem duplicatas",id=>{
  const livro=livros.find(l=>l.id===id)!;
  const secoes=organizarSecoes(livro,banco);
  expect(livro.blocos.some(b=>secoes.porBloco.get(b.id)!(b.texto).length)).toBe(true);
  expect([...secoes.inicio.values()].flat().length).toBeGreaterThan(0);
  expect([...secoes.fim.values()]).toEqual([...secoes.inicio.values()]);
  for(const lista of secoes.indice.values())expect(new Set(lista).size).toBe(lista.length);
});

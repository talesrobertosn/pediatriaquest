import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
import {areaDoCatalogo,areasNaEstante,gruposDaEstante,nomesDaArea,idDeLeitura,leituraDe,montar,urlResumo,urlLongo,type Resumo} from "./dados";
import {pinturaDaCapa} from "./capas";

it("agrupa só equivalências explícitas e aceita os dois nomes sem fundir áreas próximas",()=>{
  const nomes=["Emergência","Emergências","Hemato-onco","Hemato-oncologia","X","XX"];
  expect(areasNaEstante(nomes.map(area=>({area})))).toEqual(["Emergências","Hemato-oncologia","X","XX"]);
  for(const area of nomes){
    expect(nomesDaArea(areaDoCatalogo(area))).toContain(area);
    expect(areaDoCatalogo(areaDoCatalogo(area))).toBe(areaDoCatalogo(area));
  }
});

it("percorre cada ID uma vez, sem recriar capas nem misturar versões e progresso",()=>{
  const fonte:Resumo[]=JSON.parse(readFileSync("public/biblioteca-tep.json","utf8"));
  const neutro=({id,area,versao}:Resumo)=>({id,area,versao,titulo:"Z",texto:"## A\n\nX"});
  const livros=montar(fonte.map(l=>({...neutro(l),aprofundamento:l.aprofundamento&&neutro(l.aprofundamento)})));
  const grupos=gruposDaEstante(livros);
  const lista=grupos.flatMap(g=>g.itens);
  expect(lista.length).toBe(fonte.length);
  expect(new Set(lista.map(l=>l.id)).size).toBe(fonte.length);
  expect(grupos.map(g=>g.nome)).toEqual(areasNaEstante(fonte));
  const chaves=new Set<string>();
  for(const {nome,itens} of grupos)for(const livro of itens){
    expect(livros.includes(livro)).toBe(true);
    expect(nomesDaArea(nome).includes(livro.area)).toBe(true);
    for(const noite of [false,true]){
      expect(pinturaDaCapa(nome,livro.id,noite)).toEqual(pinturaDaCapa(livro.area,livro.id,noite));
    }
    const versoes=livro.aprofundamento?[livro,...montar([livro.aprofundamento])]:[livro];
    for(const [i,v] of versoes.entries()){
      const chave=idDeLeitura(v);
      expect(chaves.has(chave)).toBe(false);
      chaves.add(chave);
      const leitura={bloco:"b1",fracao:0,em:1,progresso:10+i};
      expect(leituraDe(v,{[chave]:leitura},[])).toBe(leitura);
      expect((i?urlLongo:urlResumo)(v.id,"b1")).toBe("#/resumos/"+encodeURIComponent(livro.id)+(i?"?aprofundar=1&":"?")+"bloco=b1");
    }
  }
  expect(chaves.size).toBe(fonte.length+fonte.filter(l=>l.aprofundamento).length);
});

import {readFileSync} from "node:fs";
import {expect,test} from "vitest";
import {ehDeDoenca,resumoDaQuestao,resumosDaQuestao} from "./resumoDaQuestao";

const livro=(id:string,titulo:string,subtemas:string[]|undefined,explica:string[]=[],questoes=explica)=>
  ({id,titulo,subtemas,questoes,ligacoes:explica.length?[{secao:"Parte",questoes:explica}]:[]});
const largo=livro("crupe","Crupe",["Crupe"],["tep-2001:1","tep-2001:2"]);
const doenca=livro("laringomalacia","Laringomalácia",[],["tep-2001:2","tep-2001:3"]);
const q=(id:string,subtema="Crupe")=>({id,subtema});

test("Questão só com resumo largo continua no largo; com os dois, vai ao da doença, em qualquer ordem da lista",()=>{
  for(const livros of [[largo,doenca],[doenca,largo]]){
    expect(resumosDaQuestao(livros,q("tep-2001:1"))).toEqual({principal:largo,largo:undefined});
    expect(resumosDaQuestao(livros,q("tep-2001:2"))).toEqual({principal:doenca,largo});
    // Só a doença explica: o resumo do assunto continua à mão.
    expect(resumosDaQuestao(livros,q("tep-2001:3"))).toEqual({principal:doenca,largo});
    expect(resumoDaQuestao(livros,q("tep-2001:9"))).toBe(largo);
    expect(resumoDaQuestao(livros,q("tep-2001:9","Outro"))).toBeUndefined();
  }
});

test("Resumo antigo, sem o campo de assuntos, não passa por resumo de doença",()=>{
  expect(ehDeDoenca(livro("a","A",undefined))).toBe(false);
  expect(ehDeDoenca(doenca)).toBe(true);
});

test("No acervo publicado, a regra antiga vale para toda questão sem resumo de doença",()=>{
  const ler=(p:string)=>JSON.parse(readFileSync(p,"utf8"));
  type L=ReturnType<typeof livro>;
  const livros:L[]=ler("public/biblioteca-tep.json"),temas:Record<string,{subtema:string}>=ler("public/provas/temas.json");
  const primeiro=new Map<string,L>(),daDoenca=new Map<string,L>();
  for(const l of livros)for(const id of l.ligacoes.flatMap(x=>x.questoes)){
    if(!primeiro.has(id))primeiro.set(id,l);
    if(!l.subtemas?.length&&!daDoenca.has(id))daDoenca.set(id,l);
  }
  expect(daDoenca.size).toBeGreaterThan(0);
  for(const [id,{subtema}] of Object.entries(temas)){
    const certo=daDoenca.get(id)??primeiro.get(id);
    if(certo)expect(resumoDaQuestao(livros,{id,subtema})?.id,id).toBe(certo.id);
  }
});

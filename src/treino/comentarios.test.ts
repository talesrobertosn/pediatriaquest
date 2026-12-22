import {test,expect} from "vitest";
import {existsSync,readdirSync,readFileSync} from "node:fs";
// @ts-ignore: módulo .mjs sem tipos, usado também pelo script de linha de comando
import {CAMPOS_INTERNOS,conferirPublicado,publicarProva,serializar} from "../../scripts/comentarios/publicacao.mjs";
import {comentarioDoAcervo} from "./comentarios";
import type {Questao} from "./tipos";

const ler=(caminho:string)=>JSON.parse(readFileSync(caminho,"utf8"));
const questoes=[
  {numero:1,alternativas:["a","b","c","d"],gabarito:"B"},
  {numero:2,alternativas:["a","b","c","d"],gabarito:"A"}
];
const completo={alerta:" Mudou em 2025. ",conceito:"Conceito.",correta:"**B: b.** Porque sim.",incorretas:{A:"Erra aqui.",C:"Erra ali.",D:"  "},
  referencias:[{livro:"Tratado",edicao:"6ª ed.",capitulo:"Cap. 1",pagina:401,nota:"interna"},"Livro solto",{edicao:"sem livro"}],
  geradoEm:"2026-12-21",conferido:false,pendencias:["conferir a página"],paginasLidas:["tratado6-v1 pdf 10"]};

test("A publicação troca a chave pelo número, tira os campos internos e limpa as referências",()=>{
  const {saida,erros}=publicarProva("tep-2019",{"2019-1":completo},questoes);
  expect(erros).toEqual([]);
  expect(Object.keys(saida)).toEqual(["1"]);
  expect(Object.keys(saida[1])).toEqual(["alerta","conceito","correta","incorretas","referencias","geradoEm","conferido"]);
  expect(saida[1].alerta).toBe("Mudou em 2025.");
  expect(saida[1].incorretas).toEqual({A:"Erra aqui.",C:"Erra ali."});
  expect(saida[1].referencias).toEqual([{livro:"Tratado",edicao:"6ª ed.",capitulo:"Cap. 1",pagina:"401"},"Livro solto"]);
  expect(saida[1].conferido).toBe(false);
  for(const interno of CAMPOS_INTERNOS) expect(serializar(saida)).not.toContain(interno);
  expect(conferirPublicado("tep-2019",saida,questoes)).toEqual([]);
});

test("Só vira conferido o que veio com conferido verdadeiro",()=>{
  const {saida}=publicarProva("tep-2019",{"2019-1":{...completo,conferido:true},"2019-2":{...completo,incorretas:{},conferido:"sim"}},questoes);
  expect(saida[1].conferido).toBe(true);
  expect(saida[2].conferido).toBe(false);
});

test("Comentário com problema não é publicado e os outros seguem",()=>{
  const {saida,erros}=publicarProva("tep-2019",{
    "2019-1":completo,
    "2019-2":{...completo,incorretas:{A:"A é o gabarito desta."}},
    "2019-9":completo,
    "2018-1":completo,
    "2019-3":{conceito:"",correta:""}
  },[...questoes,{numero:3,alternativas:["a","b"],gabarito:"A"}]);
  expect(Object.keys(saida)).toEqual(["1"]);
  expect(erros).toHaveLength(4);
});

test("Os comentários publicados batem com as provas e não levam campo interno",()=>{
  const pasta="public/provas/comentarios/";
  if(!existsSync(pasta)) return;
  const indice:Record<string,number>=ler(pasta+"indice.json");
  const arquivos=readdirSync(pasta).filter(n=>n!=="indice.json").map(n=>n.replace(".json","")).sort();
  expect(Object.keys(indice).sort()).toEqual(arquivos);
  for(const id of arquivos){
    const bruto=readFileSync(pasta+id+".json","utf8");
    for(const interno of CAMPOS_INTERNOS) expect(bruto).not.toContain('"'+interno+'"');
    const publicado=JSON.parse(bruto);
    expect(Object.keys(publicado)).toHaveLength(indice[id]);
    expect(conferirPublicado(id,publicado,ler("public/provas/"+id+".json"))).toEqual([]);
  }
});

test("Questão que já traz o comentário dentro de si continua aparecendo",()=>{
  const base={id:"x:1",numero:1,area:"Pediatria",tema:"T",subtema:"S",prova:{id:"x",nome:"X",ano:2020,tipo:"objetiva",total:1,corrigidas:1,fonte:""}} as Questao;
  expect(comentarioDoAcervo(base)).toBeNull();
  expect(comentarioDoAcervo({...base,comentario:"Texto antigo.",porAlternativa:{A:"Não."}})).toMatchObject({conceito:"Texto antigo.",incorretas:{A:"Não."}});
});

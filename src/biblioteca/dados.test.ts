import {beforeEach,expect,test} from "vitest";
import {estadoDe,leituraDe,lerMarcas,montar,parouEm,pctDe,slug,AREAS} from "./dados";
import {exportarCaderno,montarCaderno} from "./Caderno";

const guardado=new Map<string,string>();
beforeEach(()=>{
  guardado.clear();
  (globalThis as {localStorage?:unknown}).localStorage={
    getItem:(k:string)=>guardado.get(k)??null,setItem:(k:string,v:string)=>{guardado.set(k,v)},removeItem:(k:string)=>{guardado.delete(k)},
  };
});
const texto="# Asma\n\nAbertura do resumo.\n\n## Primeira parte\n\nUm parágrafo.\n\n### Detalhe\n\nOutro.\n\n## Segunda parte\n\nFim.";
const [livro]=montar([{id:"asma",titulo:"Asma",area:"Respiratório",texto}]);

test("monta o livro com partes, minutos, volume e cor da área, sem mexer no texto",()=>{
  expect(livro.texto).toBe(texto);
  expect(livro.secoes.map(s=>[s.id,s.titulo,s.nivel])).toEqual([["b1","Primeira parte",2],["b3","Detalhe",3],["b5","Segunda parte",2]]);
  expect(livro).toMatchObject({slug:"respiratorio",volume:1,minutos:1,cor:AREAS["Respiratório"].cor});
  expect(slug("Crescimento e nutrição")).toBe("crescimento-e-nutricao");
});
test("as 13 grandes áreas têm cor própria e tema do banco de questões",()=>{
  expect(Object.keys(AREAS)).toHaveLength(13);
  expect(new Set(Object.values(AREAS).map(a=>a.cor)).size).toBe(13);
});
test("quem já usava o site não perde a leitura: a posição e os lidos antigos viram progresso",()=>{
  expect(leituraDe(livro,{},[])).toBeUndefined();
  guardado.set("ped:leitor:v1:asma:pos",JSON.stringify("b4"));
  const antiga=leituraDe(livro,{},[]);
  expect(antiga).toMatchObject({bloco:"b4"});
  expect(estadoDe(antiga)).toBe("andamento");
  expect(pctDe(antiga)).toBeGreaterThan(0);
  expect(parouEm(livro,antiga)).toBe("Primeira parte");
  expect(estadoDe(leituraDe(livro,{},["asma"]))).toBe("concluido");
  expect(pctDe(leituraDe(livro,{},["asma"]))).toBe(100);
});
test("o progresso novo respeita a lista de lidos nos dois sentidos",()=>{
  const l={bloco:"b5",fracao:.2,progresso:60,em:10};
  expect(estadoDe(leituraDe(livro,{asma:l},[]))).toBe("andamento");
  expect(estadoDe(leituraDe(livro,{asma:l},["asma"]))).toBe("concluido");
  expect(estadoDe(leituraDe(livro,{asma:{...l,concluidoEm:5}},[]))).toBe("andamento");
});
test("grifos no formato antigo continuam válidos e entram no caderno; marcadores ficam fora",()=>{
  const ancora={capitulo:"asma",versao:1,trechos:[{bloco:"b2",inicio:0,fim:2,exato:"Um"}],prefixo:"",sufixo:""};
  guardado.set("ped:leitor:v1:asma",JSON.stringify([
    {id:"a",ancora,cor:"verde",nota:"nota antiga"},
    {id:"b",ancora,cor:"amarelo",nota:"",marcador:true},
    {id:"c",ancora,cor:"cor-desconhecida",nota:""},
  ]));
  expect(lerMarcas("asma").map(m=>m.id)).toEqual(["a","b"]);
  const itens=montarCaderno([livro],lerMarcas);
  expect(itens).toHaveLength(1);
  expect(itens[0]).toMatchObject({texto:"Um",secao:"Primeira parte"});
  const md=exportarCaderno(itens);
  expect(md).toContain("## Asma (Respiratório)");
  expect(md).toContain("> Um");
  expect(md).toContain("Nota: nota antiga");
});

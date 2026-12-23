import {lerGrupo,mediasPorArea,ordenarTemas,abaixoDaMedia,type Leitura} from "./dificuldade";
import {test,expect} from "vitest";
import {readFileSync} from "node:fs";
import {edicoesTep} from "../desempenho/frequencia";
import type {Estado} from "../desempenho/metricas";
import {marca,montarRanking,paraTreinar,prioridade,recortar} from "./ranking";
import {corDaArea,COR_DEMAIS,indiceDeResumos} from "./areas";

function item(ano:number,numero:number,tema:string,subtema:string,certa?:boolean):Estado {
  const id="tep-"+ano+":"+numero;
  const ultima=certa===undefined?undefined:{id,resposta:"A",certa,data:ano*10+numero,segundos:9,modo:"treino" as const};
  return {q:{id,numero,area:"Pediatria",tema,subtema,gabarito:"A",
    prova:{id:"tep-"+ano,ano,nome:"TEP "+ano,tipo:"objetiva",total:10,corrigidas:10,fonte:""}},
    ultima,ultimaCorrigida:ultima,devida:false,dominada:false,erros:certa===false?1:0};
}
const sem=(ano:number,numero:number)=>item(ano,numero,"Sem classificação","Sem subtema");

test("Conta só o que tem tema, diz o que ficou de fora e ordena áreas e assuntos por frequência",()=>{
  const r=montarRanking(recortar(edicoesTep([
    item(2018,1,"Respiratório","Asma"),item(2018,2,"Respiratório","Asma"),item(2018,3,"Respiratório","Pneumonia"),
    item(2019,1,"Infectologia","Tuberculose"),item(2019,2,"Respiratório","Asma"),sem(2019,3),
    sem(2021,1),sem(2021,2)
  ]),"todas"));
  expect([r.base,r.objetivas,r.semClassificacao]).toEqual([5,6,1]);
  expect(r.edicoes.map(e=>e.ano)).toEqual([2018,2019]);
  expect(r.areas.map(a=>[a.nome,a.n,a.pct])).toEqual([["Respiratório",4,80],["Infectologia",1,20]]);
  expect(r.areas[0].assuntos.map(a=>[a.nome,a.n,a.presenca,a.ultimoAno,a.lugar])).toEqual([["Asma",3,2,2019,1],["Pneumonia",1,1,2018,2]]);
  expect(r.areas[0].porEdicao).toEqual([{ano:2018,n:3,total:3,pct:100},{ano:2019,n:1,total:2,pct:50}]);
  expect(r.assuntos[0].nome).toBe("Asma");
});

test("O período usa as edições mais recentes que já têm temas",()=>{
  const eds=edicoesTep([sem(2024,1),...[2010,2011,2012,2013,2014,2015,2016].map(a=>item(a,1,"Neonatologia","Icterícia neonatal"))]);
  expect(recortar(eds,"5").map(e=>e.ano)).toEqual([2016,2015,2014,2013,2012]);
  expect(recortar(eds,"todas")).toHaveLength(7);
  expect(recortar(eds,"tep-2024")).toHaveLength(0);
  expect(recortar(eds,"tep-2011").map(e=>e.ano)).toEqual([2011]);
});

test("Prioridade em quartos dentro da área, com empate no mesmo quarto",()=>{
  const lista:Estado[]=[];
  [["A",5],["B",3],["C",3],["D",2],["E",1],["F",1],["G",1],["H",1]].forEach(([nome,n],i)=>{
    for(let k=0;k<Number(n);k++) lista.push(item(2019,i*10+k,"Cardiologia",String(nome)));
  });
  const niveis=montarRanking(edicoesTep(lista)).areas[0].assuntos.map(a=>a.nivel);
  expect(niveis).toEqual([4,4,4,3,2,2,2,2]);
});

test("Em alta e em queda só com oito edições e cinco questões do assunto",()=>{
  const anos=[2008,2009,2010,2011,2012,2013,2014,2015,2016,2017];
  const lista=anos.flatMap((a,i)=>[
    ...Array.from({length:4},(_,k)=>item(a,k,"Neurologia","Cefaleia")),
    ...(i>=5?[item(a,10,"Neurologia","Subindo")]:[]),
    ...(i<5?[item(a,11,"Neurologia","Caindo"),item(a,13,"Neurologia","Caindo")]:[]),
    ...(i===9?[item(a,12,"Neurologia","Raro")]:[])
  ]);
  const por=(r:ReturnType<typeof montarRanking>)=>Object.fromEntries(r.assuntos.map(a=>[a.nome,a.tendencia]));
  expect(por(montarRanking(edicoesTep(lista)))).toEqual({Cefaleia:null,Subindo:"alta",Caindo:"queda",Raro:null});
  expect(por(montarRanking(recortar(edicoesTep(lista),"5"))).Subindo).toBeNull();
});

test("Acerto pessoal só com cinco corrigidas; o treino começa pelas inéditas e depois pelos erros",()=>{
  const itens=[item(2019,1,"X","Y",true),item(2019,2,"X","Y",false),item(2019,3,"X","Y"),item(2019,4,"X","Y",true)];
  expect(marca(itens)).toEqual({total:4,comentadas:0,feitas:3,corrigidas:3,certas:2,acerto:null});
  expect(marca([...itens,item(2019,5,"X","Y",true),item(2019,6,"X","Y",true)]).acerto).toBe(80);
  expect(paraTreinar(itens).map(e=>e.q.numero)).toEqual([3,2,1,4]);
  const comentadas=itens.map(e=>e.q.numero===2||e.q.numero===4?{...e,q:{...e.q,comentada:true}}:e);
  expect(paraTreinar(comentadas,true).map(e=>e.q.numero)).toEqual([2,4]);
  expect(paraTreinar(itens,true)).toEqual([]);
  const a={pct:10,itens};
  expect(prioridade(a,{total:4,feitas:0,corrigidas:0,certas:0,acerto:null})).toBeGreaterThan(prioridade(a,{total:4,feitas:4,corrigidas:4,certas:4,acerto:100}));
});

test("Cores das 13 áreas e ponte para o resumo",()=>{
  expect(corDaArea("Neonatologia")).toBe("#FFB3C7");
  expect(corDaArea("Outros temas")).toBe(COR_DEMAIS);
  const resumo=indiceDeResumos([{id:"meningites",titulo:"Meningites"},{id:"asma",titulo:"Asma"},{id:"anemias",titulo:"Anemias"}]);
  expect(resumo("Meningites")?.id).toBe("meningites");
  expect(resumo("Doença falciforme")?.id).toBe("anemias");
  expect(resumo("asma")?.id).toBe("asma");
  expect(resumo("Bronquiolite")).toBeUndefined();
});

test("Os números do acervo publicado batem com a contagem feita à mão",()=>{
  const ler=(nome:string)=>JSON.parse(readFileSync("public/provas/"+nome+".json","utf8"));
  const temas=ler("temas");
  const itens:Estado[]=ler("catalogo").flatMap((prova:Estado["q"]["prova"])=>ler(prova.id).map((q:{numero:number;gabarito?:string})=>{
    const id=prova.id+":"+q.numero;
    return {q:{...q,...(temas[id]??{area:"Pediatria",tema:"Sem classificação",subtema:"Sem subtema"}),id,prova},devida:false,dominada:false,erros:0};
  }));
  const eds=edicoesTep(itens);
  const r=montarRanking(recortar(eds,"todas"));
  expect(eds.reduce((s,e)=>s+e.itens.length,0)-r.base).toBeGreaterThanOrEqual(0);
  expect(r.areas.reduce((s,a)=>s+a.n,0)).toBe(r.base);
  expect(r.assuntos.reduce((s,a)=>s+a.n,0)).toBe(r.base);
  expect(r.base+r.semClassificacao).toBe(r.objetivas);
});


test("A média só usa gabaritos com percentual válido, inclusive zero. Anos sem percentual ficam na linha do tempo",()=>{
  const lista=[1,2,3,4,5,6].map(n=>item(2010,n,"Área","Tema",n>2));
  const qs=lista.map(i=>i.q);
  const banco={"2010-1":{A:0},"2010-2":{A:25},"2010-3":{A:50},"2010-4":{A:75},"2010-5":{A:100},"2010-6":{B:99}};
  expect(lerGrupo(qs.slice(1),banco).media).toBeNull();
  expect(marca(lista.slice(0,4)).acerto).toBeNull();
  expect(marca(lista.slice(0,5)).acerto).toBe(60);
  const leitura=lerGrupo([...qs,item(1999,1,"Área","Tema").q],banco);
  expect(leitura.media).toBe(50);
  expect(lerGrupo([...qs],banco)).toBe(lerGrupo(qs,banco));
  expect(lerGrupo(qs.slice(0,4),banco).media).toBeNull();
  expect(leitura.decadas).toEqual([[1990,[1999]],[2010,[2010]]]);
  expect(leitura.dificeis.map(q=>q.numero)).toEqual([1,2,3]);
  expect(mediasPorArea(qs,banco).get("Área")).toBe(50);
  expect(mediasPorArea(qs.slice(1),banco).get("Área")).toBeNull();
});

test("Menor média primeiro, desempate por frequência, poucos dados no fim e mesmos cinco assuntos para visitante",()=>{
  const lista=montarRanking(edicoesTep(Array.from({length:6},(_,i)=>item(2010,i+1,"Área",String(i))))).assuntos;
  const leituras=new Map<string,Leitura>(lista.map((a,i)=>[a.chave,{media:[null,70,20,20,30,10][i],decadas:[],dificeis:[]}]));
  expect(ordenarTemas(lista,leituras,"derruba").map(a=>a.nome)).toEqual(["5","2","3","4","1","0"]);
  expect(ordenarTemas(lista,leituras,"derruba",true).map(a=>a.nome)).toEqual(["2","3","4","1","0"]);
  expect(ordenarTemas(lista,leituras,"cai",true)).toEqual(lista.slice(0,5));
  expect(abaixoDaMedia(lista,leituras,()=>null)).toEqual([]);
  expect(abaixoDaMedia(lista,leituras,()=>20)).toEqual([lista[1],lista[4]]);
  expect(abaixoDaMedia(lista,leituras,()=>0)).toHaveLength(3);
});

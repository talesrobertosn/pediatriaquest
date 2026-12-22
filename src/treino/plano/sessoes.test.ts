import {test,expect} from "vitest";
import {normalizar} from "../ritmo";
import {roteiro} from "./roteiro";
import {assuntosEmRisco,balanco,efeitoDaSemana,errosPendentes,errosPrioritarios,estadoMini,etapas,historicoDosDias,idsAquecimento,idsDiagnostico,idsDoTema,idsMiniSimulado,minutosPorQuestao,pontosCegos,prontidaoPorTema,sessaoPendente} from "./painel";
import type {SessaoPlano} from "../cronograma/estado";
import type {Dados,Questao,Tentativa} from "../tipos";

const hoje=Date.parse("2026-12-21T12:00:00Z"),DIA=86400000,H="2026-12-21";
const prova=(id:string,ano:number)=>({id,ano,nome:id,tipo:"objetiva" as const,total:100,corrigidas:100,fonte:""});
const q:Questao[]=Array.from({length:120},(_,i)=>({id:"q"+i,numero:i+1,area:"",tema:["A","B","C"][i%3],subtema:i%6<3?"Comum":i%12<9?"Médio":"Sem subtema",gabarito:"A",prova:prova("tep-2019",2019)}));
const fora:Questao[]=Array.from({length:6},(_,i)=>({id:"x"+i,numero:i+1,area:"",tema:"A",subtema:"Comum",gabarito:"A",prova:prova("tep-2023",2023)}));
const t=(id:string,certa:boolean,quando:number,modo:"treino"|"simulado"="treino",segundos=40):Tentativa=>({id,resposta:certa?"A":"B",certa,data:quando,modo,segundos});
const com=(h:Tentativa[]):Dados=>({historico:[...h].sort((a,b)=>a.data-b.data),favoritas:[],notas:{}});
const s=(chave:string,tipo:SessaoPlano["tipo"],dia=H,inicio=hoje):SessaoPlano=>({chave,tipo,dia,alvo:dia,n:10,inicio});
const rodada=(chave:string,n=4)=>({chave,ids:Array.from({length:n},(_,i)=>"q"+i)});
const meio={fim:false,itens:{q0:{enviada:true}}};

test("continuar abre a sessão do plano, não o treino livre do mesmo dia",()=>{
  const rodadas=[rodada("livre"),rodada("plano")];
  const andamento=()=>meio;
  // O treino livre é a rodada mais recente e está pela metade, mas não foi aberto pelo cronograma.
  expect(sessaoPendente([s("plano","dia")],H,rodadas,andamento)).toMatchObject({chave:"plano",tipo:"dia",feitas:1,total:4});
  expect(sessaoPendente([],H,rodadas,andamento)).toBeNull();
  // Sessão do plano de ontem, concluída ou ainda sem resposta não prende o botão.
  expect(sessaoPendente([s("plano","dia","2026-12-20")],H,rodadas,andamento)).toBeNull();
  expect(sessaoPendente([s("plano","dia")],H,rodadas,()=>({fim:true,itens:meio.itens}))).toBeNull();
  expect(sessaoPendente([s("plano","dia")],H,rodadas,()=>({fim:false}))).toBeNull();
  // A meta do dia vem antes de um dia adiantado, e extras ou erros nunca ocupam o botão.
  expect(sessaoPendente([s("livre","adiantar"),s("plano","curto")],H,rodadas,andamento)?.chave).toBe("plano");
  expect(sessaoPendente([s("plano","extra"),s("livre","erros")],H,rodadas,andamento)).toBeNull();
});

test("mini-simulado próprio: livre não conta, abandonado fica só iniciado, concluído é entregue",()=>{
  const rodadas=[rodada("livre",30),rodada("mini",30)];
  const aberto=()=>({fim:false});
  const vazio=com([]);
  // Um simulado livre de 30 questões, mesmo concluído, não é o mini do cronograma.
  expect(estadoMini([],H,rodadas,()=>({fim:true}),com([t("q0",true,hoje+5,"simulado")]))).toEqual({estado:"nenhum",chave:null});
  expect(estadoMini([s("mini","mini")],H,rodadas,aberto,vazio)).toEqual({estado:"iniciado",chave:"mini"});
  expect(estadoMini([s("mini","mini")],H,rodadas,r=>({fim:r.chave==="mini"}),vazio)).toEqual({estado:"concluido",chave:"mini"});
  // A sessão saiu do aparelho, mas as respostas do simulado ficaram no histórico.
  const sessao={...s("mini","mini"),ids:["q0","q1"]};
  expect(estadoMini([sessao],H,[],aberto,com([t("q1",true,hoje+1000,"simulado")])).estado).toBe("concluido");
  expect(estadoMini([sessao],H,[],aberto,com([t("q1",true,hoje-1000,"simulado"),t("q0",true,hoje+1000,"treino")])).estado).toBe("nenhum");
  // Mini de ontem não vale para hoje.
  expect(estadoMini([s("mini","mini","2026-12-20")],H,rodadas,()=>({fim:true}),vazio).estado).toBe("nenhum");
  expect(estadoMini([],H,[],aberto,vazio,{mini:"concluido"}).estado).toBe("concluido");
});

test("recorte nos extras, no mini, nos erros, nos assuntos e nas contagens do dia",()=>{
  const todas=[...q,...fora];
  const d=com([...fora.map((x,i)=>t(x.id,false,hoje-DIA+i)),t("q0",false,hoje-DIA+10),t("q12",true,hoje-DIA+11),t("q6",false,hoje-DIA+12)]);
  const so=(ids:string[])=>ids.every(id=>id.startsWith("q"));
  expect(so(idsDoTema(todas,d,"A",40))).toBe(true);
  expect(idsMiniSimulado(todas,d).sort()).toEqual(["q0","q12","q6"]);
  expect(errosPendentes(todas,d,hoje).pendentes.sort()).toEqual(["q0","q6"]);
  expect(assuntosEmRisco(todas,d)).toEqual([{tema:"A",assunto:"Comum",total:20,vistas:3,certas:1,acerto:33}]);
  expect(historicoDosDias(todas,d,hoje).get("2026-12-20")).toMatchObject({n:3,novas:3});
});

test("tempo real: média das respostas de treino plausíveis; sem amostra, a estimativa inicial",()=>{
  expect(minutosPorQuestao(com([]))).toBe(1.5);
  expect(minutosPorQuestao(com(Array.from({length:29},(_,i)=>t("q"+i,true,hoje+i,"treino",120))))).toBe(1.5);
  const amostra=Array.from({length:40},(_,i)=>t("q"+i,true,hoje+i,"treino",120));
  expect(minutosPorQuestao(com(amostra))).toBe(2);
  // Pausa longa, toque acidental e simulado ficam de fora da média.
  expect(minutosPorQuestao(com([...amostra,t("q50",true,hoje+50,"treino",5000),t("q51",true,hoje+51,"treino",1),...Array.from({length:40},(_,i)=>t("q"+(60+i),true,hoje+60+i,"simulado",20))]))).toBe(2);
  expect(minutosPorQuestao(com(Array.from({length:40},(_,i)=>t("q"+i,true,hoje+i,"treino",500))))).toBe(4);
});

test("balanço de ontem: ausência, dia parcial, meta cumprida e excedente",()=>{
  const plano=normalizar({folgas:[0]});
  const dia=(n:number,novas=n)=>new Map([["2026-12-19",{n,novas,certas:n,validas:n,temas:new Map()}]]);
  const marcas={"2026-12-19":{meta:{total:10,novas:8,desconto:0}}};
  // Hoje é segunda e domingo é folga: o último dia de estudo foi sábado.
  expect(balanco(marcas,new Map(),plano,H,"2026-12-01")).toEqual({dia:"2026-12-19",tipo:"ausencia",meta:10,feitas:0,faltou:10,aMais:0});
  expect(balanco(marcas,dia(4),plano,H,"2026-12-01")).toMatchObject({tipo:"parcial",feitas:4,faltou:6});
  expect(balanco(marcas,dia(10,8),plano,H,"2026-12-01")).toMatchObject({tipo:"cumprido",faltou:0,aMais:0});
  expect(balanco(marcas,dia(14,12),plano,H,"2026-12-01")).toMatchObject({tipo:"excedente",aMais:4});
  // Sem a meta registrada só dá para afirmar a ausência; antes do começo do plano não há balanço.
  expect(balanco({},new Map(),plano,H,"2026-12-01")).toMatchObject({tipo:"ausencia",meta:null});
  expect(balanco({},dia(3),plano,H,"2026-12-01")).toBeNull();
  expect(balanco(marcas,new Map(),plano,H,H)).toBeNull();
});

test("semana difícil: a prévia mostra a carga da semana e a meta dos outros dias antes de salvar",()=>{
  const plano=normalizar({minutos:60,novas:30,dataProva:"2026-12-29"});
  const antes=roteiro(q,com([]),plano,hoje),depois=roteiro(q,com([]),plano,hoje,{opcoes:{semanasDificeis:[H]}});
  const e=efeitoDaSemana(antes,depois,H);
  expect(e.semanaDepois).toBe(70);
  expect(e.semanaAntes).toBe(105);
  expect([e.cotaAntes,e.cotaDepois]).toEqual([15,30]);
  expect([e.foraAntes,e.foraDepois]).toEqual([0,20]);
});

test("diagnóstico: inéditas, todos os temas, os assuntos que mais caem e sem repetir assunto antes da hora",()=>{
  const d=com([t("q0",true,hoje-DIA),t("q3",true,hoje-DIA+1)]);
  const ids=idsDiagnostico([...q,...fora],d,12);
  const porId=new Map(q.map(x=>[x.id,x]));
  expect(ids).toHaveLength(12);
  expect(new Set(ids).size).toBe(12);
  expect(ids.some(id=>id==="q0"||id==="q3"||id.startsWith("x"))).toBe(false);
  expect(ids.slice(0,3).map(id=>porId.get(id)!.tema).sort()).toEqual(["A","B","C"]);
  expect(ids.slice(0,3).every(id=>porId.get(id)!.subtema==="Comum")).toBe(true);
  expect(idsDiagnostico(q,d,12)).toEqual(ids);
  expect(idsDiagnostico(q,com(q.map((x,i)=>t(x.id,true,hoje-DIA+i))),12)).toEqual([]);
});

test("pontos cegos são assuntos importantes nunca abertos, separados dos de baixo acerto",()=>{
  const d=com([t("q0",false,hoje-3),t("q6",false,hoje-2),t("q12",false,hoje-1)]);
  const cegos=pontosCegos([...q,...fora],d);
  expect(cegos.map(c=>c.tema+"/"+c.assunto)).toEqual(["B/Comum","C/Comum","A/Médio","B/Médio","C/Médio"]);
  expect(assuntosEmRisco(q,d).map(a=>a.tema+"/"+a.assunto)).toEqual(["A/Comum"]);
});

test("prontidão cruza cobertura e acerto e avisa quando a base é pequena",()=>{
  const d=com([...q.filter(x=>x.tema==="A").slice(0,20).map((x,i)=>t(x.id,i<15,hoje-1000+i)),t("q1",true,hoje-10)]);
  const lista=prontidaoPorTema(roteiro(q,d,normalizar({}),hoje));
  expect(lista.find(x=>x.nome==="A")).toMatchObject({cobertura:50,acerto:75,prontidao:38,basePequena:false});
  expect(lista.find(x=>x.nome==="B")).toMatchObject({vistas:1,basePequena:true});
  expect(lista.find(x=>x.nome==="C")).toMatchObject({acerto:null,prontidao:0,basePequena:true});
});

test("reta final: etapas distintas, erros prioritários e aquecimento só com o que já foi acertado",()=>{
  const plano=normalizar({dataProva:"2027-01-20",retaFinal:14});
  expect(etapas(plano,"2026-12-01",H,{1:H,2:"2026-12-28",3:"2027-01-02"}).map(e=>[e.id,e.de,e.ate])).toEqual([
    ["p1","2026-12-01","2026-12-28"],["p2","2026-12-28","2027-01-02"],["p3","2027-01-02","2027-01-06"],
    ["revisao","2027-01-06","2027-01-13"],["modo","2027-01-13","2027-01-20"],["prova","2027-01-20","2027-01-21"]]);
  // Um dia para a prova: só a véspera (dentro do modo prova) e o dia.
  expect(etapas(normalizar({dataProva:"2026-12-22",retaFinal:3}),H,H).map(e=>e.id)).toEqual(["modo","prova"]);
  const d=com([t("q9",false,hoje-30),t("q0",false,hoje-20),t("q3",true,hoje-10),t("q6",true,hoje-40),t("x0",true,hoje-5)]);
  expect(errosPrioritarios([...q,...fora],d)).toEqual(["q0","q9"]);
  expect(idsAquecimento([...q,...fora],d)).toEqual(["q6","q3"]);
});

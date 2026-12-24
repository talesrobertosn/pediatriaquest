import {describe,it,expect,beforeEach,vi} from "vitest";
import {FAMILIAS,emQuestao,lerGuardado,nivelDe,ordenarPendentes,reconciliar} from "./album";
import {calcular} from "./motor";
import {normalizarPerfil} from "../minha/perfil";
import type {Dados,Questao,Tentativa} from "../tipos";

const agora=Date.parse("2026-12-21T15:00:00Z");
const prova={id:"p",nome:"P",ano:2026,tipo:"objetiva" as const,total:3,corrigidas:3,fonte:""};
const q=(n:number,tema:string):Questao=>({id:"p:"+n,prova,numero:n,gabarito:"A",area:"Pediatria",tema,subtema:""});
const t=(id:string,certa=true,data=agora-1000):Tentativa=>({id,data,modo:"treino",certa,resposta:certa?"A":"B",segundos:30});
const dados=(historico:Tentativa[]):Dados=>({historico,notas:{},favoritas:[]});

describe("Armário de emblemas",()=>{
  it("cada um dos 48 emblemas ilustrados tem regra e pertence a uma só família",()=>{
    const ids=calcular(dados([]),[],[],agora).emblemas.map(e=>e.id).sort((a,b)=>a-b);
    expect(ids).toEqual(Array.from({length:48},(_,i)=>i+1));
    expect(FAMILIAS.flatMap(f=>[...f.ids]).sort((a,b)=>a-b)).toEqual(ids);
  });
  it("série de acertos, erros corrigidos e cartões contam o que foi feito",()=>{
    const id=(n:number)=>"p:"+n,questoes=Array.from({length:30},(_,i)=>q(i+1,"Neonatologia"));
    const erros=questoes.map((x,i)=>t(x.id,false,agora-90000+i)),acertos=questoes.slice(0,25).map((x,i)=>t(x.id,true,agora-50000+i));
    const v=(h:Tentativa[],n:number,extra={})=>calcular(dados(h),questoes,[],agora,false,extra).emblemas.find(e=>e.id===n)!;
    expect(v(acertos,30).valor).toBe(0);
    expect(v([...erros,...acertos],30)).toMatchObject({valor:25,ganhou:true});
    expect(v([...erros,t(id(1)),t(id(1))],30).valor).toBe(1);
    expect(v([...acertos.slice(0,9),t(id(30),false,agora-40000),t(id(1),true,agora-39000)],29)).toMatchObject({valor:9,ganhou:false});
    expect(v([...erros,...acertos],33)).toMatchObject({valor:55,ganhou:true});
    expect(v([],18,{cartoes:10}).ganhou).toBe(true);
  });
  it("volta, semana cheia, dúvida esclarecida, memória e variedade seguem o que foi respondido",()=>{
    const DIA=86400000,temas=["A","B","C","D","E"],questoes=Array.from({length:120},(_,i)=>q(i+1,temas[i%5]));
    const v=(h:Tentativa[],n:number)=>calcular(dados(h),questoes,[],agora).emblemas.find(e=>e.id===n)!;
    const cinco=questoes.slice(0,5).map(x=>t(x.id));
    expect(v(cinco,37).ganhou).toBe(true);expect(v(cinco.slice(0,4),37).valor).toBe(4);
    expect(v([t("p:1",true,agora-15*DIA),t("p:2")],39).ganhou).toBe(true);
    expect(v([t("p:1",true,agora-13*DIA),t("p:2")],39).ganhou).toBe(false);
    const semana=questoes.slice(0,100).map((x,i)=>t(x.id,true,agora-(i%7)*DIA-1000));
    expect(v(semana,41)).toMatchObject({valor:100,ganhou:true});
    expect(v(questoes.slice(0,100).map((x,i)=>t(x.id,true,agora-(i%8)*DIA-1000)),41).ganhou).toBe(false);
    const duvida={...t("p:1",false,agora-5000),confianca:"duvida" as const};
    expect(v([duvida,t("p:1")],42).valor).toBe(1);expect(v([duvida,t("p:1",false)],42).valor).toBe(0);
    expect(v([t("p:1",true,agora-31*DIA),t("p:1")],45).valor).toBe(1);
    expect(v([t("p:1",true,agora-31*DIA),t("p:1",false,agora-DIA),t("p:1")],45).valor).toBe(0);
    expect(v([t("p:1",true,agora-5000),t("p:1")],46).valor).toBe(1);
  });
  it("a nota do simulado pede 20 questões e ignora anulada e discursiva",()=>{
    const questoes=Array.from({length:22},(_,i)=>({...q(i+1,"Neonatologia"),gabarito:i<20?"A":i===20?"ANULADA":""}));
    const sessao=(certas:number,n=22)=>{const ids=questoes.slice(0,n).map(x=>x.id);
      return {rodada:{chave:"a",inicio:agora,ids,modo:"simulado" as const,titulo:"S"},estado:{pos:0,fim:true,limite:0,decorrido:1,inicio:agora,pausada:false,assinatura:"simulado:"+ids.join("|"),
        itens:Object.fromEntries(ids.map((x,i)=>[x,{valor:i<certas?"A":"B"}]))}}};
    const v=(...a:Parameters<typeof sessao>)=>calcular(dados([]),questoes,[sessao(...a)],agora).emblemas.find(e=>e.id===34)!;
    expect(v(14)).toMatchObject({valor:70,ganhou:true});
    expect(v(13).ganhou).toBe(false);
    expect(v(19,19).valor).toBe(0);
  });
  it("leituras, área concluída e banco do cronograma vêm de dados reais",()=>{
    const questoes=[q(1,"Neonatologia"),q(2,"Neonatologia"),q(3,"Imunizações")];
    const a=calcular(dados([t("p:1"),t("p:2",false)]),questoes,[],agora,false,{lidos:1,banco:{vistos:2,total:3}});
    const ganhou=(id:number)=>a.emblemas.find(e=>e.id===id)!.ganhou;
    expect(ganhou(5)).toBe(true);
    expect(ganhou(7)).toBe(false);
    expect(ganhou(8)).toBe(true);
    expect(ganhou(20)).toBe(false);
    expect(a.numeros).toMatchObject({respondidas:2,respostas:2,acerto:50,dias:1,segundos:60,temas:1,totalTemas:2});
  });
  it("repetir a mesma questão não conclui a área",()=>{
    const a=calcular(dados([t("p:1"),t("p:1",true,agora-500)]),[q(1,"Neonatologia"),q(2,"Neonatologia")],[],agora);
    expect(a.emblemas.find(e=>e.id===8)).toMatchObject({valor:50,meta:100,ganhou:false});
  });
});

describe("Conquistas guardadas e avisos",()=>{
  it("importa o passado em silêncio e avisa cada emblema novo uma vez",()=>{
    const primeiro=reconciliar(null,[1,3],agora);
    expect(primeiro).toEqual({ganhas:{1:0,3:0},pendentes:[],avisos:true});
    const depois=reconciliar(primeiro,[1,3,13,2],agora);
    expect(depois.pendentes).toEqual([13,2]);
    expect(depois.ganhas[13]).toBe(agora);
    expect(reconciliar({...depois,pendentes:[]},[1,3,13,2],agora+1).pendentes).toEqual([]);
  });
  it("não perde o que já foi ganho quando a regra deixa de valer",()=>{
    const g=reconciliar(reconciliar(null,[12],agora),[],agora+1);
    expect(Object.keys(g.ganhas)).toEqual(["12"]);
  });
  it("com os avisos desligados nada fica na fila",()=>{
    const g=reconciliar({ganhas:{},pendentes:[],avisos:false},[1],agora);
    expect(g.pendentes).toEqual([]);
    expect(g.ganhas[1]).toBe(agora);
  });
  it("mostra o mais raro primeiro e recusa registro estragado",()=>{
    expect(ordenarPendentes([1,20,2])).toEqual([20,2,1]);
    expect(nivelDe(20)).toBe("lendario");
    expect(lerGuardado({ganhas:[1]})).toBeNull();
    expect(lerGuardado({ganhas:{1:5,x:2},pendentes:[1,9,"a"]})).toEqual({ganhas:{1:5},pendentes:[1],avisos:true});
  });
});

describe("Nunca durante uma questão",()=>{
  const guardado=new Map<string,string>();
  beforeEach(()=>{
    guardado.clear();
    vi.stubGlobal("localStorage",{getItem:(k:string)=>guardado.get(k)??null,setItem:(k:string,v:string)=>guardado.set(k,v)});
  });
  it("bloqueia sessão aberta ou recém-criada e libera o resultado",()=>{
    expect(emQuestao("#/sessao/abc")).toBe(true);
    guardado.set("ped-sessao:abc",JSON.stringify({fim:false}));
    expect(emQuestao("#/sessao/abc")).toBe(true);
    guardado.set("ped-sessao:abc",JSON.stringify({fim:true}));
    expect(emQuestao("#/sessao/abc")).toBe(false);
    expect(emQuestao("#/treinar/tep-2024")).toBe(true);
    guardado.set("ped-sessao:prova-tep-2024",JSON.stringify({fim:true}));
    expect(emQuestao("#/treinar/tep-2024")).toBe(false);
  });
  it("libera as páginas sem questão",()=>{
    for(const h of ["#/minha-pagina","#/conquistas/12","#/treinar","#/treinar/provas","#/treinar/historico","#/desempenho"])expect(emQuestao(h)).toBe(false);
  });
});

describe("Ficha do aluno",()=>{
  it("aceita só texto curto e opções conhecidas",()=>{
    expect(normalizarPerfil({nome:"  Ana   Luísa ",etapa:"Pediatra",prova:"inventada",email:"x"})).toEqual({nome:"Ana Luísa",etapa:"Pediatra",prova:""});
    expect(normalizarPerfil(null)).toEqual({nome:"",etapa:"",prova:""});
    expect(normalizarPerfil({nome:"a".repeat(80)}).nome).toHaveLength(40);
  });
});

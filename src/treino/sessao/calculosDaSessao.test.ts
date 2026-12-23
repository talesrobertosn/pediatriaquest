import {abrir} from "./motor";
import {expect,test,vi} from "vitest";
import type {Questao} from "../tipos";
import type {RegistroQuestao} from "../../estado/revisao";
import {csvDaSessao,duracaoCurta,mediaAnterior,montarResultado} from "./calculosDaSessao";
import {errosAnteriores,sortearErrosAnteriores,tamanhosRevisao} from "./errosPosSessao";
import {questoesDoTema} from "./treinarTema";

const prova={id:"tep-2019",nome:"TEP 2019",ano:2019,tipo:"objetiva" as const,total:9,corrigidas:9,fonte:""};
const q=(n:number,tema="Neonatologia",extra:Partial<Questao>={}):Questao=>({id:"tep-2019:"+n,numero:n,area:"Pediatria",tema,subtema:tema+" "+n%2,gabarito:"A",letras:"ABCDE",prova,...extra});
const lista=[q(1),q(2),q(3,"Cardiologia"),q(4,"Cardiologia",{gabarito:undefined}),q(5)];
const itens={"tep-2019:1":{valor:"A",tempo:10000},"tep-2019:2":{valor:"A",confianca:"duvida" as const,tempo:20000},
  "tep-2019:3":{valor:"B",tempo:60000},"tep-2019:4":{valor:"C"}};

test("resultado separa certas, erradas, sem nota e puladas",()=>{
  const r=montarResultado(lista,itens,false);
  expect(r.linhas.map(l=>l.situacao)).toEqual(["certa","certa","errada","sem-nota","pulada"]);
  expect(r).toMatchObject({pct:67,combo:2,comCerteza:1,mediana:20,segundos:90,forte:"Neonatologia"});
  expect(r.fraco?.nome).toBe("Cardiologia");
  expect(r.porConfianca).toEqual({seguro:{certas:1,total:2},duvida:{certas:1,total:1},chute:{certas:0,total:0}});
});
test("simulado não inventa erro com certeza",()=>{
  const r=montarResultado(lista,itens,true);
  expect(r.comCerteza).toBe(0);
  expect(r.porConfianca.seguro.total).toBe(0);
});
test("média anterior só com dez respostas de antes da sessão",()=>{
  const h=Array.from({length:10},(_,i)=>({id:"x"+i,resposta:"A",certa:i<7,data:i,segundos:1,modo:"treino" as const}));
  const acervo=h.map((t,i)=>q(i,"Tema",{id:t.id}));
  expect(mediaAnterior({historico:h,favoritas:[],notas:{}},100,acervo)).toBe(70);
  acervo[0]={...acervo[0],gabarito:null,provavel:"A"};
  expect(mediaAnterior({historico:h,favoritas:[],notas:{}},100,acervo)).toBeNull();
  expect(mediaAnterior({historico:h,favoritas:[],notas:{}},5,acervo)).toBeNull();
  expect(mediaAnterior({historico:h,favoritas:[],notas:{}},undefined,acervo)).toBeNull();
});
test("CSV não deixa o texto virar fórmula",()=>{
  expect(csvDaSessao(montarResultado(lista,itens,false),'=1+1"x','hoje')).toContain('"\'=1+1""x"');
  expect(duracaoCurta(95)).toBe("1 min 35 s");
});

const agora=Date.parse("2026-07-15T15:00:00Z"),dia=86400000;
const reg=(c:boolean,dias:number)=>({c,q:agora-dias*dia,erros:1}) as RegistroQuestao;
test("erros anteriores: última resposta errada, de outro dia e fora da sessão",()=>{
  const r={"tep-2019:1":reg(false,2),"tep-2019:2":reg(true,2),"tep-2019:3":reg(false,0),"tep-2019:5":reg(false,3)};
  expect(errosAnteriores(lista,r,new Set(["tep-2019:5"]),agora).map(e=>e.id)).toEqual(["tep-2019:1"]);
  expect(tamanhosRevisao(100).map(t=>t.quantidade)).toEqual([5,12,25]);
  expect(tamanhosRevisao(3).map(t=>t.quantidade)).toEqual([1,1,2]);
});
test("o sorteio não repete questão nem assunto seguido quando há variedade",()=>{
  const e=["a","b","c","d"].map((id,i)=>({id,area:i<2?"x":"y",assunto:i<2?"x1":"y1",dia:"2026-07-0"+(i+1),peso:1}));
  const ids=sortearErrosAnteriores(e,4,()=>.5);
  expect(new Set(ids).size).toBe(4);
  const assuntos=ids.map(id=>e.find(x=>x.id===id)!.assunto);
  expect(assuntos.every((a,i)=>!i||a!==assuntos[i-1])).toBe(true);
});
test("treinar o tema começa pelos erros, depois as inéditas",()=>{
  expect(questoesDoTema(lista,"Neonatologia",{"tep-2019:1":reg(true,2),"tep-2019:5":reg(false,2)})).toEqual(["tep-2019:5","tep-2019:2","tep-2019:1"]);
});

test("retoma o motivo na questão certa, descarta valores desconhecidos e exporta a origem",()=>{
  const salvas=new Map<string,string>();
  vi.stubGlobal("localStorage",{getItem:(key:string)=>salvas.get(key)??null});
  try{
    const e=abrir("a",lista,"treino");
    salvas.set("a",JSON.stringify({...e,pos:2,itens:{
      "tep-2019:3":{valor:"B",motivo:"leitura"},
      "tep-2019:1":{valor:"A",motivo:"constructor"}
    }}));
    const volta=abrir("a",lista,"treino");
    expect(volta.pos).toBe(2);
    expect(volta.itens["tep-2019:3"].motivo).toBe("leitura");
    expect(volta.itens["tep-2019:1"]).toEqual({valor:"A"});
    expect(abrir("b",lista,"treino").itens).toEqual({});
    expect(abrir("a",lista.slice(1),"treino").itens).toEqual({});
    const csv=csvDaSessao(montarResultado(lista,volta.itens,false),"Sessão","hoje");
    expect(csv).toContain('"Gabarito da banca";"Interpretei mal o enunciado"');
    expect(csv).toContain('"Sem gabarito";""');
  }finally{vi.unstubAllGlobals()}
});

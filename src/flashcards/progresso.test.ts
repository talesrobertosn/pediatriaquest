import {alterarPessoal,incluirPessoais,type Pessoal} from "./pessoais";
import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {createClient} from "@supabase/supabase-js";
import {selecionarEstudo} from "../treino/historico";
import {acompanharDesempenho,sincronizar} from "../treino/sincronia";
import {contar,deAmanha,quinzena,montarFila,noRecorte,porArea,proximaData,proximo,saldoDoDia,sugestoesDoDia} from "./fila";
import {chaveFlashcards,compararComConta,desfazerResposta,exportarFlashcards,gravarProgresso,lerProgresso,marcarCartao,mudarLimites,responderCartao,unir,validar} from "./progresso";

const DIA=86400000;
const t0=Date.UTC(2026,11,22,15);
const ids=["c-1","c-2","c-3","c-4","c-5","c-6"];
const itens=new Map<string,string>();
beforeEach(()=>{
  itens.clear();
  vi.stubGlobal("window",Object.assign(new EventTarget(),{setTimeout,clearTimeout}));
  vi.stubGlobal("document",Object.assign(new EventTarget(),{hidden:false}));
  vi.stubGlobal("navigator",{onLine:true});
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k)??null,setItem:(k:string,v:string)=>itens.set(k,v),removeItem:(k:string)=>itens.delete(k)});
  selecionarEstudo(null);
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()});

test("limite diário de novos vale para o dia e volta no dia seguinte",()=>{
  mudarLimites(2,100,t0);
  expect(contar(montarFila(ids,lerProgresso(),t0))).toEqual({novos:2,aprender:0,revisar:0});
  responderCartao("c-1","bom",t0);
  responderCartao("c-2","denovo",t0+1000);
  const f=montarFila(ids,lerProgresso(),t0+2000);
  expect(contar(f)).toEqual({novos:0,aprender:1,revisar:0});
  expect(f.novosAlem).toBe(4);
  expect(contar(montarFila(ids,lerProgresso(),t0+DIA)).novos).toBe(2);
});
test("limite de revisões corta as que venceram por último",()=>{
  responderCartao("c-1","bom",t0);responderCartao("c-2","dificil",t0);responderCartao("c-3","dificil",t0+1000);
  mudarLimites(0,2,t0);
  const agora=t0+3*DIA;
  const f=montarFila(ids,lerProgresso(),agora);
  expect(f.revisar).toEqual(["c-2","c-3"]);
  expect(f.revisoesAlem).toBe(1);
  responderCartao("c-2","bom",agora);
  expect(saldoDoDia(lerProgresso(),agora)).toMatchObject({revisoesFeitas:1,revisoes:1});
  expect(montarFila(ids,lerProgresso(),agora).revisar).toEqual(["c-3"]);
});
test("ordem: revisões, novos e o errado no fim ou depois de dez minutos",()=>{
  responderCartao("c-6","dificil",t0-DIA);
  responderCartao("c-5","denovo",t0);
  const p=lerProgresso(),f=montarFila(ids,p,t0+1000);
  expect(proximo(f,p,t0+1000)).toBe("c-6");
  expect(proximo({...f,revisar:[]},p,t0+1000)).toBe("c-1");
  expect(proximo({...f,revisar:[],novos:[]},p,t0+1000)).toBe("c-5");
  expect(proximo(f,p,t0+601000)).toBe("c-5");
  expect(proximaData(["c-6"],lerProgresso(),t0-DIA+1)).toBe(t0);
});
test("desfazer devolve o cartão ao que era, inclusive a novo, e libera o limite",()=>{
  mudarLimites(1,100,t0);
  responderCartao("c-1","bom",t0);
  marcarCartao("c-1",{marcado:true},t0+1);
  desfazerResposta("c-1",undefined,t0+2);
  expect(lerProgresso().cartoes["c-1"]).toEqual({em:t0+2,marcado:true,marcasEm:t0+1});
  expect(contar(montarFila(ids,lerProgresso(),t0+3)).novos).toBe(1);
});
test("suspenso sai da fila e reativado volta com a mesma agenda",()=>{
  responderCartao("c-1","denovo",t0);
  marcarCartao("c-1",{suspenso:true},t0+1);
  expect(montarFila(["c-1"],lerProgresso(),t0+2).aprender).toEqual([]);
  marcarCartao("c-1",{suspenso:false},t0+3);
  expect(montarFila(["c-1"],lerProgresso(),t0+4).aprender).toEqual(["c-1"]);
});
test("união entre aparelhos: vale o mais recente, a ordem não importa e a marca não apaga a resposta",()=>{
  responderCartao("c-1","bom",t0);
  const base=lerProgresso();
  responderCartao("c-1","facil",t0+100);
  const a=lerProgresso();
  gravarProgresso(base);
  marcarCartao("c-1",{marcado:true},t0+50);
  responderCartao("c-2","bom",t0+60);
  const b=lerProgresso();
  expect(unir(a,b)).toEqual(unir(b,a));
  expect(unir(a,b).cartoes["c-1"]).toMatchObject({em:t0+100,marcado:true,r:{confianca:"seguro"}});
  expect(unir(a,b).cartoes["c-2"]).toBeDefined();
  expect(unir(unir(a,b),b)).toEqual(unir(a,b));
});
test("desfazer vence a resposta que já tinha ido para o outro aparelho",()=>{
  responderCartao("c-1","bom",t0);
  const conta=lerProgresso();
  desfazerResposta("c-1",undefined,t0+10);
  expect(unir(conta,lerProgresso()).cartoes["c-1"].r).toBeUndefined();
});
test("recusa dado estranho e não trava com versão desconhecida na conta",()=>{
  expect(()=>validar({versao:1,cartoes:{constructor:{em:1}},limites:{novos:1,revisoes:1,em:0}})).toThrow();
  expect(()=>validar({versao:1,cartoes:{"c-1":{em:1,r:{c:"sim"}}},limites:{novos:1,revisoes:1,em:0}})).toThrow();
  expect(compararComConta({versao:9})).toBeNull();
});
test("cada conta tem o seu progresso, separado de quem não entrou",()=>{
  responderCartao("c-1","bom",t0);
  const visitante=chaveFlashcards();
  selecionarEstudo("ana");
  expect(chaveFlashcards()).not.toBe(visitante);
  expect(exportarFlashcards()).toBeUndefined();
  selecionarEstudo(null);
  expect(lerProgresso().cartoes["c-1"]).toBeDefined();
});

function conta(inicial:any){
  const guardado={dados:inicial,envios:0};
  const cliente=createClient("https://exemplo.invalid","teste",{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(url,init)=>{
      if(String(url).includes("/rpc/"))return Response.json(true);
      if(init?.method==="GET"||!init?.method)return Response.json(guardado.dados?[{versao:crypto.randomUUID(),dados:guardado.dados}]:[]);
      const corpo=JSON.parse(String(init.body));
      guardado.dados=corpo.dados;guardado.envios++;
      return Response.json([{versao:corpo.versao}]);
    }}});
  return {guardado,cliente};
}
const copia={aplicativo:"Ped Questões",versao:1,historico:[],favoritas:[],notas:{}};

test("a sincronização leva e traz os flashcards na mesma cópia, sem repetir envio",async()=>{
  responderCartao("c-1","bom",t0);
  const doOutro=lerProgresso();
  itens.clear();
  selecionarEstudo("ana");
  responderCartao("c-2","denovo",t0+5);
  // O banco devolve os campos em outra ordem.
  const {em,r}=doOutro.cartoes["c-1"];
  const {guardado,cliente}=conta({...copia,notas:{x:"fica"},flashcards:{limites:doOutro.limites,cartoes:{"c-1":{em,r:Object.fromEntries(Object.entries(r!).reverse())}},versao:1}});
  await sincronizar(cliente,"ana",()=>true);
  expect(Object.keys(lerProgresso().cartoes)).toEqual(["c-1","c-2"]);
  expect(guardado.dados.flashcards).toEqual(lerProgresso());
  expect(guardado.dados.notas).toEqual({x:"fica"});
  await sincronizar(cliente,"ana",()=>true);
  expect(guardado.envios).toBe(1);
});
test("cria a primeira cópia da conta só com flashcards e não envia nada quando não há estudo",async()=>{
  selecionarEstudo("bia");
  const {guardado,cliente}=conta(null);
  await sincronizar(cliente,"bia",()=>true);
  expect(guardado.envios).toBe(0);
  responderCartao("c-1","bom",t0);
  await sincronizar(cliente,"bia",()=>true);
  expect(guardado.dados).toMatchObject({...copia,flashcards:{versao:1}});
});
test("versão desconhecida na conta fica intacta e as questões seguem sincronizando",async()=>{
  selecionarEstudo("ana");
  responderCartao("c-1","bom",t0);
  const tentativa={id:"tep-1",data:100,modo:"treino",certa:true,resposta:"A",segundos:2};
  itens.set("ped:estudo:v1:ana",JSON.stringify({historico:[tentativa],favoritas:[],notas:{}}));
  const {guardado,cliente}=conta({...copia,flashcards:{versao:9}});
  await sincronizar(cliente,"ana",()=>true);
  expect(guardado.dados.flashcards).toEqual({versao:9});
  expect(guardado.dados.historico).toHaveLength(1);
});
test("respostas seguidas viram um envio só, alguns segundos depois",async()=>{
  vi.useFakeTimers({now:t0});
  Object.assign(window,{setTimeout,clearTimeout}); // os relógios simulados, e não os do beforeEach
  selecionarEstudo("ana");
  const {guardado,cliente}=conta({...copia});
  const parar=acompanharDesempenho(cliente,"ana",()=>false,()=>{},()=>{});
  await vi.advanceTimersByTimeAsync(100);
  expect(guardado.envios).toBe(0);
  responderCartao("c-1","bom");
  await vi.advanceTimersByTimeAsync(1000);
  responderCartao("c-2","bom");
  expect(guardado.envios).toBe(0);
  await vi.advanceTimersByTimeAsync(4000);
  expect(guardado.envios).toBe(1);
  expect(Object.keys(guardado.dados.flashcards.cartoes)).toEqual(["c-1","c-2"]);
  parar();
});
test("recortes por área e subtema, com o mais cobrado primeiro",()=>{
  const b=(area:string,subtema:string,caminho:string,cobrado:number)=>({area,subtema,caminho,cobrado,ids:[]});
  const lista=[b("Respiratório","Asma","respiratorio/asma",9),b("Neurologia","Sono","neurologia/sono",2),b("Respiratório","Pneumonia","respiratorio/pneumonia",20)];
  expect(noRecorte(lista,"respiratorio").map(x=>x.subtema)).toEqual(["Pneumonia","Asma"]);
  expect(noRecorte(lista,"respiratorio/asma")).toHaveLength(1);
  expect(noRecorte(lista,"respira")).toHaveLength(0);
  expect(porArea(lista).map(a=>[a.nome,a.baralhos.length])).toEqual([["Neurologia",1],["Respiratório",2]]);
});


test("cartão pessoal acompanha o perfil, preserva a revisão na edição e não volta após exclusão",()=>{
  const ler=():Pessoal[]=>JSON.parse(itens.get(chaveFlashcards()+":pessoais")??"[]");
  selecionarEstudo("ana");
  const texto={assunto:"Tema",frente:"Pergunta",verso:"Resposta"};
  expect(alterarPessoal(undefined,{...texto,frente:" "})).toBe(false);
  expect(alterarPessoal(undefined,texto)).toBe(true);
  const [c]=ler();
  expect(incluirPessoais([],ler())[0].ids).toEqual([c.id]);
  responderCartao(c.id,"bom",t0);
  selecionarEstudo("bia");
  expect(ler()).toEqual([]);
  expect(alterarPessoal(c,null)).toBe(false);
  selecionarEstudo("ana");
  expect(alterarPessoal(c,{...texto,assunto:"Outro"})).toBe(true);
  expect(ler()[0].id).toBe(c.id);
  expect(lerProgresso().cartoes[c.id].r?.tentativas).toBe(1);
  expect(alterarPessoal(c,null)).toBe(false);
  expect(alterarPessoal(ler()[0],null)).toBe(true);
  expect(incluirPessoais([],ler())).toEqual([]);
});

test("agenda de 14 dias inclui hoje, atrasos e erros, sem novos, suspensos nem o 15º dia",()=>{
  responderCartao("c-1","bom",t0-5*DIA);
  responderCartao("c-2","denovo",t0);
  responderCartao("c-3","dificil",t0);
  marcarCartao("c-3",{suspenso:true});
  responderCartao("c-4","facil",t0+3*DIA);
  responderCartao("c-5","facil",t0+4*DIA);
  const dias=quinzena(ids,lerProgresso(),t0);
  expect(dias).toHaveLength(14);
  expect(dias[0]).toEqual({data:"2026-12-22",quantidade:2});
  expect(dias[13]).toEqual({data:"2027-01-04",quantidade:1});
  expect(dias.reduce((n,d)=>n+d.quantidade,0)).toBe(3);
});

test("adiantar respeita o saldo, não repete a resposta de hoje e permite desfazer",()=>{
  mudarLimites(10,1,t0);
  responderCartao("c-1","bom",t0-2*DIA);
  responderCartao("c-2","bom",t0-2*DIA);
  responderCartao("c-3","dificil",t0);
  const antes=lerProgresso();
  const lote=deAmanha(ids,antes,t0);
  expect(lote).toEqual(["c-1","c-2"]);
  expect(montarFila(lote,antes,t0).revisar).toEqual([]);
  expect(montarFila(lote,antes,t0,undefined,true).revisar).toEqual(["c-1"]);
  responderCartao("c-1","denovo",t0);
  expect(montarFila(lote,lerProgresso(),t0,undefined,true)).toMatchObject({aprender:["c-1"],revisar:[]});
  desfazerResposta("c-1",antes.cartoes["c-1"].r,t0+1);
  expect(deAmanha(ids,lerProgresso(),t0)).toEqual(lote);
});

const baralho=(caminho:string,ids:string[])=>({area:"A",subtema:caminho,caminho,cobrado:1,ids});
test("cronograma divide o saldo de novos e não conta o mesmo cartão em dois temas",()=>{
  mudarLimites(3,10,t0);
  responderCartao("c-outro","bom",t0);
  const a=baralho("a",["c-1","c-1"]),b=baralho("b",["c-1","c-2","c-3"]);
  expect(sugestoesDoDia([a,b],lerProgresso(),t0)).toEqual([
    {baralho:a,rever:0,novos:1},{baralho:b,rever:0,novos:1}
  ]);
  responderCartao("c-1","bom",t0);
  responderCartao("c-2","bom",t0);
  expect(sugestoesDoDia([a,b],lerProgresso(),t0)).toEqual([]);
});
test("cronograma prioriza o vencimento mais antigo entre baralhos e mantém os cartões em aprendizado",()=>{
  responderCartao("c-1","bom",t0);
  responderCartao("c-2","dificil",t0);
  const agora=t0+3*DIA;
  responderCartao("c-3","denovo",agora);
  mudarLimites(0,1,agora);
  const a=baralho("a",["c-1","c-3"]),b=baralho("b",["c-2","c-3"]);
  expect(sugestoesDoDia([a,b],lerProgresso(),agora)).toEqual([
    {baralho:b,rever:1,novos:0},{baralho:a,rever:1,novos:0}
  ]);
});

import {expect,test,vi,afterEach} from "vitest";
import {createClient} from "@supabase/supabase-js";
import {unirHistorico,sincronizar,confirmarHistorico,saldoHistorico} from "./sincronia";
import {chaveDados,gravar,lerDados,selecionarEstudo,vigiarConta} from "./historico";
import type {Tentativa} from "./tipos";

const t:Tentativa={id:"tep-1",data:100,modo:"treino",certa:true,resposta:"A",segundos:2};
afterEach(()=>vi.unstubAllGlobals());
test("une os dois aparelhos por questão e instante sem repetir tentativas",()=>{
  const b={...t,data:200};
  expect(unirHistorico([b],[t,b])).toEqual([t,b]);
  expect(()=>unirHistorico([t],[{...t,resposta:"B"}])).toThrow();
  expect(()=>unirHistorico([],[{...t,data:NaN}])).toThrow();
});
test("isola visitantes e contas e conserva o histórico legado depois de sair",()=>{
  const itens=new Map();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k),setItem:(k:string,v:string)=>itens.set(k,v)});
  gravar(chaveDados,{...lerDados(),historico:[t]});
  selecionarEstudo("ana",true);
  expect(lerDados().historico).toEqual([t]);
  selecionarEstudo(null);
  expect(lerDados().historico).toEqual([]);
  selecionarEstudo("bia",true);
  expect(lerDados().historico).toEqual([]);
  selecionarEstudo("ana");
  expect(lerDados().historico).toEqual([t]);
});
test("um login novo não absorve o treino do visitante ao recarregar",()=>{
  const itens=new Map();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k),setItem:(k:string,v:string)=>itens.set(k,v)});
  selecionarEstudo(null);
  gravar(chaveDados,{...lerDados(),historico:[t]});
  selecionarEstudo("nova");
  selecionarEstudo("nova",true);
  expect(lerDados().historico).toEqual([]);
  selecionarEstudo(null);
  expect(lerDados().historico).toEqual([t]);
});
test("refaz a união após conflito sem publicar notas locais ou apagar a cópia remota",async()=>{
  const itens=new Map();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k),setItem:(k:string,v:string)=>itens.set(k,v)});
  gravar(chaveDados,{...lerDados(),historico:[t],notas:{a:"local"}});
  let envios=0;
  const cliente=createClient("https://exemplo.invalid","teste",{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(_,init)=>{
      if(init?.method==="PATCH"){
        const corpo=JSON.parse(String(init.body));
        expect(corpo.dados.notas).toEqual({b:"remota"});
        expect(corpo.dados.historico).toHaveLength(2+envios);
        return Response.json(envios++ ? [{versao:corpo.versao}] : []);
      }
      const historico=[{...t,data:200},...(envios?[{...t,data:300}]:[])];
      return Response.json([{versao:crypto.randomUUID(),dados:{aplicativo:"Ped Questões",versao:1,historico,notas:{b:"remota"}}}]);
    }}});
  await sincronizar(cliente,"ana",()=>true);
  expect(envios).toBe(2);
  expect(saldoHistorico("ana",lerDados().historico).pendentes).toBe(0);
  expect(lerDados().historico).toHaveLength(3);
  expect(lerDados().notas).toEqual({a:"local"});
});
test("recibo distingue tentativas offline, duplicatas e troca de usuário",()=>{
  const itens=new Map();
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k),setItem:(k:string,v:string)=>itens.set(k,v)});
  const segundo={...t,data:200};
  const fila=[t,segundo,segundo,{...t,data:300},{...t,data:400}];
  confirmarHistorico("ana",[t]);
  expect(saldoHistorico("ana",fila)).toEqual({em:expect.any(Number),pendentes:3});
  expect(saldoHistorico("bia",fila)).toEqual({em:null,pendentes:4});
  confirmarHistorico("ana",fila);
  expect(saldoHistorico("ana",fila).pendentes).toBe(0);
});

test("prévia da conta vence ao trocar de pessoa ou sair e voltar",()=>{
  const itens=new Map();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k),setItem:(k:string,v:string)=>itens.set(k,v)});
  selecionarEstudo("ana");
  const vigente=vigiarConta("ana");
  expect(vigiarConta("bia")()).toBe(false);
  selecionarEstudo("ana");
  expect(vigente()).toBe(true);
  selecionarEstudo(null);
  selecionarEstudo("ana");
  expect(vigente()).toBe(false);
  const nova=vigiarConta("ana");
  selecionarEstudo("bia");
  expect(nova()).toBe(false);
  selecionarEstudo(null);
});

test("contagens iguais com duplicatas não confirmam histórico incompleto",async()=>{
  const itens=new Map();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>itens.get(k),setItem:(k:string,v:string)=>itens.set(k,v)});
  const outra={...t,data:200};
  gravar(chaveDados,{...lerDados(),historico:[t,t]});
  let remoto=[outra,outra];
  let envios=0;
  const cliente=createClient("https://exemplo.invalid","teste",{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(_,init)=>{
      if(init?.method==="PATCH"){
        const corpo=JSON.parse(String(init.body));
        remoto=corpo.dados.historico;
        envios++;
        return Response.json([{versao:corpo.versao}]);
      }
      return Response.json([{versao:crypto.randomUUID(),dados:{aplicativo:"Ped Questões",versao:1,historico:remoto}}]);
    }}
  });
  await sincronizar(cliente,"ana",()=>true);
  expect(remoto).toEqual([t,outra]);
  expect(lerDados().historico).toEqual(remoto);
  expect(saldoHistorico("ana",remoto).pendentes).toBe(0);
  await sincronizar(cliente,"ana",()=>true);
  expect(envios).toBe(1);
});

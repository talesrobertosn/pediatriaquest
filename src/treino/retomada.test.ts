import {afterEach,expect,it,vi} from "vitest";
import {createClient} from "@supabase/supabase-js";
import {chaveDados,chaveSessao,chaveSessoes,gravar,ler,lerDados,rodadas,selecionarEstudo} from "./historico";
import {marcarRetomada,compararRetomada} from "./retomada";
import {sincronizar} from "./sincronia";

afterEach(()=>{selecionarEstudo(null);vi.unstubAllGlobals()});
it("retoma entre aparelhos, preserva histórico e não mistura contas",async()=>{
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  const pc=new Map(),celular=new Map();
  const abrir=(mem:Map<string,string>,nome="ana")=>{
    vi.stubGlobal("localStorage",{getItem:(k:string)=>mem.get(k),setItem:(k:string,v:string)=>mem.set(k,v)});
    selecionarEstudo(nome);
  };
  let banco:any=null;
  const cliente=createClient("https://exemplo.invalid","teste",{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(_,init)=>{
      if(init?.method==="POST"||init?.method==="PATCH"){
        banco=JSON.parse(String(init.body));
        return Response.json([{versao:banco.versao}]);
      }
      return Response.json(banco?[banco]:[]);
    }}});
  const sync=()=>sincronizar(cliente,"ana",()=>true);
  abrir(pc);
  const chave=crypto.randomUUID(),ids=["tep-2019:1","tep-2019:2"];
  const estado={pos:1,assinatura:"treino:"+ids.join("|"),itens:{[ids[0]]:{valor:"B",enviada:true}},inicio:1,decorrido:52,limite:0,fim:false,pausada:false};
  gravar(chaveSessoes,[{chave,ids,titulo:"Treino",inicio:1,modo:"treino"}]);
  gravar(chaveSessao(chave),estado);
  gravar(chaveDados,{...lerDados(),historico:[{id:ids[0],resposta:"B",certa:true,segundos:1,data:5,modo:"treino"}]});
  marcarRetomada(chave,estado,"Treino");
  await sync();
  abrir(celular);
  await sync();await sync();
  expect(lerDados().historico).toHaveLength(1);
  expect(rodadas()).toHaveLength(1);
  expect(ler(chaveSessao(chave),null)).toEqual(estado);
  const final={...estado,fim:true};
  gravar(chaveSessao(chave),final);
  vi.spyOn(Date,"now").mockReturnValueOnce(Date.now()+1000);
  marcarRetomada(chave,final,"Treino");
  await sync();
  abrir(pc);await sync();
  expect(ler(chaveSessao(chave),null)).toEqual(final);
  abrir(pc,"bia");compararRetomada("ana",banco.dados.retomada);
  expect(rodadas()).toEqual([]);
  expect(lerDados().historico).toEqual([]);
  expect(ler(chaveSessao(chave),null)).toBeNull();
  vi.restoreAllMocks();
});

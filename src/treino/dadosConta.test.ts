import {beforeEach,afterEach,expect,it,vi} from "vitest";
import type {SupabaseClient} from "@supabase/supabase-js";
import {selecionarEstudo,chaveDados} from "./historico";
import {excluirConta,meusDados} from "./dadosConta";
import {mensagem} from "../paginas/contato";

const banco=new Map<string,string>();
beforeEach(()=>{
  vi.stubGlobal("localStorage",{getItem:(k:string)=>banco.get(k)??null,setItem:(k:string,v:string)=>banco.set(k,v)});
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  selecionarEstudo("ana");
});
afterEach(()=>{selecionarEstudo(null);banco.clear();vi.unstubAllGlobals()});

it("mantém notas divergentes, metas e respostas sem misturar o visitante",async()=>{
  const dados={historico:[{id:"q",resposta:"B"}],notas:{q:"local"},favoritas:["q"]};
  banco.set(chaveDados,JSON.stringify(dados));
  banco.set("ped:estudo:v1",JSON.stringify({...dados,notas:{q:"visitante"}}));
  banco.set("ped:ritmo:semana:"+chaveDados,"25");
  banco.set("ped:ritmo:v1",'{"novas":15}');
  const eq=vi.fn(()=>({maybeSingle:async()=>({data:{dados:{...dados,notas:{q:"nuvem"}}}})}));
  const cliente={from:()=>({select:()=>({eq})})} as unknown as SupabaseClient;
  const copia=await meusDados(cliente,"ana");
  expect(eq).toHaveBeenCalledWith("usuario","ana");
  expect(copia.navegador).toEqual({respostas:dados.historico,anotacoes:dados.notas,favoritas:["q"],metas:{semanal:25,cronograma:{novas:15}}});
  expect(copia.conta?.anotacoes).toEqual({q:"nuvem"});
  const pendente=meusDados(cliente,"ana");
  selecionarEstudo("bia");
  await expect(pendente).rejects.toThrow();
});

it("só solicita exclusão com a confirmação exata e o titular atual",async()=>{
  const rpc=vi.fn().mockResolvedValueOnce({error:{code:"PGRST202"}}).mockResolvedValueOnce({data:true}).mockResolvedValueOnce({data:false});
  const cliente={rpc} as unknown as SupabaseClient;
  await expect(excluirConta(cliente,"bia","EXCLUIR")).rejects.toThrow();
  await expect(excluirConta(cliente,"ana","excluir")).rejects.toThrow();
  expect(rpc).not.toHaveBeenCalled();
  expect(await excluirConta(cliente,"ana","EXCLUIR")).toBe("indisponivel");
  expect(await excluirConta(cliente,"ana","EXCLUIR")).toBe("excluida");
  await expect(excluirConta(cliente,"ana","EXCLUIR")).rejects.toThrow();
});

it("prepara e-mail com destinatário fixo, acentos e quebras de linha",()=>{
  expect(mensagem("  ","Oi")).toBeNull();
  expect(mensagem("A&B\nbcc=x","Olá?\n#2")).toBe("mailto:contato@pedquestoes.com.br?subject=A%26B%20bcc%3Dx&body=Ol%C3%A1%3F%0D%0A%232");
});

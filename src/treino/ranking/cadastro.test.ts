import {afterEach,expect,it,vi} from "vitest";
import type {SupabaseClient,User} from "@supabase/supabase-js";
import {iniciarRanking,novaPeloGoogle} from "./cadastro";
const usuario=(regra?:string)=>({id:"teste",created_at:new Date().toISOString(),app_metadata:{provider:"google"},
  user_metadata:{nome:"Ana Maria",ped_ranking_inicio:regra}} as User);
afterEach(()=>vi.unstubAllGlobals());
it("só vale a escolha do Google para uma conta criada neste fluxo",()=>{
  const quando=Date.now();
  expect(novaPeloGoogle(usuario(),quando)).toBe(true);
  expect(novaPeloGoogle(usuario(),0)).toBe(false);
  expect(novaPeloGoogle({...usuario(),created_at:new Date(quando-60000).toISOString()},quando)).toBe(false);
});
it("não inscreve contas anteriores, saídas ou desmarcadas",async()=>{
  const rpc=vi.fn();
  for(const regra of [undefined,"fora","processado"])
    await iniciarRanking({rpc} as unknown as SupabaseClient,usuario(regra),()=>true);
  expect(rpc).not.toHaveBeenCalled();
});
it("usa o primeiro nome, trata homônimos e não repete a adesão",async()=>{
  vi.stubGlobal("window",new EventTarget());
  const u=usuario("pendente");
  const rpc=vi.fn().mockResolvedValueOnce({data:{voce:{apelido:null}}}).mockResolvedValueOnce({error:{code:"23505"}}).mockResolvedValueOnce({});
  const c={rpc,auth:{updateUser:async({data}:any)=>{Object.assign(u.user_metadata,data);return {}}}} as unknown as SupabaseClient;
  await iniciarRanking(c,u,()=>true);
  await iniciarRanking(c,u,()=>true);
  expect(rpc).toHaveBeenCalledTimes(3);
  expect(rpc.mock.calls[1][1].apelido).toBe("Ana");
  expect(rpc.mock.calls[2][1].apelido).toMatch(/^Ana [0-9]{3}$/);
});

import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {vigiarAcesso,type Acesso,type Porteiro} from "./acesso";

const bom={cadastros:3,recentes:2,copias:1,atualizado:"2026-12-23T12:00:00Z"};
type Resposta=Awaited<ReturnType<Porteiro["rpc"]>>;
function montar(){
  let avisar:(e:string,s:{user:{id:string}}|null)=>void=()=>{};
  const vistos:Acesso[]=[],rpc=vi.fn<(f:string)=>Promise<Resposta>>(async()=>({data:bom,error:null})),sair=vi.fn();
  const vigia=vigiarAcesso({auth:{onAuthStateChange:a=>{avisar=a;return {data:{subscription:{unsubscribe:sair}}}}},rpc},a=>vistos.push(a));
  return {vistos,rpc,sair,vigia,estados:()=>vistos.map(v=>v.estado),entrar:(id:string|null)=>avisar("x",id?{user:{id}}:null)};
}
beforeEach(()=>{vi.useFakeTimers()});
afterEach(()=>{vi.useRealTimers()});

test("Nada abre antes de o servidor confirmar",async()=>{
  const m=montar();
  m.entrar("a");
  expect(m.estados()).toEqual(["carregando"]);
  expect(m.rpc).not.toHaveBeenCalled();
  await vi.runAllTimersAsync();
  expect(m.rpc).toHaveBeenCalledWith("ped_painel");
  expect(m.vistos.at(-1)).toEqual({estado:"aberto",dados:bom});
});
test("Sem sessão ou com 42501, acesso restrito",async()=>{
  const m=montar();
  m.entrar(null);
  expect(m.estados()).toEqual(["restrito"]);
  m.rpc.mockResolvedValue({data:null,error:{code:"42501"}});
  m.entrar("a");await vi.runAllTimersAsync();
  expect(m.estados()).toEqual(["restrito","carregando","restrito"]);
});
test("Resposta fora do formato não abre o painel",async()=>{
  const m=montar();
  m.rpc.mockResolvedValue({data:{cadastros:1},error:null});
  m.entrar("a");await vi.runAllTimersAsync();
  expect(m.estados()).toEqual(["carregando","indisponivel"]);
});
test("Renovar o login da mesma conta nunca fecha o painel, nem se a rede cair",async()=>{
  const m=montar();
  m.entrar("a");await vi.runAllTimersAsync();
  m.vistos.length=0;
  m.entrar("a");await vi.runAllTimersAsync();
  m.rpc.mockRejectedValue(Error("rede"));
  m.entrar("a");await vi.runAllTimersAsync();
  expect(m.estados()).toEqual(["aberto"]);
  expect(await m.vigia.conferir()).toBe(false);
  expect(m.estados()).toEqual(["aberto"]);
});
test("Trocar de conta fecha na hora, e perder a permissão fecha o que estava aberto",async()=>{
  const m=montar();
  m.entrar("a");await vi.runAllTimersAsync();
  m.entrar("b");
  expect(m.vistos.at(-1)).toEqual({estado:"carregando"});
  await vi.runAllTimersAsync();
  m.rpc.mockResolvedValue({data:null,error:{code:"42501"}});
  expect(await m.vigia.conferir()).toBe(false);
  expect(m.vistos.at(-1)).toEqual({estado:"restrito"});
});
test("Resposta atrasada de uma conta não abre o painel para outra",async()=>{
  const m=montar();
  let soltar:(r:Resposta)=>void=()=>{};
  m.rpc.mockImplementationOnce(()=>new Promise(r=>{soltar=r}));
  m.entrar("a");await vi.advanceTimersByTimeAsync(1);
  m.entrar(null);
  soltar({data:bom,error:null});await vi.runAllTimersAsync();
  expect(m.estados()).toEqual(["carregando","restrito"]);
  m.vigia.encerrar();
  expect(m.sair).toHaveBeenCalled();
});

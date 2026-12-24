import {beforeEach,expect,test,vi} from "vitest";

/* O servidor é simulado: conta as chaves novas até a cota, como o contrato de ped_autorizar pede. */
const guardado=new Map<string,string>();
vi.stubGlobal("localStorage",{getItem:(k:string)=>guardado.get(k)??null,setItem:(k:string,v:string)=>{guardado.set(k,v)},removeItem:(k:string)=>{guardado.delete(k)},key:()=>null,length:0});
let conta:string|null="u-1",assinante=false,ativo=true,falha:unknown=null,gastas:string[]=[],chamadas:string[]=[];
const saldo=()=>({limite:20,usadas:gastas.length,libera_em:gastas.length?new Date(Date.now()+36e5).toISOString():null});
vi.mock("./imagens",()=>({contaPed:()=>({url:"https://x.supabase.co",chave:"k"})}));
vi.mock("./historico",()=>({contaDoEstudo:()=>conta}));
vi.mock("./PainelConta",()=>({iniciar:()=>({rpc:async(nome:string,corpo?:{itens:{chave:string}[]})=>{
  chamadas.push(nome);
  if(falha) return {data:null,error:falha};
  if(nome==="ped_meu_acesso") return {error:null,data:{limite_ativo:ativo,assinante,ate:null,questoes:saldo(),flashcards:saldo()}};
  const permitidas=corpo!.itens.map(i=>i.chave).filter(c=>gastas.includes(c)||gastas.length<20&&!!gastas.push(c));
  return {error:null,data:{permitidas,...saldo()}};
}})}));
async function abrir(ligado=true){
  vi.resetModules();vi.stubEnv("VITE_LIMITES_HABILITADOS",ligado?"true":"");
  const situacao=await import("./situacaoConta"),cota=await import("./cota");
  situacao.refletirConta(true);
  await vi.waitFor(()=>{if(cota.acessoCompleto()===null) throw 0});
  return {...cota,...situacao};
}
const itens=(n:number,de=0)=>Array.from({length:n},(_,i)=>({chave:"c"+(de+i),id:"q"+(de+i)}));
beforeEach(()=>{conta="u-1";assinante=false;ativo=true;falha=null;gastas=[];chamadas=[];guardado.clear()});

test("desligado, nada é perguntado e tudo abre",async()=>{
  const c=await abrir(false);
  expect(c.acessoCompleto()).toBe(true);
  expect((await c.autorizar("questao",itens(300)))!.size).toBe(300);
  expect(chamadas).toEqual([]);
});
test("a conta grátis passa até a cota, e repetir não gasta",async()=>{
  const c=await abrir();
  expect(c.acessoCompleto()).toBe(false);
  expect((await c.autorizar("questao",itens(19)))!.size).toBe(19);
  expect((await c.autorizar("questao",itens(19)))!.size).toBe(19);
  expect([...(await c.autorizar("questao",itens(3,19)))!]).toEqual(["c19"]);
});
test("quem assina e o limite desligado no servidor não gastam nem consultam por questão",async()=>{
  for(const preparar of [()=>{assinante=true},()=>{assinante=false;ativo=false}]){
    preparar();chamadas=[];guardado.clear();
    const c=await abrir();
    expect(c.acessoCompleto()).toBe(true);
    expect((await c.autorizar("questao",itens(2)))!.size).toBe(2);
    expect(chamadas).toEqual(["ped_meu_acesso"]);
  }
});
test("falha de rede não autoriza nem vira cota esgotada",async()=>{
  const c=await abrir();
  falha={message:"Failed to fetch"};
  expect(await c.autorizar("questao",itens(1))).toBeNull();
  expect(gastas).toEqual([]);
});
test("servidor sem a regra: o site fica aberto",async()=>{
  falha={code:"PGRST202"};
  const c=await abrir();
  expect(c.acessoCompleto()).toBe(true);
});
test("quem assina continua aberto quando a rede cai na visita seguinte",async()=>{
  assinante=true;await abrir();
  falha={message:"Failed to fetch"};
  expect((await abrir()).acessoCompleto()).toBe(true);
});
test("ao trocar de conta, o acesso da anterior não vale",async()=>{
  assinante=true;
  const c=await abrir();
  c.refletirConta(false);conta="u-2";assinante=false;c.refletirConta(true);
  expect(c.acessoCompleto()).toBeNull();
  await vi.waitFor(()=>expect(c.acessoCompleto()).toBe(false));
});
test("leitura do servidor, saldo e chaves",async()=>{
  const c=await abrir();
  expect(c.lerAcesso({limite_ativo:true,assinante:false})).toBeNull();
  expect(c.restantes({limite:20,usadas:20,libera:new Date(Date.now()-1).toISOString()})).toBe(20);
  expect(c.restantes({limite:20,usadas:25,libera:new Date(Date.now()+9e4).toISOString()})).toBe(0);
  const chaves=Array.from({length:5000},(_,i)=>c.chaveDe("u-1|questao|tep-"+i+"|s"));
  expect(new Set(chaves).size).toBe(5000);
  expect(chaves.every(k=>/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/.test(k))).toBe(true);
  expect(c.quandoVolta("2026-12-24T02:30:00Z",Date.parse("2026-12-23T12:00:00Z"))).toBe("hoje às 23:30");
  expect(c.quandoVolta("2026-12-24T12:05:00Z",Date.parse("2026-12-23T13:00:00Z"))).toBe("amanhã às 09:05");
});

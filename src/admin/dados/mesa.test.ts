import {expect,it,vi} from "vitest";
import {criarMesa} from "./usarFonte";

const rpc=vi.hoisted(()=>vi.fn());
vi.mock("../questoes/administrador",()=>({cliente:async()=>({rpc})}));
const novo={estado:"pronto",dados:[]} as const;
const resposta={data:[],error:null};
function atrasar(){
  let concluir!:(r:unknown)=>void;
  rpc.mockReturnValueOnce(new Promise(resolve=>{concluir=resolve}));
  return concluir;
}

it.each([resposta,{data:null,error:{code:"rede"}}])("preserva a gravação após uma leitura atrasada %j",async r=>{
  const mesa=criarMesa(1,vi.fn()),avisar=vi.fn(),fim=atrasar();
  mesa.ouvir("pessoas",avisar);
  const antiga=mesa.ler("pessoas");
  mesa.trocar("pessoas",novo);
  fim(r);
  await antiga;
  expect(avisar).toHaveBeenCalledTimes(1);
  expect(await mesa.ler("pessoas")).toBe(novo);
});

it("só publica a releitura mais recente e respeita a saída da tela",async()=>{
  const mesa=criarMesa(1,vi.fn()),avisar=vi.fn();
  mesa.trocar("pessoas",novo);
  const sair=mesa.ouvir("pessoas",avisar);
  sair();
  const fim=atrasar(),primeira=mesa.reler("pessoas");
  rpc.mockResolvedValueOnce(resposta);
  expect(await mesa.reler("pessoas")).toBe(true);
  fim({error:{code:"rede"}});
  expect(await primeira).toBe(false);
  expect(await mesa.ler("pessoas")).toEqual(novo);
  expect(avisar).not.toHaveBeenCalled();
});

it("reconfere permissão até em resposta atrasada e tenta novamente após falha",async()=>{
  const conferir=vi.fn(),mesa=criarMesa(1,conferir),fim=atrasar();
  const anterior=mesa.reler("pessoas");
  mesa.trocar("pessoas",novo);
  fim({error:{code:"42501"}});
  await anterior;
  expect(conferir).toHaveBeenCalledTimes(1);
  rpc.mockRejectedValueOnce(Error());
  expect(await mesa.reler("pessoas")).toBe(false);
  rpc.mockResolvedValueOnce(resposta);
  expect(await mesa.ler("pessoas")).toEqual(novo);
});

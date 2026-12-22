import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {CHAVE_VOLTAR,escolhaTrazida,esquecerEscolha,guardarVoltar,rotaVoltar,tomarVoltar} from "./passagem";

const banco=new Map<string,string>();
beforeEach(()=>{
  banco.clear();esquecerEscolha();
  vi.stubGlobal("localStorage",{getItem:(k:string)=>banco.get(k)??null,setItem:(k:string,v:string)=>banco.set(k,v),removeItem:(k:string)=>banco.delete(k)});
});
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()});

test("só aceita rota interna, fora da capa e da conta",()=>{
  for(const ruim of [null,"","/","//exemplo.test","/\\exemplo.test","https://exemplo.test","/conta","/conta/criar","/conta?x=1",3]) expect(rotaVoltar(ruim)).toBeNull();
  for(const boa of ["/treinar","/questao/tep-2010:12","/revisao"]) expect(rotaVoltar(boa)).toBe(boa);
});
test("o destino vale uma vez e traz o treino pedido e a alternativa marcada",()=>{
  guardarVoltar({rota:"/questao/tep-2010:12",escolha:{id:"tep-2010:12",valor:"C"},rodada:{ids:["a"],modo:"treino",titulo:"T"}});
  expect(tomarVoltar()).toEqual({rota:"/questao/tep-2010:12",rodada:{ids:["a"],modo:"treino",titulo:"T"}});
  expect(escolhaTrazida()).toEqual({id:"tep-2010:12",valor:"C"});
  expect(tomarVoltar()).toBeNull();
});
test("vence em 24 horas e não quebra com conteúdo estranho",()=>{
  vi.useFakeTimers();
  guardarVoltar({rota:"/treinar"});
  vi.advanceTimersByTime(24*3600*1000);
  expect(tomarVoltar()).toBeNull();
  banco.set(CHAVE_VOLTAR,"{quebrado");
  expect(tomarVoltar()).toBeNull();
  guardarVoltar({rota:"/treinar"});guardarVoltar(null);
  expect(tomarVoltar()).toBeNull();
});
test("quem só estava lendo volta à questão, e o simulado volta com o tempo escolhido",()=>{
  guardarVoltar({rota:"/treinar",rodada:{ids:["a","b"],modo:"simulado",titulo:"T",minutos:40},escolha:{id:"b",valor:""}});
  expect(tomarVoltar()).toEqual({rota:"/treinar",rodada:{ids:["a","b"],modo:"simulado",titulo:"T",minutos:40}});
  expect(escolhaTrazida()).toEqual({id:"b",valor:""});
});

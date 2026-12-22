import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {arrumarNome,escolherNome,nomePendente,primeiroNome} from "./nome";

const banco=new Map<string,string>();
beforeEach(()=>{banco.clear();vi.stubGlobal("localStorage",{getItem:(k:string)=>banco.get(k)??null})});
afterEach(()=>vi.unstubAllGlobals());

test("primeiro nome só quando parece nome",()=>{
  expect(primeiroNome("  tales roberto")).toBe("Tales");
  expect(primeiroNome("ANA MARIA")).toBe("Ana");
  expect(primeiroNome("D'Ávila")).toBe("D'Ávila");
  for(const ruim of ["ana@exemplo.test","aluno2020","x","_a",null,undefined,7]) expect(primeiroNome(ruim)).toBe("");
  expect(arrumarNome("  Ana   Clara ")).toBe("Ana Clara");
});
test("o cadastro vale mais que o Google e que a ficha do aparelho",()=>{
  expect(escolherNome({nome:"Ana",full_name:"Bia Souza"},"Caio")).toBe("Ana");
  expect(escolherNome({full_name:"Bia Souza"},"Caio")).toBe("Bia");
  expect(escolherNome({nome:"  "},"Caio")).toBe("Caio");
  expect(escolherNome({},"")).toBe("");
});
test("pede o nome só a quem não tem e não pulou",()=>{
  expect(nomePendente("u",{})).toBe(true);
  expect(nomePendente("u",{nome:" "})).toBe(true);
  for(const m of [{nome:"Ana"},{full_name:"Ana B"},{name:"Ana"},{perfil_pulados:["nome"]}]) expect(nomePendente("u",m)).toBe(false);
  banco.set("ped:nome-pulado:u","true");
  expect(nomePendente("u",{})).toBe(false);
  expect(nomePendente("v",{})).toBe(true);
});

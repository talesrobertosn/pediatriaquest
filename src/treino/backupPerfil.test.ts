import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {importar} from "./Backup";
import {chavePerfil,ETAPAS,PROVAS} from "./minha/perfil";
import {chaveConquistas} from "./conquistas/album";
import {exportarPerfil,validarPerfil,salvarPerfil,mesclarPerfil,unirPerfil} from "./backupPerfil";

const perfil={nome:"Luna",etapa:ETAPAS[1],prova:PROVAS[0]};
const conquistas={ganhas:{1:0,3:42},pendentes:[3],avisos:true};
const arquivo=(pessoal?:unknown)=>JSON.stringify({aplicativo:"Ped Questões",versao:1,historico:[],notas:{},favoritas:[],pessoal});
const dados=new Map<string,string>();
beforeEach(()=>{
  dados.clear();
  vi.stubGlobal("localStorage",{getItem:(k:string)=>dados.get(k)??null,
    setItem:(k:string,v:string)=>dados.set(k,v),removeItem:(k:string)=>dados.delete(k)});
});
afterEach(()=>vi.unstubAllGlobals());

test("arquivo antigo continua válido e não apaga os dados atuais",()=>{
  expect(importar(arquivo(),new Map())).toEqual({historico:[],favoritas:[],notas:{}});
  expect(salvarPerfil({perfil,conquistas})).toBe(true);
  expect(mesclarPerfil(validarPerfil(undefined))).toBe(true);
  expect(exportarPerfil()).toEqual({perfil,conquistas});
});
test("preserva os formatos gravados e exclui informações de outras chaves",()=>{
  dados.set("nao-exportar","privado");
  expect(salvarPerfil({perfil,conquistas})).toBe(true);
  expect(JSON.parse(dados.get(chavePerfil)!)).toEqual(perfil);
  expect(JSON.parse(dados.get(chaveConquistas)!)).toEqual(conquistas);
  const arquivoSalvo=arquivo(exportarPerfil());
  expect(JSON.parse(arquivoSalvo).pessoal).toEqual({perfil,conquistas});
  expect(importar(arquivoSalvo,new Map()).historico).toEqual([]);
});
test("mesclar completa apenas campos vazios, preserva avisos lidos e usa a primeira data conhecida",()=>{
  const local={perfil:{...perfil,etapa:""},conquistas};
  const remoto={perfil:{...perfil,nome:"Sol"},conquistas:{ganhas:{1:7,3:50,4:100},pendentes:[1,4],avisos:true}};
  const novo=unirPerfil(local,remoto);
  expect(novo).toEqual({perfil,conquistas:{ganhas:{1:7,3:42,4:100},pendentes:[3,4],avisos:true}});
  expect(unirPerfil(novo,remoto)).toEqual(novo);
  expect(unirPerfil({conquistas:{ganhas:{},avisos:false,pendentes:[]}},remoto).conquistas)
    .toMatchObject({avisos:false,pendentes:[]});
});
test.each([null,[],{perfil:null},{perfil:{...perfil,etapa:"abacaxi"}},{perfil:{...perfil,nome:"x".repeat(41)}},
  {perfil:{...perfil,extra:1}},{conquistas:{...conquistas,ganhas:{"03":1}}},
  {conquistas:{...conquistas,ganhas:{3:-1}}},{conquistas:{...conquistas,ganhas:{3:2,999:3}}},
  {conquistas:{...conquistas,pendentes:[3,3]}},{conquistas:{...conquistas,pendentes:[2]}},
  {conquistas:{...conquistas,avisos:"sim"}}])("rejeita arquivo inválido antes de gravar %#",p=>{
  expect(()=>importar(arquivo(p),new Map())).toThrow();
  expect(dados.size).toBe(0);
});
test("restaura o valor original se a gravação da segunda chave falhar",()=>{
  salvarPerfil({perfil});
  vi.spyOn(localStorage,"setItem").mockImplementation((k,v)=>{
    if(k===chaveConquistas)throw Error("Sem espaço");
    dados.set(k,v);
  });
  expect(salvarPerfil({perfil:{...perfil,nome:"Sol"},conquistas})).toBe(false);
  expect(exportarPerfil()).toEqual({perfil});
});
test("dados locais ilegíveis não são substituídos silenciosamente",()=>{
  dados.set(chavePerfil,"{");
  expect(mesclarPerfil({perfil})).toBe(false);
  expect(dados.get(chavePerfil)).toBe("{");
});

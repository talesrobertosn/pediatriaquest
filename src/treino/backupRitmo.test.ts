import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {chaveRitmo,normalizar} from "./ritmo";
import {descreverRitmo,exportarRitmo,prepararRitmo,unirRitmo,validarRitmo} from "./backupRitmo";

const plano=normalizar({minutos:30,folgas:[0,6],teto:null,dataProva:"2027-06-10"});
const data={dataProva:"2027-06-11"};
let salvo:string|null;
beforeEach(()=>{
  salvo=null;
  vi.stubGlobal("localStorage",{
    getItem:(k:string)=>k===chaveRitmo?salvo:null,
    setItem:(k:string,v:string)=>{expect(k).toBe(chaveRitmo);salvo=v}
  });
});
afterEach(()=>vi.unstubAllGlobals());

test("arquivo anterior sem ritmo não cria plano",()=>{
  expect(prepararRitmo(undefined)).toBeUndefined();
  expect(exportarRitmo()).toBeUndefined();
});
test("mantém só a data sem ativar cronograma, depois completa com o plano sem perder a data",()=>{
  expect(unirRitmo(prepararRitmo(data)!)).toBe(true);
  expect(exportarRitmo()).toEqual(data);
  const previa=prepararRitmo(plano)!;
  expect(previa.conflito).toBe(true);
  expect(unirRitmo(previa)).toBe(true);
  expect(exportarRitmo()).toEqual({...plano,...data});
  expect(descreverRitmo(plano)).toContain("dom, sáb");
});
test("escolha explícita troca só a data recebida",()=>{
  salvo=JSON.stringify(plano);
  expect(unirRitmo(prepararRitmo(data)!,true)).toBe(true);
  expect(exportarRitmo()).toEqual({...plano,...data});
});
test("não sobrescreve edição feita após prévia",()=>{
  const previa=prepararRitmo(plano)!;
  salvo=JSON.stringify(data);
  expect(unirRitmo(previa,true)).toBe(false);
  expect(exportarRitmo()).toEqual(data);
});
test("o teto local anterior prevalece mesmo quando o arquivo é moderno",()=>{
  salvo=JSON.stringify({limite:5,folgas:[]});
  const previa=prepararRitmo({...plano,folgas:[]})!;
  expect(previa.conflito).toBe(true);
  expect(unirRitmo(previa)).toBe(true);
  expect(exportarRitmo()).toEqual({...plano,folgas:[],teto:5,limite:5});
});
test("preserva limite de formato anterior",()=>{
  expect(validarRitmo({limite:100,folgas:[]})).toEqual({limite:100,folgas:[]});
});
test("recusa dados estranhos, dias impossíveis e valores fora do formulário",()=>{
  for(const v of [null,[],{},{"tema":"azul"},{dataProva:"2027-02-29"},{folgas:[1,1]},{folgas:[7]},{minutos:25},{...plano,limite:999},JSON.parse('{"__proto__":{}}')]){
    expect(()=>validarRitmo(v)).toThrow();
  }
});

test.each(["retomadaEm","modo"])("preserva a escolha de ritmo sem misturar %s de outra versão",campo=>{
  const regular={teto:15,folgas:[]};
  const especial={...regular,[campo]:campo==="modo"?"leve":"2027-02-01"};
  for(const [local,arquivo] of [[regular,especial],[especial,regular]]){
    salvo=JSON.stringify(local);
    const previa=prepararRitmo(arquivo)!;
    expect(previa.conflito).toBe(true);
    expect(unirRitmo(previa)).toBe(true);
    expect(exportarRitmo()).toEqual(local);
    expect(unirRitmo(prepararRitmo(arquivo)!,true)).toBe(true);
    expect(exportarRitmo()).toEqual(arquivo);
    expect(descreverRitmo(especial)).not.toBe(descreverRitmo(regular));
  }
  salvo=JSON.stringify(especial);
  expect(unirRitmo(prepararRitmo(data)!,true)).toBe(true);
  expect(exportarRitmo()).toEqual({...especial,...data});
});

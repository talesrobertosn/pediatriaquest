import {expect,test} from "vitest";
import {combinarNotas,compararNotas,unirNotas} from "./notasCopia";

const local={a:"Texto local",b:"Rever",c:"Igual",d:"Só aqui"};
const arquivo={a:"Importada",b:"Salvar",c:"Igual",e:"Só lá"};
const previa=compararNotas(local,arquivo);

test("aplica a escolha por questão sem perder notas exclusivas",()=>{
  expect(previa.conflitos).toEqual(["a","b"]);
  expect(unirNotas(previa,local,{a:"arquivo",b:"local"})).toEqual({...local,a:"Importada",e:"Só lá"});
});
test("reimportar não repete os textos já reunidos",()=>{
  const unidas=unirNotas(previa,local,{});
  expect(unidas.a).toBe("Texto local\n\n•••\n\nImportada");
  expect(unirNotas(compararNotas(unidas,arquivo),unidas,{})).toEqual(unidas);
});
test("interrompe a união se mudou uma nota comparada e preserva edições independentes",()=>{
  expect(()=>unirNotas(previa,{...local,b:"Alterada"},{})).toThrow();
  expect(()=>unirNotas(previa,{...local,e:"Criada"},{})).toThrow();
  expect(unirNotas(previa,{...local,d:"Alterada"},{}).d).toBe("Alterada");
  expect(local.a).toBe("Texto local");
});

test("duas cópias já mescladas preservam os trechos comuns uma vez",()=>{
  const primeira=combinarNotas("A","B"),segunda=combinarNotas("B","C");
  const resultado=combinarNotas(primeira,segunda);
  expect(resultado).toBe(combinarNotas(primeira,"C"));
  expect(combinarNotas(resultado,segunda)).toBe(resultado);
});

import {expect,test} from "vitest";
import {historico,publicado,situacao,preparar,valido,vazio,type Rascunho} from "./avisos";

const a:Rascunho={...vazio,texto:" Ver cronograma ",destino:"#/cronograma",rotulo:"Abrir"};
test("prepara apenas os campos do aviso e duração no servidor",()=>{
  expect(preparar(a)).toEqual({mensagem:"Ver cronograma",cor:"destaque",link:"#/cronograma",legenda:"Abrir",dias:7});
  expect(preparar({...a,duracao:"sem"}).dias).toBeNull();
  expect(preparar({...vazio,texto:"Sem link"}).legenda).toBeNull();
});
test("rejeita mensagens vazias, links externos e ações sem rótulo",()=>{
  for(const valores of [{texto:"  x "},{texto:"a".repeat(241)},{texto:"linha\nquebrada"},{destino:"https://example.invalid"},
    {destino:"#/admin"},{destino:null},{destino:"__proto__"},{rotulo:" "},{rotulo:null},{tom:"outro"}]){
    expect(valido({...a,...valores} as Rascunho)).toBe(false);
  }
  expect(()=>preparar({...a,duracao:"2"} as unknown as Rascunho)).toThrow();
});

const registro={...a,id:crypto.randomUUID(),criado:"2026-11-01T00:00:00Z",fim:"2026-11-02T00:00:00Z",retirado:null};
test("faixa e histórico recusam links externos e datas inválidas",()=>{
  expect(historico([registro])).toBe(true);
  expect(historico([{...registro,criado:null}])).toBe(false);
  for(const v of [null,{}, {...registro,tom:["alerta"]},{...registro,destino:"https://example.invalid"},{...registro,fim:"ontem"}]){
    expect(publicado(v)).toBe(false);
    expect(historico([v])).toBe(false);
  }
});
test("distingue retirada antecipada de expiração mesmo após substituição",()=>{
  const fim=Date.parse(registro.fim);
  expect(situacao(registro,fim-1)).toBe("No ar");
  expect(situacao(registro,fim)).toBe("Expirado");
  expect(situacao({...registro,retirado:new Date(fim+1).toISOString()},fim+2)).toBe("Expirado");
  expect(situacao({...registro,retirado:new Date(fim-1).toISOString()},fim+2)).toBe("Retirado");
});

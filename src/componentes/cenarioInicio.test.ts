import {expect,it} from "vitest";
import {faixaInicio} from "./cenarioInicio";

it("vira de duas em duas horas nas horas pares de Brasília, inclusive à meia-noite",()=>{
  const meiaNoite=Date.UTC(2026,11,24,3);
  for(let i=-1;i<24;i++){
    const t=meiaNoite+i*7200000;
    const bloco=faixaInicio(t);
    expect(bloco.proxima).toBe(t+7200000);
    expect(faixaInicio(t-1).cenario).not.toBe(bloco.cenario);
    expect(faixaInicio(t+7199999)).toEqual(bloco);
    expect(faixaInicio(t+14400000).cenario).toBe(bloco.cenario);
  }
});

it("permite prévia local sem gravar e ignora valores desconhecidos",()=>{
  expect(faixaInicio(0,"?cenario=observatorio").cenario).toBe("observatorio");
  expect(faixaInicio(0,"?cenario=quarto").cenario).toBe("quarto");
  expect(faixaInicio(0,"?cenario=outra")).toEqual(faixaInicio(0));
});

import {test,expect} from "vitest";
import {unirHistorico} from "./sincronia";

test("resposta preliminar sincronizada não entra no desempenho nem no simulado",async()=>{
  const {origemChave}=await import("./chaves");
  const {eventosDe}=await import("./desempenho/calculos");
  const {confirmar}=await import("./sessao/motor");
  const {montarResultado}=await import("./sessao/calculosDaSessao");
  const q={id:"externa:1",numero:1,gabarito:"B",area:"",tema:"",subtema:"",
    prova:{id:"externa",nome:"Exemplo",ano:2024,tipo:"externa" as const,preliminar:true,total:1,corrigidas:1,fonte:""}};
  const t=confirmar(q,{valor:"B"},"treino",5);
  const volta=unirHistorico([t],[t]);
  expect(volta).toHaveLength(1);
  expect(origemChave(q)).toBe("Gabarito preliminar da banca");
  expect(eventosDe(volta,new Map([[q.id,q]]))[0].correta).toBeNull();
  expect(montarResultado([q],{[q.id]:{valor:"B"}},true).validas).toHaveLength(0);
});

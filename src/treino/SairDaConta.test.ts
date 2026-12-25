import {expect,it} from "vitest";
import {perguntaAoSair} from "./SairDaConta";

it("só pergunta antes de sair quando há resposta que ainda não foi para a conta",()=>{
  expect(perguntaAoSair(0)).toBe("");
  expect(perguntaAoSair(1)).toContain("Uma resposta ainda não foi enviada");
  expect(perguntaAoSair(3)).toContain("3 respostas ainda não foram enviadas");
});

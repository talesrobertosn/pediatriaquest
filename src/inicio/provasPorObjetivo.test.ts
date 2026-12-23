import {expect,it} from "vitest";
import {daConsulta} from "../treino/filtros/consulta";
import {padrao} from "../treino/filtros/motor";
import {DESTINO_TEP} from "./ProvasPorObjetivo";

it("o cartão do TEP abre o TEP pelo endereço, sem depender do último filtro da aba",()=>{
  const pedido=daConsulta(new URLSearchParams(DESTINO_TEP.split("?")[1]));
  expect(pedido).toEqual({...padrao,tipo:"objetiva",chave:true});
  expect(daConsulta(new URLSearchParams(""))).toBeNull();
});

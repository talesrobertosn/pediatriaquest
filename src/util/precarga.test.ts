import {expect,test} from "vitest";
import {alvosDoEndereco} from "./precarga";

test("cada endereço adianta a página e a tela que o App vai abrir",()=>{
  expect(alvosDoEndereco("#/")).toEqual({pagina:"inicio"});
  expect(alvosDoEndereco("#/treinar?tema=asma")).toEqual({pagina:"treinar",tela:"filtros"});
  expect(alvosDoEndereco("#/treinar/tep-2023")).toEqual({pagina:"treinar",tela:"sessao"});
  expect(alvosDoEndereco("#/treinar/historico")).toEqual({pagina:"treinar",tela:undefined});
  expect(alvosDoEndereco("#/calculadoras/curvas")).toEqual({pagina:"calculadora"});
  expect(alvosDoEndereco("#/simulado-nacional")).toEqual({pagina:"nacional"});
  for(const fora of ["#conteudo","https://exemplo.com","#/admin","#/constructor","#/nacional"])expect(alvosDoEndereco(fora)).toBeUndefined();
});

import {test,expect} from "vitest";
import {edicoesTep,frequencia,paraTreino,selecionarEdicoes} from "./frequencia";
import type {Estado} from "./metricas";

function item(ano:number,numero=1,subtema="Asma",certa?:boolean):Estado {
  const id="tep-"+ano+":"+numero;
  const ultima=certa===undefined?undefined:{id,resposta:"A",certa,data:1,segundos:13,modo:"treino" as const};
  return {q:{id,numero,area:"Pediatria",tema:"Respiratório",subtema,gabarito:"A",
    prova:{id:"tep-"+ano,ano,nome:"TEP "+ano,tipo:"objetiva",total:10,corrigidas:10,fonte:""}},
    ultima,ultimaCorrigida:ultima,devida:false,dominada:false,erros:certa===false?1:0};
}
test("A cobertura inclui questões sem tema ou sem chave, a frequência exige os dois",()=>{
  const externa=item(2025);externa.q.prova.tipo="externa";
  const discursiva=item(2023);discursiva.q.prova.tipo="discursiva";
  const outra=item(2010);outra.q.prova.id="outro";
  const semChave=item(2024);semChave.q.gabarito=null;
  const anos=edicoesTep([externa,outra,discursiva,semChave,item(2019),item(2021,1,"Sem subtema")]);
  expect(anos.map(a=>a.ano)).toEqual([2024,2021,2019]);
  expect(frequencia(anos,"",false).total).toHaveLength(1);
  expect(frequencia(selecionarEdicoes(anos,"tep-2024"),"",false).grupos).toHaveLength(0);
});
test("Recência usa as últimas edições classificadas e respeita lacunas",()=>{
  const anos=edicoesTep([item(2023,1,"Sem subtema"),...[2011,2017,2013,2014,2015,2019].map(a=>item(a))]);
  expect(selecionarEdicoes(anos,"5").map(a=>a.ano)).toEqual([2019,2017,2015,2014,2013]);
});
test("Temas homônimos são separados por área e o treino usa a última correção",()=>{
  const outro=item(2018);outro.q.tema="Outra área";
  const anos=edicoesTep([outro,item(2019),item(2019,2,"Asma",false),item(2017,1,"Asma",true)]);
  const {grupos,total,base}=frequencia(anos,"Respiratório",false);
  expect(total.length).toBe(4);
  expect(base.length).toBe(3);
  expect(grupos[0].anos).toHaveLength(2);
  expect(frequencia(anos,"",false).grupos).toHaveLength(2);
  expect(paraTreino(grupos[0],"erros").map(e=>e.q.id)).toEqual(["tep-2019:2"]);
  expect(paraTreino(grupos[0],"novas").map(e=>e.q.id)).toEqual(["tep-2019:1"]);
});

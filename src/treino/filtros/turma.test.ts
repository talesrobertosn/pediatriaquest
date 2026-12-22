import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,test,vi} from "vitest";
import {daConsulta,paraConsulta} from "./consulta";
import {Filtros} from "../Filtros";
import {Resultado} from "../sessao/Resultado";
import {lerTurma,usarMaisErradas} from "../turma";
import type {Questao} from "../tipos";

vi.mock("../turma",async importar=>({...await importar<typeof import("../turma")>(),usarMaisErradas:vi.fn()}));
vi.mock("../../componentes/Turma",()=>({useTurma:()=>({guia:"gigi"})}));
vi.mock("../../componentes/Passeio",()=>({Passeio:()=>null}));
vi.mock("../../rota",()=>({lerConsulta:()=>new URLSearchParams()}));

const dados={historico:[],favoritas:[],notas:{}};
const q:Questao={id:"tep-2019:1",numero:1,gabarito:"A",alternativas:["a","b"],area:"Pediatria",tema:"Neonatologia",subtema:"Icterícia",
  prova:{id:"tep-2019",nome:"TEP 2019",ano:2019,tipo:"objetiva",total:1,corrigidas:1,fonte:""}};

test("Treinar só oferece atalho e filtro quando há questões elegíveis",()=>{
  const tela=()=>renderToStaticMarkup(createElement(Filtros,{dados,questoes:[q],iniciar:()=>{}}));
  for(const valor of [undefined,null,new Map<string,number>()]){
    vi.mocked(usarMaisErradas).mockReturnValue(valor);
    expect(tela()).not.toContain("O que a turma mais erra");
  }
  vi.mocked(usarMaisErradas).mockReturnValue(new Map([[q.id,0]]));
  expect(tela().match(/>O que a turma mais erra</g)).toHaveLength(2);
});

test("a correção mostra o selo a partir da terceira pessoa, inclusive com zero acertos",()=>{
  const tela=(respondentes:number)=>renderToStaticMarkup(createElement(Resultado,{dados,q,item:{valor:"B"},certa:false,
    turma:lerTurma({respondentes,acertos:0},"AB","A"),rotulo:l=>l,ordem:null,agora:false,comentada:false}));
  expect(tela(2)).not.toContain("ped-selo-turma");
  expect(tela(3)).toContain("0% de acerto da turma");
});

test("o link preserva a situação e a edição",()=>{
  const consulta="situacao=turmaErra&edicao=tep-2019";
  const filtro=daConsulta(new URLSearchParams(consulta))!;
  expect(filtro.estado).toBe("turmaErra");
  expect(paraConsulta(filtro)).toBe(consulta);
});

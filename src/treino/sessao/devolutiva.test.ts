import {describe,expect,it} from "vitest";
import {proximoRegistro} from "../../estado/revisao";
import {lerTurma,type Turma} from "../turma";
import {devolutiva,fraseDaSequencia,quandoVolta} from "./devolutiva";

const turma=(acerto:number|null):Turma=>({respondentes:acerto===null?2:50,acerto,porLetra:null,pegadinha:null});
const base={id:"tep-2019:7",nome:"Ana",certa:true as boolean|null,gabarito:"B",marcada:"B",turma:null as Turma|null,discursiva:false,emBranco:false};

describe("devolutiva",()=>{
  it("chama pelo nome e funciona sem nome",()=>{
    expect(devolutiva(base).frase).toMatch(/^(Boa|Isso|Muito bem|Mandou bem), Ana, você acertou\.$/);
    expect(devolutiva({...base,nome:""}).frase).toMatch(/^(Boa|Isso|Muito bem|Mandou bem), você acertou\.$/);
    expect(devolutiva({...base,certa:false,marcada:"C"})).toMatchObject({tipo:"erro",frase:"Ana, o gabarito é B.",detalhe:"Você marcou C: o comentário mostra a diferença."});
    expect(devolutiva({...base,certa:false,marcada:"C",comentada:false}).detalhe).toBe("Você marcou C.");
    expect(devolutiva({...base,certa:false,marcada:"C",nome:""}).frase).toBe("O gabarito é B.");
  });
  it("só fala da turma quando há número",()=>{
    expect(devolutiva({...base,turma:turma(35)}).frase).toContain("Ana, você acertou uma questão que a maioria erra.");
    expect(devolutiva({...base,turma:turma(55)}).frase).toContain("que muita gente erra");
    for(const t of [null,turma(null),turma(75)]) expect(devolutiva({...base,turma:t}).frase).not.toContain("erra");
    expect(devolutiva({...base,certa:false,marcada:"C",turma:turma(90)}).detalhe).toContain("Quase todo mundo");
  });
  it("sem gabarito, em branco e discursiva ficam neutras",()=>{
    expect(devolutiva({...base,certa:null,gabarito:undefined}).tipo).toBe("neutro");
    expect(devolutiva({...base,emBranco:true,certa:null}).frase).toBe("Ana, o gabarito é B.");
    expect(devolutiva({...base,discursiva:true,certa:null}).rotulo).toBe("Resposta registrada");
    expect(devolutiva({...base,discursiva:true,certa:false}).tipo).toBe("erro");
  });
  it("diz quando a questão volta conforme a confiança",()=>{
    const r=proximoRegistro(undefined,true,1000,"seguro","B");
    expect(quandoVolta(r,true)).toContain("em 10 dias");
    expect(quandoVolta(proximoRegistro(r,true,2000,"seguro","B"),true)).toContain("em 30 dias");
    expect(quandoVolta(r,true,"chute")).toContain("amanhã");
    expect(quandoVolta(r,false)).toContain("Revisão de hoje");
    expect(quandoVolta(r,null)).toBeNull();
  });
  it("comemora cinco e dez seguidas",()=>{
    expect(fraseDaSequencia(5,"Ana")).toBe("Ana, cinco seguidas.");
    expect(fraseDaSequencia(5,"")).toBe("Cinco seguidas.");
    expect(fraseDaSequencia(6,"Ana")).toBeNull();
  });
});
describe("turma",()=>{
  it("calcula as porcentagens e a pegadinha",()=>{
    expect(lerTurma({respondentes:10,acertos:4,com_letra:10,letras:{B:4,C:5,A:1}},"ABCD","B"))
      .toEqual({respondentes:10,acerto:40,porLetra:{A:10,B:40,C:50,D:0},pegadinha:"C"});
  });
  it("esconde número com pouca gente, sem dados ou fora do formato",()=>{
    expect(lerTurma({respondentes:2},"ABCD","B")).toEqual({respondentes:2,acerto:null,porLetra:null,pegadinha:null});
    expect(lerTurma({respondentes:5,acertos:3,com_letra:1,letras:null},"ABCD","B")).toMatchObject({acerto:60,porLetra:null});
    for(const ruim of [null,"x",{},{respondentes:-1},{respondentes:"9"}]) expect(lerTurma(ruim,"ABCD","B")).toBeNull();
    expect(lerTurma({respondentes:5,acertos:3},"ABCD",null)).toBeNull();
    expect(lerTurma({respondentes:5,acertos:9},"ABCD","B")?.acerto).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { crescimento } from "./crescimento";
import { cortesPa, percentilEstatura, percentisPa, pressao, referenciaPa, referenciaPorPercentil } from "./pressao";
import { avaliar, entreDatas, idade, ler, linhasOms, mediaPa, vazio } from "../src/calculadoras/modelo";
import { computeZScore } from "../terceiros/pedi-growth/src/calculator";
import { referencia } from "../src/calculadoras/modelo";

const m={...vazio,anos:"4",peso:"16",estatura:"101",pc:"50"};
describe("Curvas interativas",()=>{
  it("aceita as duas grafias, zero e datas com ano bissexto",()=>{
    expect(ler("1,25")).toBe(ler("1.25"));
    expect(ler("1,2.3")).toBeNaN();
    expect(idade({...vazio,meses:"0"})).toBe(0);
    expect(idade(vazio)).toBeNaN();
    expect(entreDatas("2020-02-28","2020-03-01")).toBeCloseTo(2/30.4375);
    expect(entreDatas("2020-02-28","2020-02-27")).toBeLessThan(0);
  });
  it("preserva os três indicadores inclusive na troca de tabela",()=>{
    for (const sexo of ["masculino","feminino"] as const) for (const meses of [0,48,60,60.99,61,120,228]) {
      for (const tipo of ["peso","estatura","imc"] as const) {
        const r=avaliar({...m,anos:"",meses:String(meses)},tipo,sexo);
        const motor=crescimento.find(f=>f.id===tipo+"-para-idade")!.calcular({sexo,idade:meses,[tipo]:r.y});
        expect(r.classe).toBe(motor.interpretacao);
        if (motor.ok) expect(r.z).toBe(Number(motor.linhas[0].valor.replace(",",".")));
        else expect(r.erro).toBeTruthy();
      }
    }
  });
  it("reproduz os escores das linhas na tabela apropriada",()=>{
    const zs=[-3,-2,-1,0,1,2,3];
    for(const t of ["pc","proporcional","imc","estatura","peso"] as const) for(const deitado of [true,false]) {
      const x=t==="proporcional"?85:12;
      const ys=linhasOms(t,"masculino",x,deitado,zs);
      expect(ys.map(y=>computeZScore(y,referencia(t,"masculino",x,deitado)!))).toEqual(zs);
    }
    expect(avaliar(m,"pc","feminino").z).toBe(0.47);
    expect(avaliar(m,"proporcional","feminino").z).toBe(0.34);
    expect(avaliar({...m,anos:"5",meses:"0,977413"},"pc","feminino").z).toBeDefined();
    expect(avaliar({...m,anos:"6"},"pc","feminino").erro).toBeTruthy();
    expect(avaliar({...m,anos:"2",estatura:"60"},"proporcional","feminino").erro).toBeTruthy();
  });
  it("confere peso e estatura na conta do IMC, como nas abas de peso e de estatura",()=>{
    const recusa=/Confira a medida/;
    expect(avaliar({...m,estatura:"1,10"},"imc","feminino").erro).toMatch(recusa);
    expect(avaliar({...m,estatura:"999"},"imc","feminino").erro).toMatch(recusa);
    expect(avaliar({...m,peso:"99999"},"imc","feminino").erro).toMatch(recusa);
    expect(avaliar({...m,peso:"99999"},"proporcional","feminino").erro).toMatch(recusa);
    expect(avaliar({...m,estatura:"1,10"},"imc","feminino").erro).toBe(avaliar({...m,estatura:"1,10"},"estatura","feminino").erro);
    expect(avaliar(m,"imc","feminino").erro).toBeUndefined();
    // O IMC digitado direto não depende dos outros campos.
    expect(avaliar({...m,estatura:"1,10",imc:"16"},"imc","feminino").erro).toBeUndefined();
  });
  it("confere cada par antes da média e preserva as casas decimais",()=>{
    const p={sistolica:"105",diastolica:"64"};
    expect(mediaPa("masculino",m,[p,{...p,sistolica:"60"}]).erro).toBeTruthy();
    const r=mediaPa("masculino",m,[p,p,{sistolica:"109",diastolica:"65"}]);
    expect(r.valores).toEqual([319/3,193/3]);
    expect(r.resultado).toEqual(pressao.calcular({sexo:"masculino",idade:48,estatura:101,sistolica:319/3,diastolica:193/3}));
  });
  it("coloca os limites no mesmo estágio do motor, inclusive aos 13 anos",()=>{
    for(const idade of [12,24,155,156,204]){
      const cortes=cortesPa(idade,referenciaPa("feminino",idade,130)!);
      if(idade>=156) expect(cortes).toEqual([[120,80],[130,80],[140,90]]);
      cortes.forEach(([sistolica],i)=>{
        const r=pressao.calcular({idade,sexo:"feminino",estatura:130,sistolica,diastolica:40});
        expect(r.interpretacao).toBe(["PA Elevada","HAS Estágio 1","HAS Estágio 2"][i]);
      });
    }
  });
});

describe("curva da pressão por idade",()=>{
  it("segue o percentil de estatura, passa pelos cortes da criança e não faz dente de serra",()=>{
    const canal=percentilEstatura("masculino",96,128)!;
    expect(percentisPa(referenciaPorPercentil("masculino",96,canal),.95)).toEqual(percentisPa(referenciaPa("masculino",96,128)!,.95));
    const p95=Array.from({length:193},(_,i)=>percentisPa(referenciaPorPercentil("masculino",12+i,canal),.95)[0]);
    for(let i=1;i<p95.length;i++) expect(p95[i]).toBeGreaterThanOrEqual(p95[i-1]-.01);
  });
});

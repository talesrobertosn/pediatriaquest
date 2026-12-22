import {describe,expect,it} from "vitest";
import {proximoRegistro} from "../../estado/revisao";
import type {Prova,Questao} from "../tipos";
import {focosDosErros,levantarErros,situacaoDe} from "./erros";

const prova={id:"ped-simulado-1",nome:"Ped Simulado 1",ano:2026,tipo:"simulado",total:4,corrigidas:4,fonte:""} as Prova;
const q=(n:number,subtema:string)=>({id:prova.id+":"+n,prova,numero:n,area:"Pediatria",tema:"Neonatologia",subtema,gabarito:"A"}) as Questao;
const questoes=[q(1,"Icterícia"),q(2,"Icterícia"),q(3,"Sepse"),q(4,"Sepse")];
const errou=proximoRegistro(undefined,false,1000,"seguro","B");

describe("caderno de erros",()=>{
  const registros={[questoes[0].id]:errou,[questoes[1].id]:proximoRegistro(undefined,false,1000,"duvida","C"),
    [questoes[2].id]:proximoRegistro(errou,true,2000,"seguro","A"),[questoes[3].id]:proximoRegistro(undefined,true,1000)};
  const erros=levantarErros(questoes,registros);
  it("vale para os Ped Simulados, separa aberto de recuperado e deixa de fora quem nunca errou",()=>{
    expect(erros.map(e=>[e.q.numero,e.aberto,e.erros])).toEqual([[1,true,1],[2,true,1],[3,false,1]]);
  });
  it("reconhece o erro com certeza, também depois de recuperado",()=>{
    expect(erros.map(e=>e.comCerteza)).toEqual([true,false,true]);
  });
  it("o foco só aparece com dois erros em aberto no mesmo assunto",()=>{
    expect(focosDosErros(erros.filter(e=>e.aberto))).toEqual([{caminho:"Neonatologia/Icterícia",tema:"Neonatologia",subtema:"Icterícia",n:2}]);
  });
  it("situação da favorita, com a discursiva sem correção como nova",()=>{
    expect([situacaoDe(),situacaoDe(errou),situacaoDe(proximoRegistro(undefined,true)),situacaoDe(proximoRegistro(undefined,null))]).toEqual(["nova","errou","acertou","nova"]);
  });
});

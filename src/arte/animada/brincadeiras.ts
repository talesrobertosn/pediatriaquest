import type {Quem} from "../../componentes/Personagem";
import {pulso} from "./gestos";

// A pausa entre duas ações deixa a leitura, a ambulância e o farejo terminarem.
export function brincar(quem:Quem,tempo:number){
  const t=tempo%(quem==="pepe"?24:20);
  const p=(a:number,b:number)=>pulso(t,a,b);
  let cabeca=0,corpo=0,orelha=0,cauda=0,boca=0,braco=0,nariz=0,altura=0;
  if(quem==="gigi"){
    // Escuta algo na sala, procura a origem e volta ao livro.
    orelha=12*p(2,2.65)-6*p(2.55,3.1)+8*p(3,3.5);
    cabeca=-5*p(2.25,4.85)+2*p(4.4,5);
    corpo=-1.5*p(2.45,4.9);
    cauda=11*p(2.6,3.4)-7*p(3.3,4.1);
    // Reconhece uma ideia com duas pequenas confirmações.
    cabeca+=4*p(8.1,8.82)+3*p(8.75,9.38);
    boca=.24*p(8,9.55);
    orelha+=8*p(13.8,14.55)-4*p(14.4,15);
    cauda+=12*Math.sin((t-13)*6)*p(13,15);
  }else if(quem==="pepe"){
    // Gargalhada em três tempos, com o tronco chegando depois da cabeça.
    const riso=(x:number)=>pulso(x,1.5,2.12)+.84*pulso(x,2.04,2.57)+.55*pulso(x,2.5,3);
    corpo=2*riso(t-.08);
    altura=-1.7*riso(t);
    boca=.32*riso(t);
    cabeca=-4*p(1.32,3.3)+1.5*riso(t);
    // Faz duas curvas com o carrinho e acompanha com a cabeça.
    braco=.7*p(6,7.65)-.18*p(7.5,8.25)+.42*p(8.1,9.25);
    cabeca+=3.8*p(6.2,8)-3*p(8,9.7);
    corpo+=1.8*p(6.3,8)-1.2*p(8.1,9.7);
    altura-=1.3*riso(t-12);
    boca+=.28*riso(t-12);
  }else{
    // Tatá pressente o espirro, recua e sacode as orelhas.
    const espirro=p(3.6,4.65);
    cabeca=3*p(2.6,3.88)-5.2*espirro+1.5*p(4.5,5.2);
    altura=-1.1*p(2.55,3.85)+espirro;
    nariz=.13*p(2.5,3)+.12*p(3,3.52)-.08*espirro;
    orelha=-9*espirro+6*Math.sin(16*t)*p(4,5.3);
    cauda=5*p(3.9,4.9);
    // Espreguiça e relaxa, da cabeça até a ponta da cauda.
    cabeca+=4.5*p(10,13.35);
    corpo+=1.35*p(10.4,13.6);
    cauda+=5*p(11,14)-2*p(13.7,14.7);
    orelha+=8*p(12.8,13.45)-4*p(13.35,14.1);
  }
  return {cabeca,corpo,orelha,cauda,boca,braco,nariz,altura};
}

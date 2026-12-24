import type { Quem } from "../../componentes/Personagem";

export type Gesto = "escuta" | "concorda" | "surpresa";
const tempos = {gigi:1, pepe:1.13, tata:.88};

export function pulso(t:number,inicio:number,fim:number){
  return t<=inicio || t>=fim ? 0 : Math.sin(Math.PI*(t-inicio)/(fim-inicio))**2;
}

/** A cabeça começa o gesto. O tronco acompanha com atraso e volta aos pés. */
export function expressao(quem:Quem,acao:Gesto,t:number){
  const tempo=t*tempos[quem]%6;
  const sinal=quem==="tata"?-1:1;
  const p=(a:number,b:number)=>pulso(tempo,a,b);
  switch(acao){
    case "escuta":return {
      cabeca:sinal*(-1.3*p(0,.4)+5.6*p(.22,1.72)-1.2*p(1.48,2.02)),
      corpo:sinal*1.45*p(.34,1.9), altura:-.7*p(.25,1.72)
    };
    case "concorda":return {
      cabeca:sinal*(-1.6*p(0,.33)+3.3*p(.23,.8)+2.2*p(.76,1.29)),
      corpo:sinal*.76*p(.31,1.14), altura:-.35*p(0,.36)+1.35*p(.26,.82)+.84*p(.79,1.38)
    };
    case "surpresa":return {
      cabeca:sinal*(1.7*p(0,.34)-3.4*p(.24,1.08)+.8*p(.97,1.49)),
      corpo:sinal*(-1.4*p(.31,1.27)+.5*p(1.14,1.61)),
      altura:.73*p(0,.31)-1.65*p(.24,1.06)+.35*p(.97,1.44)
    };
  }
}

/** Onde pôr o balão: perto de quem fala, inteiro na tela e longe dos botões. Conta pura, em pixels da janela. */
export type Caixa={x:number;y:number;l:number;a:number};
/** Botão e link nunca devem ser cobertos (peso 1). Um vizinho ou um texto, só se não houver jeito melhor. */
export type Obstaculo=Caixa&{peso?:number};
export type Lugar={x:number;y:number;lado:"cima"|"baixo"|"esquerda"|"direita"};

const MARGEM=8, VAO=10;
const prender=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const area=(a:Caixa,b:Caixa)=>Math.max(0,Math.min(a.x+a.l,b.x+b.l)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.a,b.y+b.a)-Math.max(a.y,b.y));

export function posicionar(ancora:Caixa,balao:{l:number;a:number},tela:{l:number;a:number},obstaculos:Obstaculo[]):Lugar{
  const meio=ancora.x+ancora.l/2-balao.l/2;
  const opcoes:Lugar[]=[];
  for(const [lado,y] of [["cima",ancora.y-balao.a-VAO],["baixo",ancora.y+ancora.a+VAO]] as const)
    for(const desvio of [0,-.22,.22,-.42,.42])opcoes.push({lado,y,x:meio+desvio*balao.l});
  for(const altura of [.5,.75,.25,1,1.25])
    for(const [lado,x] of [["direita",ancora.x+ancora.l+VAO],["esquerda",ancora.x-balao.l-VAO]] as const)
      opcoes.push({lado,x,y:ancora.y+ancora.a*.4-balao.a*altura});
  // Último recurso na tela estreita: descer um pouco sobre quem fala, para livrar o botão de cima.
  for(const desce of [14,30,46])opcoes.push({lado:"cima",x:meio,y:ancora.y-balao.a-VAO+desce});
  let melhor=opcoes[0],menor=Infinity;
  opcoes.forEach((o,i)=>{
    const x=prender(o.x,MARGEM,Math.max(MARGEM,tela.l-balao.l-MARGEM)),y=prender(o.y,MARGEM,Math.max(MARGEM,tela.a-balao.a-MARGEM));
    const caixa={x,y,l:balao.l,a:balao.a};
    const cobertos=obstaculos.reduce((s,{peso=1,...b})=>{const c=area(caixa,b);return s+(c&&peso===1?4000:0)+c*4*peso},0);
    const custo=cobertos+area(caixa,ancora)*2.5+(Math.abs(x-o.x)+Math.abs(y-o.y))*6+i*45+(o.lado==="baixo"?500:0);
    if(custo<menor){menor=custo;
      // A borda da tela pode ter empurrado o balão: a ponta sai do lado em que ele ficou de fato.
      const lado=y+balao.a<=ancora.y+12?"cima":y>=ancora.y+ancora.a-12?"baixo":o.lado;
      melhor={x,y,lado};
    }
  });
  return melhor;
}

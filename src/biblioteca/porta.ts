import type {Livro,FichaLivro} from "./modelo";
import type {Bloco} from "./leitor/texto";

/**
 * A prévia dos resumos para quem não entrou (do Orto, biblioteca/porta.ts): o primeiro quarto do texto. O corte é feito
 * no próprio livro, antes de qualquer tela receber: leitor, busca e índice só conhecem a parte aberta.
 */
export const FRACAO_ABERTA=.25;
export type Previa={
  /** Quantas partes ficaram fechadas. Os títulos delas não vão para a página. */
  fechadas:number;
  /** Quanto do texto aparece, de 0 a FRACAO_ABERTA, para o progresso da leitura. */
  fracao:number;
  /** Onde a leitura continua depois de entrar. */
  continuar:string;
};
export type LivroCortado=Livro&{previa:Previa};

/** A altura de um bloco na página, em caracteres: título e parágrafo têm respiro, figura ocupa cerca de meia tela. */
export const peso=(b:Bloco)=>b.texto.length+(b.extra?.tipo==="figura"?1100:b.extra?250:b.nivel?160:90);
const corrido=(b:Bloco)=>!b.extra&&!b.nivel&&!/^\s*(?:[|>-]|\*\s|\d+[.)]\s)/m.test(b.texto);
const MINIMO=140;

/** O começo de um parágrafo, até o fim de uma palavra, sem deixar negrito ou realce aberto. */
function aparar(texto:string,max:number){
  const fim=texto.lastIndexOf(" ",max);
  let t=texto.slice(0,fim>0?fim:max).replace(/[\s,;:(*=]+$/,"");
  for(const marca of ["**","=="]) if((t.split(marca).length-1)%2) t+=marca;
  return t+"…";
}

export function cortarLivro(livro:Livro,fracao=FRACAO_ABERTA):LivroCortado{
  const total=livro.blocos.reduce((s,b)=>s+peso(b),0),limite=total*fracao;
  const blocos:Bloco[]=[];
  let usado=0,continuar="";
  for(const b of livro.blocos){
    const p=peso(b);
    if(usado+p<=limite){blocos.push(b);usado+=p;continue}
    continuar=b.id;
    const sobra=Math.floor(limite-usado-(p-b.texto.length))-1;
    if(corrido(b)&&sobra>=MINIMO){
      const parte={...b,texto:aparar(b.texto,sobra)};
      blocos.push(parte);usado+=peso(parte);
    }
    break;
  }
  // Título sozinho no fim da prévia não diz nada: a parte dele começa fechada.
  while(blocos.length&&blocos[blocos.length-1].nivel){const b=blocos.pop()!;usado-=peso(b);continuar=b.id}
  const abertos=new Set(blocos.map(b=>b.id));
  return {...livro,blocos,quantidadeBlocos:blocos.length,texto:blocos.map(b=>b.texto).join("\n\n"),
    secoes:livro.secoes.filter(s=>abertos.has(s.id)),
    previa:{fechadas:livro.secoes.filter(s=>s.nivel===2&&!abertos.has(s.id)).length,fracao:total?usado/total:0,continuar}};
}
/** A prévia, quando o livro veio cortado. */
export const previaDe=(livro:Livro|FichaLivro):Previa|undefined=>(livro as Partial<LivroCortado>).previa;

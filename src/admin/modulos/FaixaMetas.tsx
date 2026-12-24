import {ChevronRight} from "lucide-react";
import {numero} from "../indicadores";
import {enderecoDe} from "../rotas";
import {reais} from "../dados/dinheiro";
import {alvos,nomeSituacao,projetarMes,realizado,renovacaoPix,situacao,type Alvo,type Projecao} from "../dados/negocio";
import {mesDe,nomeMes} from "../dados/tempo";
import {usarFonte} from "../dados/usarFonte";
import type {Negocio} from "../dados/usarNegocio";
import {Selo} from "../ui/kit";

export const escrever=(k:Alvo)=>(v:number)=>alvos[k].dinheiro?reais(Math.round(v/100)*100).replace(/,00$/,""):numero(Math.round(v));
export const tom={acima:"ok",proximo:"aviso",abaixo:"erro"} as const;
/** Sem cinco casos medidos, a projeção supõe que metade de quem paga por Pix volta a pagar. A tela diz isso. */
export const taxaDoPix=(n:Negocio)=>renovacaoPix(n.compras??[])??.5;
export const projecaoDe=(n:Negocio):Projecao=>projetarMes(n.publico,n.compras??[],n.assinantes??[],taxaDoPix(n));
/** Do Orto (modulos/metasResumo.tsx): as metas do mês numa faixa, com o caminho para a tela de Metas. */
export function FaixaMetas({n,quais}:{n:Negocio;quais:Alvo[]}){
  const metas=usarFonte("metas"),mes=mesDe(Date.now());
  if(metas.estado!=="pronto")return null;
  const meta=metas.dados.find(m=>m.mes===mes),com=quais.filter(k=>meta?.[k]&&(k==="cadastros"||n.compras)),feito=realizado(mes,n.publico,n.compras??[]),p=projecaoDe(n);
  return <a className="cm-faixa" style={{"--n":Math.max(1,com.length)} as React.CSSProperties} href={enderecoDe("metas")}><b>Metas de {nomeMes(mes).split(" ")[0]}</b>
    {com.length?com.map(k=>{const alvo=meta![k]!,s=situacao(p[k].centro,alvo),f=escrever(k);return <span key={k}><small>{alvos[k].nome}</small><span><strong>{f(feito[k])}</strong> de {f(alvo)}</span><span className="cm-barra" aria-hidden="true"><i style={{width:Math.min(100,100*feito[k]/alvo)+"%"}}/></span><span><Selo tom={tom[s]}>{nomeSituacao[s]}</Selo></span></span>})
      :<span>Você ainda não definiu a meta deste mês.</span>}
    <span aria-hidden="true"><ChevronRight size={20}/></span></a>;
}

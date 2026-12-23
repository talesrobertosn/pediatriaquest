import {Star} from "lucide-react";
import mochila from "../arte/estudo/mochila.webp";
import {IconeCartao,IconePix} from "./IconesPagamento";
import {cobranca,desconto,economia,planos,porMes,reais,semMoeda,type Plano} from "./planos";

/**
 * Os três planos lado a lado, como no Orto (CartoesPlanos.tsx): no computador as linhas dos cartões se alinham por
 * subgrid, então todos precisam do mesmo número de filhos. No celular o anual vem primeiro e inteiro, e os outros dois
 * ficam logo abaixo, lado a lado.
 */
export function CartoesPlanos({aberta,aoEscolher,local="topo"}:{aberta:boolean;aoEscolher?:(p:Plano)=>void;local?:"topo"|"final"}){
  const compra=aberta&&!!aoEscolher;
  return <ul className={"vd-planos vd-planos--"+local} aria-label="Planos de assinatura">
    {planos.map(p=>{
      const titulo=`vd-plano-${local}-${p.id}`,menos=desconto(p);
      return <li key={p.id} className={`vd-plano vd-plano--${p.id}`+(p.destaque?" vd-plano--destaque":"")} aria-labelledby={titulo}>
        {p.destaque&&<span className="vd-plano__selo"><Star size={13} aria-hidden="true"/> Melhor preço</span>}
        {p.destaque&&local==="topo"&&<img className="vd-plano__bau" src={mochila} alt="" width={76} height={76} decoding="async" {...{fetchpriority:"high"}} draggable={false}/>}
        <header className="vd-plano__topo"><h3 id={titulo}>{p.nome}</h3><span className="vd-plano__tamanho">{p.tamanho}</span></header>
        <p className="vd-plano__chamada">{p.chamada}</p>
        <p className="vd-plano__mes"><small>R$</small><strong>{semMoeda(porMes(p))}</strong><small>/mês</small></p>
        <p className="vd-plano__total">{cobranca(p)}</p>
        <p className="vd-plano__ganho">{menos>0?<><span className="vd-plano__desconto">-{menos}%</span> economia de {reais(economia(p))}</>:
          <span className="vd-plano__neutro">Um mês de cada vez</span>}</p>
        <p className="vd-plano__lembrete"><strong>Os mesmos recursos nos três</strong> Mudou de ideia? São 7 dias para desistir e receber de volta.</p>
        <button type="button" className={"botao botao--largo vd-plano__cta "+(p.destaque?"vd-botao-destaque":"vd-botao-verde")} disabled={!compra}
          aria-describedby={titulo} onClick={()=>aoEscolher?.(p)}>{compra?"Assinar o "+p.nome.toLowerCase():"Em breve"}</button>
        <p className="vd-plano__meios">{!compra&&"Será por "}<span className="vd-plano__pix"><IconePix tamanho={13}/> Pix</span> ou <span className="vd-plano__cartao"><IconeCartao tamanho={14}/> cartão</span></p>
      </li>;
    })}
  </ul>;
}

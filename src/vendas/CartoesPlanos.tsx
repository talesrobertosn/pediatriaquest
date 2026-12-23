import {Star} from "lucide-react";
import {cobranca,desconto,economia,planos,porMes,reais,semMoeda,type Plano} from "./planos";

/**
 * Os três planos lado a lado, com as linhas alinhadas. O de menor preço por mês é o destaque e,
 * no celular, vem primeiro e inteiro; os outros dois ficam logo abaixo, lado a lado.
 */
export function CartoesPlanos({local,aberta,aoEscolher}:{local:"topo"|"final";aberta:boolean;aoEscolher?:(p:Plano)=>void}){
  return <ul className="vd-planos" aria-label="Planos de assinatura">
    {planos.map(p=>{
      const titulo=`vd-plano-${local}-${p.id}`,menos=desconto(p),compra=aberta&&aoEscolher;
      return <li key={p.id} className="vd-plano" data-plano={p.id} data-destaque={p.destaque||undefined}>
        {p.destaque&&<span className="vd-plano__selo"><Star size={14} aria-hidden="true"/> Melhor preço</span>}
        <h3 id={titulo}>{p.nome} <small>{p.tamanho}</small></h3>
        <p className="vd-plano__chamada">{p.chamada}</p>
        <p className="vd-plano__mes"><small>R$</small><strong>{semMoeda(porMes(p))}</strong><small>por mês</small></p>
        <p className="vd-plano__total">{cobranca(p)}</p>
        <p className="vd-plano__ganho">{menos>0?<><b>{menos}% a menos</b> economia de {reais(economia(p))}</>:"Sem compromisso de prazo"}</p>
        <button type="button" className={"botao vd-plano__cta"+(p.destaque?" principal":"")} disabled={!compra} aria-describedby={titulo}
          onClick={()=>aoEscolher?.(p)}>{compra?"Assinar o "+p.nome.toLowerCase():"Em breve"}</button>
      </li>;
    })}
  </ul>;
}

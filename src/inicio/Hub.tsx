import type {CSSProperties} from "react";
import {IconeMenu} from "../componentes/portal/IconeMenu";
import {href} from "../componentes/portal/rotas";
import type {Resumo} from "./dados";
import {ATALHOS} from "./atalhos";
import {Quadros} from "./Quadros";

/** O centro da página inicial: os atalhos do dia e, abaixo, um quadro vivo por ferramenta. */
export function Hub({resumo}:{resumo?:Resumo|null}){
  const revisar=resumo?.revisarHoje.length??0;
  return <>
    <nav className="ini-nivel atalhos-faixa" aria-label="Atalhos">
      <ul style={{"--n":ATALHOS.length} as CSSProperties}>{ATALHOS.map(p=><li key={p.destino}><a href={href(p.destino)}>
        {typeof p.icone==="number"?<span aria-hidden="true" className="ini-brinquedo" style={{backgroundPosition:p.icone*25+"% center"}}/>:<IconeMenu nome={p.icone}/>}
        {p.nome}
        {p.destino==="/revisao"&&revisar>0&&<b aria-label={revisar+" para hoje"}>{revisar>99?"99+":revisar}</b>}
      </a></li>)}</ul>
    </nav>
    <Quadros/>
  </>;
}

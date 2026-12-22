import {Eye} from "lucide-react";
import {useLayoutEffect,useState,type ReactNode} from "react";
import {abrirGaveta,fecharGaveta} from "../treino/modelo/gaveta";
import {BotoesConta,PortaoConta,type Motivo} from "./ConviteConta";

/** O que está dentro aparece inteiro, mas não responde: nem clique, nem teclado. Tocar em qualquer ponto abre o convite. */
export function SoParaVer({motivo,children}:{motivo:Motivo;children:ReactNode}){
  const [portao,abrir]=useState(false);
  return <>
    <div className="so-para-ver" onClick={()=>abrir(true)}><div {...{inert:""}}>{children}</div></div>
    {portao&&<PortaoConta motivo={motivo} fechar={()=>abrir(false)}/>}
  </>;
}

/**
 * A página modelo do visitante (do Orto, o "Cenário fictício" de paginas/CronogramaFicticio.tsx): a página de verdade,
 * com um estudo inventado, uma faixa que diz isso o tempo todo e nada gravado.
 */
export function Exemplo({pagina,nome,gaveta,children}:{pagina:string;nome:string;gaveta:Map<string,unknown>;children:ReactNode}){
  // Aberta já no desenho: os componentes de dentro leem o plano e as sessões na primeira pintura, e gravam nos efeitos deles.
  abrirGaveta(pagina,gaveta);
  useLayoutEffect(()=>{abrirGaveta(pagina,gaveta);return ()=>fecharGaveta(gaveta)},[pagina,gaveta]);
  return <div className="exemplo">
    <aside className="exemplo-faixa" aria-label="Página de exemplo">
      <p><strong className="exemplo-selo"><Eye size={16} aria-hidden="true"/>Exemplo: entre para ver o seu</strong> <span>Os números desta página são inventados, só para mostrar como fica {nome}.</span></p>
      <BotoesConta/>
    </aside>
    <SoParaVer motivo="painel">{children}</SoParaVer>
    <aside className="exemplo-fim">
      <h2>Quer ver o seu?</h2>
      <p>Crie a conta, responda às primeiras questões e esta página passa a mostrar o seu estudo.</p>
      <BotoesConta/>
    </aside>
  </div>;
}

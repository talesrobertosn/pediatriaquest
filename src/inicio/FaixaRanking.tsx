import {Brisa} from "../componentes/Brisa";
import {useEffect,useState} from "react";
import {ArrowRight} from "lucide-react";
import {useTurma} from "../componentes/Turma";
import {contaDoEstudo} from "../treino/historico";
import {usarSituacao} from "../treino/situacaoConta";
import {buscarRanking,type Ranking} from "../treino/ranking/api";
import {cena,pintura,turma} from "../treino/ranking/arte";
import {mil} from "../treino/ranking/regras";
import {usarProximidade} from "./usarProximidade";

/** O ranking na página inicial, como o banner do Orto (BannersDestaque). A lista só é pedida quando a faixa se aproxima da tela. */
export function FaixaRanking(){
  const {escuro}=useTurma();
  const situacao=usarSituacao(),ativa=situacao==="ativa"&&!!contaDoEstudo(),visitante=situacao==="visitante";
  const {alvo,perto}=usarProximidade<HTMLElement>(true);
  const [r,definir]=useState<Ranking|null>(null);
  useEffect(()=>{
    definir(null);
    if(!perto||(!ativa&&!visitante)) return;
    let vivo=true;
    buscarRanking("geral",visitante).then(l=>{if(vivo&&l.estado==="pronto") definir(l.ranking)});
    return ()=>{vivo=false};
  },[perto,ativa,visitante]);
  const lista=r?.lista.slice(0,3)??[],posicao=r?.voce.posicao;
  return <section ref={alvo} className="ini-nivel ini-aberta ini-podio" aria-labelledby="ini-podio-titulo">
    <div className="ini-podio__cena" aria-hidden="true"><div className="ini-podio__quadro">
      <img src={cena(escuro).larga} alt="" width={1920} height={860} loading="lazy" decoding="async" draggable={false}/>
      <Brisa tipo="festa"/>{turma.map(([quem,arte])=><img key={quem} data-quem={quem} src={arte} alt="" width={240} height={240} loading="lazy" decoding="async" draggable={false}/>)}
    </div></div>
    <div className="ini-aberta__papel">
      <h2 id="ini-podio-titulo">Quem mais estuda sobe no pódio</h2>
      <p>{posicao?<>Você está em <strong>{posicao}º lugar</strong> no geral. </>:null}Cada questão diferente que você responde vale um ponto. Participar é opcional: quem entra aparece com um apelido e o total de questões.</p>
      {lista.length>0&&<ol aria-label="Os três primeiros no geral">{lista.map(l=><li key={l.posicao}>
        <img src={pintura("medalha-"+l.posicao)} alt={l.posicao+"º lugar"} width={32} height={32} loading="lazy" decoding="async"/>
        <strong>{l.apelido}</strong><span>{mil(l.total)} {l.total===1?"questão":"questões"}</span></li>)}</ol>}
      <div className="ini-aberta__acoes"><a className="botao principal" href="#/ranking">Ver o ranking <ArrowRight size={18} aria-hidden="true"/></a>
        <a className="link-casa" href="#/conquistas">Conquistas</a></div>
    </div>
  </section>;
}

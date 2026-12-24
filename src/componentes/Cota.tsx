import {Retrato} from "./Retrato";
import {RelogioCota} from "./RelogioCota";
import {CalendarDays,Clock,LibraryBig,ListOrdered,Users} from "lucide-react";
import {useCallback,useRef,useState,type ReactNode} from "react";
import {Janela} from "../treino/sessao/Leitura";
import {GRATIS,autorizar,chaveDe,restantes,semLimite,usarMeuAcesso,type Tipo} from "../treino/cota";
import {contaDoEstudo} from "../treino/historico";
import gigi from "../arte/turma/leitura-gigi-1.webp";
import "../treino/sessao.css";
import "./convite.css";

const NOMES:Record<Tipo,[string,string]>={questao:["questão grátis","questões grátis"],flashcard:["flashcard grátis","flashcards grátis"]};
const VANTAGENS=[
  [CalendarDays,"Cronograma até a prova: a lista de cada dia já vem pronta"],
  [LibraryBig,"Todos os resumos, até o fim"],
  [ListOrdered,"A lista inteira dos temas que mais caem"],
  [Users,"Como a turma respondeu cada questão"]
] as const;

/**
 * A cota acabou, ou não deu para contar (do Orto, PainelLimite em componentes/LimiteRespostas.tsx). Abre sobre a questão,
 * com a ampulheta do Orto. Fechar não perde o que foi marcado.
 */
function JanelaCota({tipo,falha,fechar}:{tipo:Tipo;falha:boolean;fechar:()=>void}){
  const saldo=usarMeuAcesso()?.[tipo],n=saldo?.limite||GRATIS[tipo],nome=NOMES[tipo][1];
  if(falha) return <Janela titulo="Não deu para registrar agora" fechar={fechar}>
    <p>Confira a internet e tente de novo. O que você marcou continua na tela, e tentar de novo não gasta outra {tipo==="questao"?"questão":"vez"}.</p>
    <div className="convite-acoes"><button type="button" className="botao principal" onClick={fechar}>Voltar e tentar de novo</button></div>
  </Janela>;
  return <Janela titulo={`Você fez ${tipo==="questao"?"as":"os"} ${n} ${nome}`} fechar={fechar}>
    <div className="cota-topo"><Retrato cena="leitura" src={gigi} alt="" width="92" height="92" loading="lazy" decoding="async"/>
      <p>Bom trabalho! Você ainda pode rever os comentários das questões respondidas, consultar o caderno de erros e acompanhar seu desempenho.</p></div>
    {saldo?.libera?<RelogioCota libera={saldo.libera}/>:<p>A cota volta em 24 horas.</p>}
    <h3 className="cota-titulo">Quem assina continua sem limite e tem também:</h3>
    <ul className="cota-lista">{VANTAGENS.map(([Icone,texto])=><li key={texto}><Icone aria-hidden="true"/>{texto}</li>)}</ul>
    <div className="convite-acoes"><a className="botao principal" href="#/planos">Ver os planos</a><button type="button" className="botao" onClick={fechar}>Esperar a cota voltar</button></div>
  </Janela>;
}

/** Pede a contagem antes de agir e abre a janela certa quando não pode. */
export function usarCota(tipo:Tipo){
  const [estado,mudar]=useState<""|"acabou"|"falha">(""),[esperando,esperar]=useState(false);
  const ocupado=useRef(false);
  /** Devolve os ids permitidos; null quando não foi possível confirmar ou outro pedido ainda corre. */
  const pedir=useCallback(async(itens:{id:string;semente:string}[],calado=false):Promise<Set<string>|null>=>{
    if(ocupado.current&&!calado) return null;
    if(!calado){ocupado.current=true;esperar(true)}
    try{
      const pedidos=itens.map(i=>({id:i.id,chave:chaveDe(contaDoEstudo()+"|"+tipo+"|"+i.id+"|"+i.semente)}));
      const aceitas=await autorizar(tipo,pedidos);
      if(!aceitas){if(!calado) mudar("falha");return null}
      if(aceitas.size<pedidos.length) mudar("acabou");
      return new Set(pedidos.filter(p=>aceitas.has(p.chave)).map(p=>p.id));
    }finally{if(!calado){ocupado.current=false;esperar(false)}}
  },[tipo]);
  const janela:ReactNode=<>
    {esperando&&<p className="cota-espera" role="status">Registrando…</p>}
    {estado&&<JanelaCota tipo={tipo} falha={estado==="falha"} fechar={()=>mudar("")}/>}
  </>;
  return {pedir,janela,aberta:!!estado};
}

/** Quanto falta, só quando está acabando: três ou menos. */
export function SaldoCota({tipo}:{tipo:Tipo}){
  const a=usarMeuAcesso();
  if(!a||semLimite(a)) return null;
  const n=restantes(a[tipo]);
  if(n>3) return null;
  return <p className="cota-saldo" role={n?"status":undefined}><Clock size={15} aria-hidden="true"/>{n?`${n===1?"Resta":"Restam"} ${n} ${NOMES[tipo][n===1?0:1]}.`:
    a[tipo].libera?<RelogioCota libera={a[tipo].libera!} compacto/>:"A cota grátis volta em 24 horas."} <a href="#/planos">Ver os planos</a></p>;
}

import { useRef, useState, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";
import { acertou, corretas, nomeDose, rodada, type Etapa } from "./rodada";
import { Citacao, type Props } from "./Estacoes";
import { sigla } from "./estudo";

function titulo(e:Etapa) {
  if (e.tipo === "doses") {
    const artigo = e.fonte === "pni" ? "o" : "a";
    return "Quais destas doses "+artigo+" "+sigla(e.fonte)+" prevê aos "+e.alvo.d.idade+"?";
  }
  return e.tipo === "idade" ? "Em que idade? · "+sigla(e.fonte) : "Quem diz isso?";
}

function useArraste({selecionar}:{selecionar:(i:string)=>void}) {
  const origem = useRef<{x:number;y:number}>();
  function mover(e:PointerEvent<HTMLDivElement>) {
    if (!origem.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    e.currentTarget.style.transform = "translate("+(e.clientX-origem.current.x)+"px,"+(e.clientY-origem.current.y)+"px)";
  }
  function soltar(e:PointerEvent<HTMLDivElement>) {
    if (!origem.current) return;
    origem.current = undefined;
    e.currentTarget.style.transform = "";
    e.currentTarget.style.pointerEvents = "none";
    const destino = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>("[data-idade]");
    e.currentTarget.style.pointerEvents = "";
    if (destino?.dataset.idade) selecionar(destino.dataset.idade);
  }
  return {mover,soltar,origem};
}

function Escolhas({etapa:e,selecionadas,alterar}:{
  etapa:Etapa; selecionadas:string[]; alterar:(s:string[])=>void;
}) {
  const {mover,soltar,origem} = useArraste({selecionar:i => alterar([i])});
  return <>
    {e.tipo === "idade" && <>
      <p>Arraste a dose para a régua ou escolha uma idade por toque ou teclado.</p>
      <div className="vac-arrastar" onPointerDown={ev => {
        if (!ev.isPrimary || ev.button !== 0) return;
        origem.current = {x:ev.clientX,y:ev.clientY};
        ev.currentTarget.setPointerCapture(ev.pointerId);
      }} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={ev => {
        origem.current=undefined;
        ev.currentTarget.style.transform="";
      }}><GripVertical aria-hidden/>{nomeDose(e.alvo)}</div>
    </>}
    {e.tipo === "fonte" && <>
      <strong>{e.alvo.v.nome} · {e.alvo.d.idade}</strong>
      <p>Em qual calendário aparece este trecho?</p>
      <blockquote>{e.alvo.d.porFonte[e.fonte]}</blockquote>
    </>}
    {e.tipo === "doses" && <p>Marque todas as que se aplicam.</p>}
    <div className={"vac-opcoes vac-"+e.tipo}>
      {e.opcoes.map((id,i) => {
        const ativa = selecionadas.includes(id);
        return <button key={id} aria-pressed={ativa} data-idade={e.tipo==="idade"?id:undefined}
          onClick={() => alterar(e.tipo !== "doses" ? [id] : ativa ? selecionadas.filter(x => x !== id) : [...selecionadas,id])}>
          {e.tipo==="doses" ? nomeDose(e.itens[i]) : e.tipo==="idade" ? id : sigla(id)}
        </button>;
      })}
    </div>
  </>;
}

type Resultado = { etapa: Etapa; selecionadas:string[]; acertou:boolean };

function Correcao({resultado,abrir,resumo=false}:{resultado:Resultado;abrir:Props["abrir"];resumo?:boolean}) {
  const {etapa:e, selecionadas} = resultado;
  const certas = corretas(e);
  return <div className="vac-retorno">
    {e.opcoes.map((id,i) => {
      const marcada = selecionadas.includes(id);
      const correta = certas.includes(id);
      const erro = marcada !== correta;
      if ((resumo && !erro) || (e.tipo!=="doses" && !marcada && !correta)) return null;
      const item = e.tipo==="doses" ? e.itens[i] : e.alvo;
      const fonte = e.tipo==="fonte" ? id : e.fonte;
      return <button key={id} data-erro={erro} aria-haspopup="dialog" onClick={() => abrir(item)}>
        <small>{marcada ? correta ? "Acertou" : "Marcação incorreta" : correta ? "Faltou marcar" : "Correto deixar de fora"}
          {e.tipo==="idade" && marcada && erro && " · "+id}</small>
        <strong>{nomeDose(item)} · {item.d.idade}</strong>
        <Citacao item={item} fonte={fonte}/>
      </button>;
    })}
  </div>;
}

export function Desafio({c,idade,fonte,abrir}: Props) {
  const gerar = () => rodada(c,fonte,idade);
  const [lista, iniciar] = useState(gerar);
  const [resultados, registrar] = useState<Resultado[]>([]);
  const [selecionadas, alterar] = useState<string[]>([]);
  const [pos, avancar] = useState(0);
  const cabecalho = useRef<HTMLHeadingElement>(null);
  function ir(n:number) {
    avancar(n);
    alterar([]);
    requestAnimationFrame(() => {
      cabecalho.current?.focus({preventScroll:true});
      cabecalho.current?.scrollIntoView({block:"start"});
    });
  }
  function reiniciar(etapas:Etapa[]) {
    iniciar(etapas);
    registrar([]);
    ir(0);
  }
  if (!lista.length) return <p>Sem registros suficientes para o desafio nesta edição.</p>;
  const atual = lista[pos];
  const resultado = resultados[pos];
  const erros = resultados.filter(r => !r.acertou);
  if (!atual) return <section className="vac-desafio">
    <h2 tabIndex={-1} ref={cabecalho}>Resultado · {lista.length-erros.length} de {lista.length}</h2>
    <div className="vac-linha">
      {!!erros.length && <button onClick={() => reiniciar(erros.map(r => r.etapa))}>Refazer só as que errei</button>}
      <button onClick={() => reiniciar(gerar())}>Nova rodada</button>
    </div>
    {erros.map((r,i) => <div key={i}><h3>{titulo(r.etapa)}</h3>
      <Correcao resultado={r} abrir={abrir} resumo/>
    </div>)}
  </section>;
  return <section className="vac-desafio">
    <strong>Desafio {pos+1} de {lista.length}</strong>
    <h2 tabIndex={-1} ref={cabecalho}>{titulo(atual)}</h2>
    {resultado ? <>
      <div className="vac-linha"><strong role="status">{resultado.acertou ? "Acertou!" : "Revise as marcações"}</strong>
        <button className="vac-acao" onClick={() => ir(pos+1)}>{pos+1===lista.length ? "Ver resultado" : "Próxima"}</button>
      </div>
      <Correcao resultado={resultado} abrir={abrir}/>
    </> : <>
      <Escolhas etapa={atual} selecionadas={selecionadas} alterar={alterar}/>
      <button className="vac-acao" disabled={!selecionadas.length} onClick={() => {
        registrar([...resultados,{etapa:atual,selecionadas,acertou:acertou(atual,selecionadas)}]);
        ir(pos);
      }}>Conferir</button>
    </>}
  </section>;
}

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clock, Flag, Grid3X3, Keyboard, Pause, Play, Settings } from "lucide-react";
import type { Questao, SessaoProps } from "./tipos";
import { Personagem } from "../componentes/Personagem";
import { Janela } from "./sessao/Leitura";
import { Cartao } from "./sessao/Questao";
import { abrir, confirmar, cronometrar, estadoItem, formatar, type Estado, type Item } from "./sessao/motor";
import { opcoes, usarPreferenciasSessao, usarPomodoro } from "./sessao/preferencias";
import { correndo, formatarRelogio, restante, RITMOS } from "./sessao/pomodoro";
import { lembrarPosicao, prepararOrdens, validarOrdem } from "./sessao/ordemAlternativas";
import {PortaoConta} from "../componentes/ConviteConta";
import {escolhaTrazida} from "./passagem";
import {exigeConta} from "./situacaoConta";
import {letraExibida} from "./sessao/ordemAlternativas";
import {SaldoTreino} from "./sessao/SaldoTreino";
import {anteciparFigura} from "./sessao/anteciparFigura";
import {entregaMaisRecente,entregarUmaVez} from "./sessao/entrega";
import {chaveSessao,vigiarConta} from "./historico";
import "./sessao.css";

type Modal = "Mapa" | "Encerrar sessão" | "Atalhos" | "Preferências" | "Pausa" | "Conta";
const atalhos = [
  ["1 a 5","Selecionar alternativa"], ["Shift + número","Riscar ou restaurar"],
  ["Enter","Confirmar ou avançar"], ["← / →","Questão anterior ou próxima"],
  ["S / D / C","Certeza, dúvida ou chute"], ["F / R","Favoritar ou marcar para rever"],
  ["A","Anotar na questão"], ["Esc","Fechar a nota e voltar à questão"],
  ["M","Mapa de questões"], ["E","Mostrar ou ocultar temas"], ["L","Leitura do comentário"], ["?","Atalhos"]
];

/** Quantas das últimas respostas corrigidas, todas desta sessão, foram acertos em sequência. */
function contarSeguidas(historico:SessaoProps["dados"]["historico"],itens:Record<string,Item>) {
  let n=0;
  for(let i=historico.length-1;i>=0&&historico[i].certa&&itens[historico[i].id]?.enviada;i--) n++;
  return n;
}

export function Sessao(props:SessaoProps) {
  if (!props.questoes.length) return <section><h1>Sessão vazia</h1><button onClick={props.sair}>Voltar ao treino</button></section>;
  return <Caderno key={chaveSessao(props.chave)} {...props}/>;
}

function Caderno({questoes,dados,chave,modo,registrar,favoritar,anotar,sair,reiniciar}:SessaoProps) {
  const armazenamento = chaveSessao(chave);
  const {prefs,alternar,ajustar} = usarPreferenciasSessao();
  const [estado, salvar] = useState(()=>{
    let salvo=abrir(armazenamento,questoes,modo);
    // A alternativa que a pessoa marcou antes de entrar na conta volta marcada, ainda por confirmar.
    const trazida=escolhaTrazida();
    if(trazida&&!salvo.fim&&questoes.some(v=>v.id===trazida.id)&&!salvo.itens[trazida.id]?.valor)
      salvo={...salvo,itens:{...salvo.itens,[trazida.id]:{...salvo.itens[trazida.id],valor:trazida.valor}}};
    if (salvo.ordens || modo==="simulado") return salvo;
    return prepararOrdens(salvo,questoes,dados.historico,chave,prefs.embaralhar);
  });
  const [agora, relogio] = useState(Date.now);
  const [erro, falhou] = useState(false);
  const [modal, exibir] = useState<Modal | null>(null);
  const [revisando, revisar] = useState(false);

  const {leitura,fonte}=prefs;
  const temas=modo==="simulado"?"etiquetasSimulado":"etiquetas";
  const etiquetas=prefs[temas];
  const pomo=usarPomodoro(prefs.pomodoro&&!estado.fim&&!estado.pausada,prefs.somPomodoro);
  const ativo=correndo(pomo.estado);
  const toque = useRef<{x:number;y:number}>();
  const topo = useRef<HTMLHeadingElement>(null);
  const botaoNotas=useRef<HTMLButtonElement>(null);
  const {pos,itens,fim,pausada,limite} = estado;
  const q = questoes[pos], total=questoes.length;
  const item = itens[q.id] ?? {};
  const simulado = modo==="simulado";
  const proximaFigura=questoes[pos+1]?.imagem;
  useEffect(()=>{
    if(!fim&&!pausada&&!q.imagem&&proximaFigura)return anteciparFigura(proximaFigura);
  },[fim,pausada,q.imagem,proximaFigura]);
  const ordem=simulado?null:validarOrdem(q,estado.ordens?.[q.id]);
  const corrigir = fim || !!item.enviada;
  const encerrada = useRef(fim);
  const duracao = estado.decorrido + (fim || pausada ? 0 : Math.max(0,agora-estado.inicio));
  const esgotado = !!limite && duracao >= limite;
  const status = (v:Questao) => estadoItem(v,itens[v.id],simulado,fim);
  const feitas = questoes.filter(v=>!["Em branco","Rascunho"].includes(status(v))).length;
  const marcadas = questoes.filter(v=>itens[v.id]?.revisar);
  const rascunhos = questoes.filter(v=>status(v)==="Rascunho").length;
  const acertos = questoes.filter(v=>status(v)==="Acerto").length;
  const erradas = questoes.filter(v=>status(v)==="Erro");
  const avaliadas = acertos+erradas.length;
  const seguidas = contarSeguidas(dados.historico,itens);
  const marcada = item.valor?.trim();
  const convite = !marcada ? q.prova.tipo==="discursiva"?"Escreva a sua resposta":"Escolha uma alternativa"
    : q.prova.tipo==="discursiva" ? "Registrar resposta" : "Responder "+letraExibida(ordem,marcada);

  const [vigente]=useState(()=>vigiarConta());
  const atual=useRef(estado);
  const montada=useRef(false);
  function conferirOutraAba(){
    if(!vigente())return true;
    const salvo=abrir(armazenamento,questoes,modo);
    if(!entregaMaisRecente(atual.current,salvo))return false;
    atual.current=salvo;
    encerrada.current=salvo.fim;
    salvar(salvo);exibir(null);revisar(false);
    return true;
  }
  function gravar(novo:Estado) {
    if(estado!==atual.current||conferirOutraAba())return false;
    atual.current=novo;
    salvar(novo);
    try { localStorage.setItem(armazenamento,JSON.stringify(novo)); falhou(false); }
    catch { falhou(true); }
    return true;
  }
  useEffect(()=>{
    montada.current=true;
    gravar(estado);
    function receber(e:StorageEvent){
      if(e.key===armazenamento)conferirOutraAba();
    }
    window.addEventListener("storage",receber);
    return ()=>{montada.current=false;window.removeEventListener("storage",receber)};
  },[armazenamento]);
  function entregar(acao:()=>void){
    void entregarUmaVez(armazenamento,()=>{
      if(montada.current&&estado===atual.current&&!conferirOutraAba())acao();
    })?.catch(()=>falhou(true));
  }
  function trocar(parcial:Item) {
    gravar({...estado,itens:{...itens,[q.id]:{...item,...parcial}}});
  }
  function escolher(letra:string) {
    if (corrigir || pausada) return;
    trocar({valor: item.valor===letra ? "" : letra, riscos:item.riscos?.filter(l=>l!==letra)});
  }
  function riscar(letra:string) {
    if (corrigir || pausada) return;
    const riscos = item.riscos ?? [];
    trocar({riscos:riscos.includes(letra)?riscos.filter(r=>r!==letra):[...riscos,letra],
      valor:item.valor===letra?"":item.valor});
  }
  function subir() {
    window.scrollTo(0,0);
    requestAnimationFrame(()=>{
      if(!document.activeElement?.matches("textarea,input,select,[contenteditable=true]")&&!document.querySelector("dialog[open]")){
        topo.current?.focus({preventScroll:true});
      }
    });
  }
  function ir(n:number) {
    if (n<0 || n>=total) return;
    gravar({...cronometrar(estado,q,Date.now()),pos:n});
    exibir(null); revisar(true); subir();
  }
  // Sem conta dá para ler e marcar; registrar e ver o gabarito pedem a conta. Nada do que foi marcado se perde.
  function comConta(acao:()=>void){if(exigeConta()) exibir("Conta");else entregar(acao)}
  function responder(){if(!corrigir&&item.valor?.trim()) comConta(confirmarItem)}
  function confirmarItem() {
    if (corrigir || simulado || !item.valor?.trim() || pausada) return;
    const data=Date.now();
    const novo=cronometrar(estado,q,data);
    novo.itens[q.id].enviada=true;
    if(!gravar(novo))return;
    lembrarPosicao(q,ordem,data);
    registrar([confirmar(q,novo.itens[q.id],modo,data)]);
  }
  function concluir(){comConta(finalizar)}
  function finalizar() {
    if (encerrada.current) return;
    const data=Date.now();
    const novo=cronometrar(estado,q,data);
    const pendentes = questoes.filter(v=>novo.itens[v.id]?.valor?.trim() && !novo.itens[v.id].enviada);
    const lote=pendentes.map(v=>confirmar(v,novo.itens[v.id],modo,data));
    for (const v of pendentes) novo.itens[v.id]={...novo.itens[v.id],enviada:true};
    if(!gravar({...novo,fim:true,pausada:false}))return;
    encerrada.current=true;
    if (!simulado) for (const v of pendentes) lembrarPosicao(v,validarOrdem(v,estado.ordens?.[v.id]),data);
    if (lote.length) registrar(lote);
    exibir(null); revisar(false); subir();
  }
  function avancar() {
    if (pos+1<total) ir(pos+1);
    else if (fim) { revisar(false); subir(); }
    else exibir("Encerrar sessão");
  }
  function pausar() {
    const agora=Date.now();
    gravar({...cronometrar(estado,q,agora),inicio:agora,pausada:!pausada});
    relogio(agora); exibir(null);
  }

  useEffect(()=>{
    if (fim || pausada) return;
    const timer=window.setInterval(()=>relogio(Date.now()),500);
    return ()=>window.clearInterval(timer);
  },[fim,pausada]);
  useEffect(()=>{
    if (esgotado && !fim && !pausada) concluir();
  },[esgotado,fim,pausada]);
  useEffect(()=>{
    function teclado(e:KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]') || pausada || (fim && !revisando) || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      if ((e.target as HTMLElement)?.closest("textarea,input,select,[contenteditable=true]")) return;
      const k=e.key.toLowerCase();
      const digito=Number(e.code.match(/^(?:Digit|Numpad)(\d)$/)?.[1] ?? k);
      if (digito>0 && digito<=(q.alternativas?.length ?? q.letras?.length ?? 0)) {
        const letra=ordem?.[digito-1] ?? q.letras?.[digito-1] ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[digito-1];
        if (e.shiftKey) riscar(letra); else escolher(letra);
        topo.current?.focus({preventScroll:true});
      } else if (k==="enter" && !(e.target as HTMLElement)?.closest("button,a,summary")) {
        if (corrigir || simulado) avancar(); else responder();
      } else if (k==="arrowright" || k==="n") avancar();
      else if (k==="arrowleft" || k==="p") ir(pos-1);
      else if (k==="a") {
        const campo=document.querySelector<HTMLTextAreaElement>(".ped-cartao textarea[data-nota-questao]");
        if(campo)campo.focus();else botaoNotas.current?.click();
      }
      else if (k==="m") exibir("Mapa");
      else if (k==="f") favoritar(q.id);
      else if (k==="r") trocar({revisar:!item.revisar});
      else if (k==="e") alternar(temas);
      else if (k==="l") alternar("leitura");
      else if (k==="?") exibir("Atalhos");
      else if (["s","d","c"].includes(k) && !corrigir) trocar({confianca:k==="s"?"seguro":k==="d"?"duvida":"chute"});
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown",teclado);
    return ()=>window.removeEventListener("keydown",teclado);
  });

  const mapa = <div className="ped-mapa" aria-label="Questões da sessão">
    {questoes.map((v,n)=><button key={v.id} title={v.prova.nome+" · "+v.numero}
      data-estado={status(v)} aria-current={n===pos?"step":undefined} onClick={()=>ir(n)}
      aria-label={"Questão "+(n+1)+", "+status(v)+(itens[v.id]?.revisar?", marcada":"")}>
      {n+1}{itens[v.id]?.revisar?<Flag/>:status(v)==="Acerto"?<Check/>:null}
    </button>)}
  </div>;
  if (fim && !revisando) return <section className="ped-sessao ped-balanco">
    <Personagem quem="pepe" movimento="festa" tamanho={126}/>
    <h1 ref={topo} tabIndex={-1}>{esgotado?"Tempo esgotado":"Sessão concluída"}</h1>
    <p>{feitas} de {total} respondidas em {formatar(estado.decorrido)}. {total-feitas} em branco.</p>
    <h2>{avaliadas ? acertos+" de "+avaliadas+" acertos nas questões corrigidas" : "Sem questões pontuadas"}</h2>
    <SaldoTreino historico={dados.historico}/>
    <p>{feitas-avaliadas} respostas sem nota. {marcadas.length} marcadas para rever.</p>
    {questoes.some(v=>v.prova.ano===2021 && v.prova.tipo==="objetiva") && <p>A correção do TEP 2021 usa a chave provisória do PedCurso.</p>}
    <div className="ped-linha">
      <button className="ped-principal" onClick={()=>ir(0)}>Revisar respostas</button>
      {!!erradas.length && <button onClick={()=>reiniciar(erradas.map(v=>v.id))}>Refazer erros</button>}
      {!!marcadas.length && <button onClick={()=>reiniciar(marcadas.map(v=>v.id))}>Treinar marcadas</button>}
      <button onClick={()=>reiniciar(questoes.map(v=>v.id))}>Recomeçar</button>
      <button onClick={sair}>Voltar ao treino</button>
    </div>
    {mapa}
  </section>;

  const lateral = prefs.mapa || prefs.atalhos;
  const placar = (prefs.placar||simulado||fim)&&<p>{simulado&&!fim?"Você pode mudar a resposta até a entrega.":avaliadas?acertos+" acertos em "+avaliadas+" corrigidas.":"Sem correção até o momento."}</p>;
  const acoes = <>
        <button onClick={()=>exibir("Atalhos")}><Keyboard/>Atalhos</button>
        <button onClick={()=>{ if (fim) { exibir(null); revisar(false); subir(); } else exibir("Encerrar sessão"); }}>{fim?"Resultado":"Encerrar sessão"}</button>
  </>;
  const janela=pausada?"Pausa":modal;
  const retomar=()=>pausada?pausar():exibir(null);
  return <section className="ped-sessao">
    <div className="ped-linha ped-barra">
      <button onClick={()=>{ if(ativo) pomo.pausar(); if (!fim && !simulado) gravar({...cronometrar(estado,q,Date.now()),pausada:true}); sair(); }}><ArrowLeft/>Sair</button>
      <h1 ref={topo} tabIndex={-1}>{fim?"Revisão":simulado?"Simulado":"Treino"} · {pos+1} de {total}</h1>
      <span className="ped-tempo" role="timer"><Clock/>{formatar(limite&&!fim ? limite-duracao : duracao)}</span>
      {!fim && <button aria-label="Pausar sessão" title="Pausar" onClick={pausar}><Pause/></button>}
      <button title="Preferências" aria-label="Preferências" onClick={()=>exibir("Preferências")}><Settings/></button>
      <button aria-haspopup="dialog" onClick={()=>exibir("Mapa")}><Grid3X3/>Mapa</button>
    </div>
    {total>1&&total<=40 ? <div className="ped-trilha" role="group" aria-label={feitas+" de "+total+" respondidas"}>
      {questoes.map((v,n)=><button key={v.id} data-estado={status(v)} data-rever={!!itens[v.id]?.revisar} aria-current={n===pos?"step":undefined}
        aria-label={"Questão "+(n+1)+", "+status(v)} title={"Questão "+(n+1)+" · "+status(v)} onClick={()=>ir(n)}/>)}
    </div> : <progress max={total} value={feitas} aria-label="Questões respondidas"/>}
    {prefs.pomodoro&&!fim&&<div className="ped-pomodoro ped-linha">
      <strong role="timer">{pomo.estado.fase==="foco"?"Foco":"Pausa"} · {formatarRelogio(restante(pomo.estado,pomo.agora))}</strong>
      <button onClick={ativo?pomo.pausar:pomo.iniciar} aria-label={ativo?"Pausar Pomodoro":"Iniciar Pomodoro"}>{ativo?<Pause/>:<Play/>}</button>
      <button onClick={pomo.reiniciar}>Reiniciar fase</button>
      <select aria-label="Minutos de foco e pausa" value={pomo.estado.minutosFoco} onChange={e=>{
        const r=RITMOS.find(v=>v.foco===+e.target.value);
        if(r) pomo.trocarRitmo(r.foco,r.pausa);
      }}>{RITMOS.map(r=><option key={r.foco} value={r.foco}>{r.foco} + {r.pausa} min</option>)}</select>
      <span>Ciclos completos · {pomo.estado.ciclos}</span>
      <strong role="status">{pomo.aviso}</strong>
    </div>}
    {erro && <p role="alert">Não foi possível salvar esta sessão neste navegador.</p>}
    <div className={lateral ? "ped-paineis" : undefined}>
      <div style={{fontSize:fonte+"%"}}
        onTouchStart={e=>{
          const p=e.touches[0];
          toque.current=e.touches.length===1 && !(e.target as HTMLElement).closest("textarea,button,dialog")?{x:p.clientX,y:p.clientY}:undefined;
        }} onTouchEnd={e=>{
          const a=toque.current,b=e.changedTouches[0]; toque.current=undefined;
          if(!a || e.touches.length || window.getSelection()?.toString()) return;
          if(Math.abs(a.x-b.clientX)>85 && Math.abs(a.y-b.clientY)<40) ir(pos+(a.x>b.clientX?1:-1));
        }}>
        <Cartao botaoNotas={botaoNotas} key={q.id} {...{q,item,dados,favoritar,anotar,trocar,escolher,riscar,corrigir,leitura,etiquetas,ordem,seguidas}}/>
        {prefs.dicasTeclado&&<small>1 a 5 para selecionar · Shift + número para riscar · A para anotar · ? para ver atalhos</small>}
        <div className="ped-linha ped-rodar" data-corrigida={corrigir}>
          <button disabled={!pos} onClick={()=>ir(pos-1)}><ArrowLeft/>Anterior</button>
          {!simulado && !corrigir && <button className="ped-principal" disabled={!item.valor?.trim()} onClick={responder}>{convite}</button>}
          <button className={simulado||corrigir?"ped-principal":""} onClick={avancar}>{pos+1<total?"Próxima":fim?"Resultado":"Concluir"}<ArrowRight/></button>
        </div>
        <SaldoTreino historico={dados.historico}/>
      </div>
      {lateral && <aside>
        <h2>{feitas} de {total} respondidas</h2>
        {placar}
        {prefs.mapa && mapa}
        {prefs.atalhos && atalhos.map(([k,t])=><p key={k}><kbd>{k}</kbd> {t}</p>)}
        {acoes}
      </aside>}
    </div>
    {janela==="Conta" && <PortaoConta fechar={retomar} destino={marcada?{escolha:{id:q.id,valor:marcada}}:undefined}/>}
    {janela && janela!=="Conta" && <Janela titulo={janela} fechar={retomar}>
      {janela==="Pausa" && <button className="ped-principal" onClick={pausar}><Play/>Retomar sessão</button>}
      {janela==="Mapa" && <>
        <p>{feitas} de {total} respondidas · {marcadas.length} marcadas para rever</p>
        <div className="ped-linha">
          {feitas<total && <button onClick={()=>ir(questoes.findIndex(v=>["Em branco","Rascunho"].includes(status(v))))}>Primeira pendente</button>}
          {!!marcadas.length && <button onClick={()=>ir(questoes.indexOf(marcadas[0]))}>Primeira marcada</button>}
        </div>
        {mapa}
        {placar}
        <div className="ped-linha">{acoes}</div>
      </>}
      {janela==="Encerrar sessão" && <>
        <p>{feitas+rascunhos} respostas e {total-feitas-rascunhos} questões em branco. {marcadas.length} marcadas para rever.</p>
        {!!rascunhos && <p>Ao entregar, você também confirma os {rascunhos} rascunhos.</p>}
        <div className="ped-linha"><button onClick={retomar}>Continuar</button><button className="ped-principal" onClick={concluir}>Entregar respostas</button></div></>}
      {janela==="Atalhos" && atalhos.map(([k,t])=><p key={k}><kbd>{k}</kbd> {t}</p>)}
      {janela==="Preferências" && <div className="ped-ajustes">
        <label>Tamanho do texto · {fonte}% <input type="range" min={90} max={150} step={10} value={fonte} onChange={e=>ajustar(+e.target.value)}/></label>
        {(Object.keys(opcoes) as (keyof typeof opcoes)[]).map(k=>{
          if(k==="somPomodoro"&&!prefs.pomodoro) return null;
          return <label key={k}><input type="checkbox" checked={prefs[k]} onChange={()=>{
            if(k==="embaralhar"&&!simulado) gravar(prepararOrdens(estado,questoes,dados.historico,chave,!prefs[k]));
            alternar(k);
          }}/> {opcoes[k]}</label>;
        })}
        {simulado&&!fim&&<label>Tempo total do simulado <select value={limite} onChange={e=>gravar({...estado,limite:+e.target.value})}>
          <option value={0}>Sem limite</option>
          {[15,30,60,90,120,180,240].map(m=><option key={m} disabled={m*60000<=duracao} value={m*60000}>{m} minutos</option>)}
        </select><p>As respostas serão entregues ao final do tempo. O relógio continua ao sair. Use a pausa para interrompê-lo.</p></label>}
        <button onClick={retomar}>Fechar preferências</button>
      </div>}
    </Janela>}
  </section>;
}

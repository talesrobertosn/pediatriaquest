import {usarRelogio} from "./usarRelogio";
import {useEffect,useMemo,useState} from "react";
import {chaveDoDia} from "../util/dia";
import {gavetaDoModelo} from "./modelo/gaveta";
import {progresso,rodadas} from "./historico";
import {chaveRitmo,lerPlano,normalizar,observarRitmo,planoMontado,type Plano} from "./ritmo";
import {roteiro,type Ajustes} from "./plano/roteiro";
import {TAMANHO_MINI,estadoMini,historicoDosDias,idsMiniSimulado,minutosPorQuestao} from "./plano/painel";
import type {Modo,PainelProps} from "./tipos";
import {gravarEstado,lerEstado,normalizarEstado,type Estado,type Marca,type Opcoes,type TipoSessao} from "./cronograma/estado";
import {Formulario} from "./cronograma/Formulario";
import {Visao} from "./cronograma/Visao";
import "./cronograma.css";

export type Abertura={tipo:TipoSessao;alvo?:string;reservar?:boolean;extra?:number};

/**
 * Cronograma do TEP. Sem plano salvo, abre as perguntas; com plano, o painel.
 * O plano base continua em ped:ritmo:v1 no formato de sempre. Opções, marcas diárias, reservas e sessões do
 * cronograma ficam em ped:cronograma:v2 (cronograma/estado.ts), que também exporta e importa tudo num objeto só.
 */
export function Cronograma({dados,questoes,iniciar}:PainelProps){
  const [plano,definir]=useState(lerPlano);
  const [estado,definirEstado]=useState(lerEstado);
  const [editando,editar]=useState(()=>!planoMontado());
  const [criado,criar]=useState(planoMontado);
  const [erro,avisar]=useState(false);
  const [conflito,alertar]=useState(false);
  const [versao,reiniciar]=useState(0);
  function recarregarPlano(){
    const montado=planoMontado();
    definir(lerPlano());definirEstado(lerEstado());criar(montado);editar(!montado);
    avisar(false);alertar(false);reiniciar(v=>v+1);
  }
  function conferirPlano(){
    const mudou=criado!==planoMontado() || JSON.stringify(plano)!==JSON.stringify(lerPlano())
      || JSON.stringify(estado.opcoes)!==JSON.stringify(lerEstado().opcoes);
    if(editando) alertar(mudou);
    else if(mudou) recarregarPlano();
    return mudou;
  }
  useEffect(()=>observarRitmo(conferirPlano),[plano,criado,editando,estado.opcoes]); // eslint-disable-line react-hooks/exhaustive-deps
  const [agora]=usarRelogio();
  const hoje=chaveDoDia(agora);
  const feitos=useMemo(()=>historicoDosDias(questoes,dados,agora),[questoes,dados,agora]);
  const inicio=estado.inicio && estado.inicio<=hoje?estado.inicio:[...feitos.keys()].sort()[0]??hoje;
  const minutosQuestao=useMemo(()=>minutosPorQuestao(dados),[dados]);
  const idsMini=useMemo(()=>idsMiniSimulado(questoes,dados),[questoes,dados]);
  const mini=useMemo(()=>estadoMini(estado.sessoes,hoje,rodadas(),progresso,dados,estado.marcas[hoje]),[estado.sessoes,estado.marcas,hoje,dados,agora]); // eslint-disable-line react-hooks/exhaustive-deps
  const ajustes:Ajustes=useMemo(()=>({opcoes:estado.opcoes,reservas:estado.reservas,marcas:estado.marcas,inicio,minutosQuestao,planejada:estado.planejada?.novas,
    miniFeitoHoje:mini.estado==="concluido",miniIndisponivelHoje:idsMini.length<TAMANHO_MINI}),[estado.opcoes,estado.reservas,estado.marcas,estado.planejada,inicio,minutosQuestao,mini.estado,idsMini.length]);
  const p=useMemo(()=>roteiro(questoes,dados,plano,agora,ajustes),[questoes,dados,plano,agora,ajustes]);

  function guardar(novo:Estado){
    const salvo=gravarEstado(novo,hoje);
    avisar(!salvo);
    definirEstado(salvo??novo);
  }
  function marcar(parte:Marca){
    // Aplicar apenas a marca escolhida, preservando as demais mudanças da outra aba.
    const local=lerEstado(),ritmo=lerPlano();
    if(!planoMontado()){
      definirEstado(local);definir(ritmo);criar(false);editar(true);
      return;
    }
    const base=erro && local.atualizadoEm===estado.atualizadoEm?estado:local;
    const salvo=gravarEstado({...base,marcas:{...base.marcas,[hoje]:{...base.marcas[hoje],...parte}}},hoje);
    avisar(!salvo);
    if(salvo){definir(ritmo);definirEstado(salvo)}
  }
  // A meta do dia fica registrada na primeira vez em que o painel a mostra: é dela que saem o balanço de amanhã e o
  // crédito do que for feito a mais. O mini concluído também fica marcado, para valer depois que a sessão sair da lista.
  useEffect(()=>{
    if(!criado || editando || !p.dias[0]) return;
    const marca=estado.marcas[hoje]??{};
    const parte:Marca={};
    if(!marca.meta) parte.meta=p.metaHoje;
    if(mini.estado==="concluido" && marca.mini!=="concluido") parte.mini="concluido";
    else if(mini.estado==="iniciado" && !marca.mini) parte.mini="iniciado";
    if(!Object.keys(parte).length) return;
    // Outra aba pode ter ajustado ou abandonado o plano enquanto esta dormia.
    // Recalcular antes de salvar a meta impede que uma cópia antiga apague as marcas novas.
    const local=lerEstado(),ritmo=lerPlano();
    if(!planoMontado()){
      if(erro) return;
      definirEstado(local);definir(ritmo);criar(false);editar(true);
      return;
    }
    if(local.atualizadoEm!==estado.atualizadoEm || JSON.stringify(ritmo)!==JSON.stringify(plano)){
      if(erro) return;
      definirEstado(local);definir(ritmo);
      return;
    }
    guardar({...estado,marcas:{...estado.marcas,[hoje]:{...marca,...parte}}});
  },[criado,editando,hoje,p,mini.estado]); // eslint-disable-line react-hooks/exhaustive-deps

  /** A meta de novas por dia que o plano pede agora: vira a referência do teto de recuperação. */
  const planejar=(novo:Plano,opcoes:Opcoes)=>novo.dataProva?{em:hoje,novas:roteiro(questoes,dados,novo,agora,{...ajustes,opcoes,planejada:undefined}).cota}:undefined;
  function salvar(novo:Plano,opcoes:Opcoes=estado.opcoes,fechar=true){
    if(conferirPlano()) return;
    const {planejada:_antiga,marcas,...resto}=lerEstado();
    const planejada=planejar(novo,opcoes);
    // A meta de hoje é registrada de novo com o plano ajustado.
    const {meta:_meta,...marcaHoje}=marcas[hoje]??{};
    const salvo=gravarEstado({...resto,opcoes,marcas:{...marcas,[hoje]:marcaHoje},...(planejada?{planejada}:{}),...(!criado && !resto.inicio?{inicio:hoje}:{})},hoje,Date.now(),novo);
    if(!salvo){avisar(true);conferirPlano();return}
    definir(novo);definirEstado(salvo);avisar(false);
    if(!criado) criar(true);
    if(fechar){editar(false);window.scrollTo(0,0)}
  }
  function abandonar(){
    if(!window.confirm("Abandonar o seu cronograma?\n\nO plano volta ao começo, onde dá para montar outro quando quiser. Suas respostas, o desempenho e as revisões continuam salvos.")) return;
    const modelo=gavetaDoModelo(chaveRitmo);
    if(modelo)modelo.delete(chaveRitmo);
    else try{localStorage.removeItem(chaveRitmo)}catch{avisar(true);return}
    guardar({...normalizarEstado({tour:estado.tour}),atualizadoEm:estado.atualizadoEm});
    definir(lerPlano());criar(false);editar(true);window.scrollTo(0,0);
  }
  /**
   * Abre uma sessão pelo cronograma e guarda de onde ela veio (o tipo e o dia do plano). Questões de um dia futuro
   * ficam reservadas para aquele dia: o que for feito antes conta para ele, e o resto continua lá.
   */
  function abrir(ids:string[],modo:Modo,info:Abertura){
    const antes=rodadas()[0]?.chave;
    iniciar(ids,modo);
    const nova=rodadas()[0];
    if(!nova || nova.chave===antes) return;
    const alvo=info.alvo??hoje;
    const marca=estado.marcas[hoje]??{};
    guardar({...estado,
      sessoes:[{chave:nova.chave,tipo:info.tipo,dia:hoje,alvo,n:nova.ids.length,inicio:nova.inicio,...(info.tipo==="mini"?{ids:nova.ids}:{})},...estado.sessoes],
      ...(info.reservar && alvo>hoje && !estado.reservas[alvo]?{reservas:{...estado.reservas,[alvo]:{em:nova.inicio,ids:nova.ids}}}:{}),
      ...(info.tipo==="diagnostico" && !estado.diagnostico?{diagnostico:{em:hoje,ids:nova.ids}}:{}),
      ...(info.extra||info.tipo==="mini"?{marcas:{...estado.marcas,[hoje]:{...marca,...(info.extra?{extra:(marca.extra??0)+info.extra}:{}),...(info.tipo==="mini" && marca.mini!=="concluido"?{mini:"iniciado" as const}:{})}}}:{})});
  }
  if(editando) return <Formulario key={versao} aoRecarregar={conflito?recarregarPlano:undefined} questoes={questoes} dados={dados} atual={plano} opcoes={estado.opcoes} ajustes={ajustes} agora={agora} erro={erro}
    aoSalvar={(novo,opcoes)=>salvar(novo,opcoes)} aoCancelar={criado?()=>{if(conferirPlano()) recarregarPlano();else{avisar(false);editar(false)}}:undefined}/>;
  return <>
    {erro && <p className="cg-nota cg-nota--erro" role="alert">Não foi possível salvar o ajuste neste navegador.</p>}
    <Visao p={p} plano={plano} questoes={questoes} dados={dados} agora={agora} estado={estado} mini={mini} idsMini={idsMini}
      abrir={abrir} aoAjustar={()=>{editar(true);window.scrollTo(0,0)}}
      aoMudar={parte=>salvar(normalizar({...plano,...parte}),estado.opcoes,false)}
      aoMarcar={marcar}
      simular={opcoes=>roteiro(questoes,dados,plano,agora,{...ajustes,opcoes})} aoOpcoes={opcoes=>salvar(plano,opcoes,false)}
      aoPreferir={parte=>guardar({...estado,...parte})}
      aoAbandonar={abandonar}/>
  </>;
}

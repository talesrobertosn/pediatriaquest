import type {Estado,Marca,Opcoes} from "./estado";
import type {Abertura} from "../Cronograma";
import selo from "../../arte/cronograma/mini-simulado.webp";
import {useMemo,useState,type ReactNode} from "react";
import {ChartNoAxesColumn,ChevronDown,Clock3,Compass,Flame,History,Pencil,RotateCcw,Target,type LucideIcon} from "lucide-react";
import {useTurma} from "../../componentes/Turma";
import {calcularStreak} from "../../estado/streak";
import {diaDaSemana,diasEntre,somarDias} from "../../util/dia";
import {progresso,rodadas} from "../historico";
import {FlashcardsDoDia} from "../../flashcards/DoDia";
import {TAMANHO_DIAGNOSTICO,TAMANHO_MINI,assuntosEmRisco,balanco,constancia,efeitoDaSemana,errosPrioritarios,idsAquecimento,idsDiagnostico,idsRevisaoDirigida,pontosCegos,segundaDe,sessaoPendente,type EstadoMini,errosPendentes,etapas,fimDasNovas,historicoDosDias,idsDoTema,previsao,temasParados,temasParaMelhorar,type Roteiro} from "../plano/painel";
import type {Plano} from "../ritmo";
import type {Dados,Modo,Questao} from "../tipos";
import {SEM3,SEMANA,assuntosDe,curta,diaSemana,gerarIcs,lerLidos,longa,minutosDe,plural,porExtenso,porQuestao,resumosDoDia,temasDoDia,tempo,tinta,useResumos} from "./apoio";
import {Calendario} from "./Calendario";
import {CenaTopo} from "./Formulario";
import {FaltaPorTema,GraficoAcerto,GraficoProgresso,GraficoRitmo,Resumo14} from "./Graficos";
import {ListaResumos} from "./Resumos";

const TAMANHO_REVANCHE=20,DIA_CURTO=10,TEMAS_HOJE=4,TEMAS_TABELA=6;
const VISOES=[["ritmo","Por dia"],["acerto","Acerto"],["banco","Progresso"]] as const;

/**
 * O Cronograma como painel, a partir do Orto Questões (src/paginas/CronogramaVisao.tsx): a cena com os dias que faltam;
 * Hoje, na ordem de fazer; a semana; erros, extras e previsão; um gráfico por vez; os temas; os ajustes.
 * A conta é a do roteiro do Ped (plano/roteiro.ts e plano/painel.ts).
 */
export function Visao({p,plano,questoes,dados,agora,estado:painel,aoPreferir:aoPainel,aoMarcar,abrir:iniciar,mini:statusMini,idsMini:mini,aoAjustar,aoMudar,simular,aoOpcoes,aoAbandonar}:{
  p:Roteiro;plano:Plano;questoes:Questao[];dados:Dados;agora:number;estado:Estado;aoPreferir:(parte:Pick<Estado,"vista"|"tour">)=>void;aoMarcar:(parte:Marca)=>void;mini:EstadoMini;idsMini:string[];
  abrir:(ids:string[],modo:Modo,info:Abertura)=>void;aoAjustar:()=>void;aoMudar:(parte:Partial<Plano>)=>void;simular:(opcoes:Opcoes)=>Roteiro;aoOpcoes:(opcoes:Opcoes)=>void;aoAbandonar:()=>void
}){
  const {escuro}=useTurma();
  const hoje=p.hoje;
  const porId=useMemo(()=>new Map(questoes.map(q=>[q.id,q])),[questoes]);
  const feitos=useMemo(()=>historicoDosDias(questoes,dados,agora),[questoes,dados,agora]);
  const inicio=painel.inicio && painel.inicio<=hoje?painel.inicio:[...feitos.keys()].sort()[0]??hoje;
  const erros=useMemo(()=>errosPendentes(questoes,dados,agora),[questoes,dados,agora]);
  const prev=useMemo(()=>previsao(p,feitos,plano),[p,feitos,plano]);
  const {temas,media}=useMemo(()=>temasParaMelhorar(p),[p]);
  const const14=useMemo(()=>constancia(feitos,plano,hoje),[feitos,plano,hoje]);
  const parados=useMemo(()=>temasParados(questoes,dados,agora),[questoes,dados,agora]);
  const riscos=useMemo(()=>assuntosEmRisco(questoes,dados),[questoes,dados]);
  const cegos=useMemo(()=>pontosCegos(questoes,dados),[questoes,dados]);
  const [visao,verGrafico]=useState<typeof VISOES[number][0]>("ritmo");
  const [todosTemas,mostrarTemas]=useState(false);
  const sequencia=useMemo(()=>calcularStreak(Object.fromEntries(dados.historico.map((t,i)=>[i,{q:t.data}])),agora),[dados,agora]);
  const resumos=useResumos();
  const lidos=useMemo(lerLidos,[agora]);
  const lista=useMemo(()=>etapas(plano,inicio,hoje,p.inicioPassada),[plano,inicio,hoje,p.inicioPassada]);

  const dia=p.dias[0];
  const treino=dia?[...dia.revisar,...dia.novas]:[];
  const encerrada=p.ate!==null && p.ate<0,diaDaProva=p.ate===0;
  const semDias=encerrada||diaDaProva;
  const naRetaFinal=!!dia?.final;
  const folgaHoje=!!dia?.folga;
  const cargaHoje=p.usadas+treino.length;
  const metaFeita=!!dia && !folgaHoje && treino.length===0 && p.usadas>0;
  const temasHoje=dia?temasDoDia(dia.temas):[];
  const principal=temasHoje[0]??null;
  const capacidade=p.capacidade;
  const pendente=sessaoPendente(painel.sessoes,hoje,rodadas(),progresso);
  const proximo=p.dias.slice(1).find(d=>d.novas.length+d.revisar.length>0);
  const retomarMini=statusMini.estado==="iniciado"&&!!statusMini.chave;
  const miniFeitoHoje=statusMini.estado==="concluido";
  const miniHoje=dia?.mini && mini.length>=TAMANHO_MINI && !folgaHoje;
  function abrirMini(){
    if(statusMini.estado==="iniciado"&&statusMini.chave){location.hash="#/sessao/"+statusMini.chave;return}
    iniciar(mini,"simulado",{tipo:"mini"});
  }

  const abrirFinal=(ids:string[])=>{if(ids.length)iniciar(ids,"treino",{tipo:"final"})};
  const treinarAssunto=(a:{tema:string;assunto:string})=>iniciar(idsDoTema(questoes,dados,a.tema,15,a.assunto),"treino",{tipo:"tema"});

  // O botão do dia.
  let botao:{rotulo:string;detalhe?:string;aoClicar?:()=>void;href?:string}|null=null;
  if(!semDias){
    if(pendente) botao={rotulo:`Continuar: faltam ${pendente.total-pendente.feitas}`,detalhe:`${pendente.feitas} de ${pendente.total} respondidas`,href:"#/sessao/"+pendente.chave};
    else if(treino.length) botao={rotulo:p.usadas>0?`Continuar: faltam ${plural(treino.length,"questão","questões")}`:`Começar: ${plural(treino.length,"questão","questões")}`,detalhe:"cerca de "+tempo(minutosDe(treino.length,p.minutosQuestao)),aoClicar:()=>iniciar(treino,"treino",{tipo:naRetaFinal?"final":"dia"})};
    else if(miniHoje && !miniFeitoHoje) botao={rotulo:retomarMini?"Retomar o mini-simulado":"Fazer o mini-simulado",detalhe:`${TAMANHO_MINI} questões, cerca de ${tempo(minutosDe(TAMANHO_MINI,p.minutosQuestao))}`,aoClicar:()=>abrirMini()};
    else if(proximo){
      const ids=[...proximo.revisar,...proximo.novas];
      botao={rotulo:`Adiantar ${diaSemana(proximo.data)}: ${plural(ids.length,"questão","questões")}`,detalhe:"cerca de "+tempo(minutosDe(ids.length,p.minutosQuestao)),aoClicar:()=>iniciar(ids,"treino",{tipo:"adiantar",alvo:proximo.data,reservar:true})};
    }
  }
  const Acao=(extra="")=>!botao?null:botao.href
    ?<a className={"cg-ir "+extra} href={botao.href}><strong>{botao.rotulo}</strong>{botao.detalhe && <small>{botao.detalhe}</small>}</a>
    :<button type="button" className={"cg-ir "+extra} onClick={botao.aoClicar}><strong>{botao.rotulo}</strong>{botao.detalhe && <small>{botao.detalhe}</small>}</button>;

  const tituloHoje=encerrada?"Prova encerrada":diaDaProva?"A prova chegou":folgaHoje?"Hoje é folga":metaFeita?"Meta de hoje feita"
    :naRetaFinal?"Reta final: só revisão":principal?principal.nome:p.pendentes===0?"Você viu o banco inteiro":"Tudo em dia";
  const feitasPlano=p.total-p.pendentes;
  const pctPlano=p.total?Math.round(100*feitasPlano/p.total):0;
  const semanas=p.ate!==null && plano.dataProva?{atual:Math.floor(diasEntre(inicio,hoje)/7)+1,total:Math.max(1,Math.ceil(diasEntre(inicio,plano.dataProva)/7))}:null;
  const ontem=somarDias(hoje,-1);
  const ultimo=!semDias && !folgaHoje?balanco(painel.marcas,feitos,plano,hoje,inicio):null;
  const diaUltimo=!ultimo?"":ultimo.dia===ontem?"Ontem":SEMANA[diaDaSemana(ultimo.dia)].replace(/^./,c=>c.toUpperCase())+" ("+curta(ultimo.dia)+")";
  const comecando=!semDias && !painel.diagnostico && dados.historico.length<TAMANHO_DIAGNOSTICO;
  const vespera=p.ate===1;
  // Leitura: os resumos dos temas de hoje; sem questões hoje, os do próximo dia com questões.
  const diaLeitura=treino.length?{temas:dia!.temas,total:treino.length,deHoje:true,data:hoje}
    :proximo?{temas:proximo.temas,total:proximo.novas.length+proximo.revisar.length,deHoje:false,data:proximo.data}:null;
  const leitura=useMemo(()=>diaLeitura?resumosDoDia(resumos,diaLeitura.temas,lidos):[],[resumos,diaLeitura?.data,lidos,p]); // eslint-disable-line react-hooks/exhaustive-deps
  const leituraFeita=!!painel.marcas[hoje]?.leitura;
  const pose=folgaHoje?"folga":metaFeita||diaDaProva?"feito":"marca";

  return <div className="cg">
    {/* 1. A cena, os dias que faltam e os indicadores */}
    <section className="cg-topo" aria-labelledby="cg-titulo">
      <CenaTopo escuro={escuro} pose={pose}/>
      <div className="cg-topo__texto">
        <p className="cg-topo__selo">Cronograma · TEP</p>
        <h1 id="cg-titulo">{encerrada?"Prova encerrada":diaDaProva?"É o dia da prova":p.ate===null?"Seu plano de estudo":<>{p.ate===1?"Falta":"Faltam"} <em>{p.ate}</em> {p.ate===1?"dia":"dias"}</>}</h1>
        <p className="cg-topo__sub">{encerrada?"A data informada já passou. Informe a próxima data para montar um plano novo."
          :p.ate===null?`Sem data de prova: o plano segue pelos seus ${tempo(plano.minutos)} por dia. Informe a data para distribuir as questões até a véspera.`
          :<>Prova em {porExtenso(plano.dataProva)}{semanas && !diaDaProva?` · semana ${Math.min(semanas.atual,semanas.total)} de ${semanas.total}`:""} · {tempo(plano.minutos)} por dia</>}</p>
        <div className="cg-topo__acoes">{Acao()}<button type="button" className="cg-btn cg-btn--vidro" onClick={aoAjustar}><Pencil size={15}/> {p.ate===null||encerrada?"Informar a data":"Ajustar plano"}</button></div>
      </div>
      <dl className="cg-indicadores">
        <Indicador rotulo="Hoje" valor={semDias?"—":`${p.usadas}/${cargaHoje}`} nota={semDias?"sem meta":folgaHoje?"folga":metaFeita||!treino.length?"em dia":`faltam ${treino.length}`}/>
        <Indicador rotulo="Sequência" valor={String(sequencia.atual)} nota={`${sequencia.atual===1?"dia":"dias"} · recorde ${sequencia.recorde}`}/>
        <Indicador rotulo="Seu ritmo" valor={prev.ritmo!==null?String(Math.round(prev.ritmo)):"—"} nota={`novas por dia · o plano pede ${prev.precisa}`} tom={prev.ritmo!==null && prev.ritmo<prev.precisa*.85?"aviso":undefined}/>
        <Indicador rotulo="Banco visto" valor={pctPlano+"%"} nota="das questões do plano"/>
        <Indicador rotulo="Acerto" valor={media!==null?media+"%":"—"} nota="média dos temas"/>
        <Indicador rotulo="Erros a refazer" valor={String(erros.pendentes.length)} nota={erros.resolvidos?`${erros.resolvidos} já resolvidos`:"última resposta errada"} tom={erros.pendentes.length>30?"aviso":undefined}/>
      </dl>
      {lista.length>0 && <Estrada etapas={lista} hoje={hoje} plano={plano}/>}
    </section>

    {!painel.tour && <p className="cg-boasvindas"><span><strong>Primeira vez aqui?</strong> Siga a caixa <b>Hoje</b>, na ordem. O resto da página mostra a semana e o seu progresso. As regras estão em <a className="cg-link" href="#como-funciona" onClick={e=>{e.preventDefault();document.getElementById("como-funciona")?.scrollIntoView({block:"start"})}}>Como funciona</a>.</span>
      <button type="button" className="cg-btn" onClick={()=>aoPainel({tour:true})}>Entendi</button></p>}

    <div className="cg-grade">
      {/* 2. Hoje */}
      <section className="cg-caixa cg-hoje" aria-labelledby="cg-hoje-titulo" style={tinta(principal?.nome??"")}>
        <header className="cg-caixa__cabeca">
          <div><p className="cg-rotulo">Hoje · {longa(hoje)}</p><h2 id="cg-hoje-titulo"><i className="cg-ponto" aria-hidden="true"/>{tituloHoje}</h2></div>
          {!semDias && cargaHoje>0 && <Anel pct={p.usadas/cargaHoje*100} rotulo={`${p.usadas} de ${cargaHoje} questões de hoje`}><b>{p.usadas}</b><small>de {cargaHoje}</small></Anel>}
        </header>
        {ultimo && (ultimo.tipo==="ausencia"||ultimo.tipo==="parcial") && <p className="cg-aviso" role="note"><Clock3 size={16}/><span><strong>{ultimo.tipo==="ausencia"?`${diaUltimo} ficou sem estudo.`:`${diaUltimo} faltaram ${plural(ultimo.faltou,"questão","questões")}.`}</strong> Nada se perdeu: tudo voltou para a fila e foi redistribuído.</span></p>}
        {ultimo?.tipo==="excedente" && <p className="cg-aviso cg-aviso--bom" role="note"><Flame size={16}/><span><strong>{diaUltimo} você fez {plural(ultimo.aMais,"questão nova","questões novas")} além da meta.</strong> Os próximos dias ficaram mais leves.</span></p>}
        {semDias?<div className="cg-linha">
          <p className="cg-nota">{diaDaProva?"Hoje o cronograma não pede nada: só a prova. Boa prova.":"Você pode seguir treinando pelos filtros ou informar a próxima data para montar um plano novo."}</p>
          {encerrada && <><button type="button" className="cg-btn cg-btn--forte" onClick={aoAjustar}>Informar a próxima data</button><a className="cg-btn" href="#/treinar">Montar um treino</a></>}
        </div>:<div className="cg-passos">
          <div className={"cg-passo cg-passo--leitura"+(leituraFeita?" cg-passo--feito":"")}>
            <h3><b>1</b>{!diaLeitura||diaLeitura.deHoje?"Leia antes":`Leitura para ${diaSemana(diaLeitura.data)}`}<small>resumos dos temas {diaLeitura?.deHoje===false?"que vêm":"de hoje"}</small></h3>
            {!diaLeitura?<p className="cg-nota">Sem questões agendadas: aproveite para reler um resumo na <a className="cg-link" href="#/resumos">Biblioteca</a>.</p>
              :resumos===null?<p className="cg-nota" aria-busy="true">Procurando os resumos deste dia…</p>
              :!leitura.length?<p className="cg-nota">Os temas {diaLeitura.deHoje?"de hoje":"desse dia"} ainda não têm resumo próprio. Veja a <a className="cg-link" href="#/resumos">Biblioteca</a>.</p>
              :<ListaResumos destaque itens={leitura} total={diaLeitura.total}/>}
            {leitura.length>0 && <div className="cg-linha"><button type="button" className="cg-mini" title="Os resumos servem para estudo, não para atendimento." aria-pressed={leituraFeita} onClick={()=>aoMarcar({leitura:!leituraFeita})}>{leituraFeita?"Leitura feita · desfazer":"Marcar leitura como feita"}</button></div>}
            <FlashcardsDoDia agora={agora} ids={treino} porId={porId}/>
          </div>
          <div className={"cg-passo cg-questoes"+(metaFeita?" cg-passo--feito":"")}>
            <h3><b>2</b>{folgaHoje?"Sem questões hoje":!treino.length?"Questões de hoje":naRetaFinal?`${plural(dia.revisar.length,"questão","questões")} para rever`:dia.revisar.length?`${dia.novas.length} novas + ${dia.revisar.length} para rever`:plural(dia.novas.length,"questão nova","questões novas")}
              <small>{cargaHoje>0?`${p.usadas} de ${cargaHoje} feitas`+(treino.length?` · cerca de ${tempo(minutosDe(treino.length,p.minutosQuestao))}`:""):"nenhuma agendada"}</small></h3>
            {treino.length>0 && <ul className="cg-areas">{temasHoje.slice(0,TEMAS_HOJE).map(i=><li key={i.nome} style={tinta(i.nome)}><b>{i.n}</b><span><strong>{i.nome}</strong><small>{assuntosDe(treino,porId,i.nome,2).join(" · ")}</small></span></li>)}</ul>}
            {treino.length>0 && temasHoje.length>TEMAS_HOJE && <details className="cg-mais"><summary>Mais {plural(temasHoje.length-TEMAS_HOJE,"tema","temas")} hoje</summary>
              <ul className="cg-areas cg-areas--mini">{temasHoje.slice(TEMAS_HOJE).map(i=><li key={i.nome} style={tinta(i.nome)}><b>{i.n}</b><span><strong>{i.nome}</strong></span></li>)}</ul></details>}
            <p className="cg-nota">{folgaHoje?"Dia de descanso: a meta foi espalhada pelos outros dias. Se quiser estudar, adiante o próximo dia."
              :metaFeita?(p.usadas>=capacidade?"O tempo de hoje foi preenchido.":"Meta concluída.")+" Se quiser, adiante questões dos próximos dias."
              :naRetaFinal?"Período reservado para revisar: as questões novas ficam de fora."
              :treino.length?"As revisões vêm primeiro.":"Nada vence hoje e não há questões novas agendadas."}
              {miniHoje?` Hoje é dia de mini-simulado de ${TAMANHO_MINI} questões${miniFeitoHoje?" (feito)":""}.`:""}</p>
            <div className="cg-linha">
              {Acao("cg-ir--claro")}
              {!pendente && treino.length>DIA_CURTO && <button type="button" className="cg-btn" onClick={()=>iniciar(treino.slice(0,DIA_CURTO),"treino",{tipo:"curto"})} title="Abre só as 10 primeiras de hoje. O resto continua no dia.">Pouco tempo? Só {DIA_CURTO}</button>}
              {miniHoje && !miniFeitoHoje && (treino.length>0||pendente) && <button type="button" className="cg-btn" onClick={abrirMini}>{retomarMini?"Retomar mini-simulado":"Mini-simulado"}</button>}
            </div>
          </div>
        </div>}
      </section>

      {/* 3. O calendário: a semana, com o mês a um toque */}
      {!semDias && <Calendario marcas={painel.marcas} opcoes={painel.opcoes} p={p} plano={plano} feitos={feitos} inicio={inicio} porId={porId} resumos={resumos} lidos={lidos}
        vistaSalva={painel.vista==="mes"?"mes":"semana"} aoMudarVista={vista=>aoPainel({vista})} botaoHoje={Acao("cg-ir--claro")} aoFazer={(ids,alvo)=>iniciar(ids,"treino",{tipo:"adiantar",alvo,reservar:true})}/>}

      {/* 4. Erros, extras e previsão, lado a lado */}
      <section className="cg-caixa cg-col-4" aria-labelledby="cg-erros-titulo">
        <h2 className="cg-caixa__titulo" id="cg-erros-titulo">Refaça o que errou <small>{erros.pendentes.length?`${plural(erros.pendentes.length,"questão","questões")} com a última resposta errada`:erros.resolvidos?`você resolveu ${plural(erros.resolvidos,"erro","erros")} nas últimas duas semanas`:"nenhum erro pendente"}</small></h2>
        {erros.pendentes.length>0 && <>
          <ul className="cg-erros">{erros.dias.slice(0,5).map(d=>{
            const rot=d.chave===hoje?"hoje":d.chave===ontem?"ontem":`${SEM3[diaDaSemana(d.chave)]} ${curta(d.chave)}`;
            return <li key={d.chave}><button type="button" onClick={()=>iniciar(d.ids.slice(0,40),"treino",{tipo:"erros"})} aria-label={`Refazer ${plural(d.ids.length,"erro","erros")} de ${rot}`}><b>{d.ids.length}</b>{rot}</button></li>;
          })}</ul>
          <button type="button" className="cg-btn cg-btn--forte" onClick={()=>iniciar(erros.pendentes.slice(0,TAMANHO_REVANCHE),"treino",{tipo:"erros"})}><RotateCcw size={15}/> Refazer {Math.min(TAMANHO_REVANCHE,erros.pendentes.length)}</button>
          <p className="cg-nota">Acertou, sai da fila.</p>
        </>}
      </section>

      <section className="cg-caixa cg-col-4" aria-labelledby="cg-extras-titulo">
        <h2 className="cg-caixa__titulo" id="cg-extras-titulo">{naRetaFinal?"Para a reta final":"Mais para hoje"} <small>fora da meta do dia</small></h2>
        <ul className="cg-extras">
          {comecando && <Extra Icone={Compass} titulo="Diagnóstico inicial" nota={`${TAMANHO_DIAGNOSTICO} questões de todos os temas, para o plano conhecer você`} rotulo="fazer" aoClicar={()=>{const ids=idsDiagnostico(questoes,dados);if(ids.length)iniciar(ids,"treino",{tipo:"diagnostico"})}}/>}
          {naRetaFinal && vespera && <Extra Icone={Flame} titulo="Aquecimento de véspera" nota="poucas questões que você já acertou" rotulo="fazer" aoClicar={()=>abrirFinal(idsAquecimento(questoes,dados))}/>}
          {naRetaFinal && erros.pendentes.length>0 && <Extra Icone={Target} titulo="Erros que mais importam" nota="dos assuntos que mais caem" rotulo="fazer" aoClicar={()=>abrirFinal(errosPrioritarios(questoes,dados))}/>}
          {naRetaFinal && media!==null && <Extra Icone={RotateCcw} titulo="Revisão dirigida" nota="seus dois temas de menor acerto" rotulo="fazer" aoClicar={()=>abrirFinal(idsRevisaoDirigida(questoes,dados,p).ids)}/>}
          <li><img className="cg-selo-mini" src={selo} alt="" width={22} height={22} decoding="async" loading="lazy"/><span><strong>Mini-simulado{miniFeitoHoje?" · feito":""}</strong><small>{mini.length>=TAMANHO_MINI?`${TAMANHO_MINI} questões já vistas, com tempo`:`abre com ${TAMANHO_MINI} questões respondidas`}</small></span>{!miniFeitoHoje && !miniHoje && mini.length>=TAMANHO_MINI && <button type="button" className="cg-mini" onClick={abrirMini}>{retomarMini?"retomar":"fazer"}</button>}</li>
          {!naRetaFinal && <li><History size={16}/><span><strong>Prova inteira</strong><small>uma edição do TEP</small></span><a className="cg-mini" href="#/treinar/provas">abrir</a></li>}
          {parados.slice(0,2).map(e=><Extra key={e.nome} Icone={Clock3} titulo={`${e.nome} está parado`} nota={`${e.dias} dias sem resposta`} rotulo="reativar" aoClicar={()=>iniciar(idsDoTema(questoes,dados,e.nome),"treino",{tipo:"tema"})}/>)}
        </ul>
        {!semDias && !naRetaFinal && p.dias.slice(1).some(d=>d.novas.length) && <div className="cg-linha cg-linha--sep"><span className="cg-nota">Adiantar novas:</span>{[10,20,30].map(n=><button key={n} type="button" className="cg-mini" aria-label={`Adiantar ${n} questões novas dos próximos dias`} onClick={()=>iniciar(p.dias.slice(1).flatMap(d=>d.novas).slice(0,n),"treino",{tipo:"extra",extra:n})}>+{n}</button>)}</div>}
      </section>

      <section className="cg-caixa cg-col-4" aria-labelledby="cg-previsao-titulo">
        <h2 className="cg-caixa__titulo" id="cg-previsao-titulo">Previsão no seu ritmo</h2>
        <Previsao p={p} plano={plano} prev={prev} naRetaFinal={naRetaFinal} semDias={semDias}/>
        {p.ate!==null && p.ate>0 && p.pendentes>0 && <p className="cg-nota"><strong>Até a prova</strong> · {p.fora>0?<>cabem {Math.round(100*(p.pendentes-p.fora)/p.pendentes)}% das questões novas no seu ritmo</>:"cabem todas as questões novas que faltam"}</p>}
      </section>

      {/* 5. Um gráfico por vez, com a semana ao lado */}
      <section className="cg-caixa cg-col-7" aria-labelledby="cg-g-titulo">
        <header className="cg-caixa__cabeca cg-caixa__cabeca--quebra">
          <h2 className="cg-caixa__titulo" id="cg-g-titulo">Seu ritmo <small>{visao==="ritmo"?"14 dias; a linha é o que cabe no seu tempo":visao==="acerto"?"14 dias; a tracejada é a sua média":"questões do TEP já vistas, o plano e a projeção"}</small></h2>
          <span className="cg-pilulas" role="group" aria-label="O que o gráfico mostra">{VISOES.map(([v,nome])=><button key={v} type="button" className="cg-pilula cg-pilula--mini" aria-pressed={visao===v} onClick={()=>verGrafico(v)}>{nome}</button>)}</span>
        </header>
        {visao==="ritmo"?<GraficoRitmo feitos={feitos} plano={plano} hoje={hoje} meta={capacidade}/>
          :visao==="acerto"?<GraficoAcerto feitos={feitos} hoje={hoje} media={media}/>
          :<GraficoProgresso feitos={feitos} p={p} inicio={inicio} ritmo={prev.ritmo} fim={semDias?null:fimDasNovas(p,plano)}/>}
      </section>
      <section className="cg-caixa cg-col-5" aria-labelledby="cg-sete">
        <h2 className="cg-caixa__titulo" id="cg-sete">Últimos 7 dias <small>comparados com os 7 anteriores</small></h2>
        <Resumo14 minutos={p.minutosQuestao} feitos={feitos} plano={plano} hoje={hoje}/>
        <h3 className="cg-rotulo cg-linha--sep">Constância {const14.aderencia!==null && <small>{const14.aderencia}% dos dias de estudo com 5 questões ou mais</small>}</h3>
        <ol className="cg-const">{const14.ultimos.map(d=>{
          const descricao=`${SEM3[diaDaSemana(d.dia)]} ${curta(d.dia)}: ${d.estado==="folga"?"folga":d.estado==="antes"?"antes do primeiro estudo":plural(d.n,"questão","questões")}`;
          return <li key={d.dia} className={`cg-const--${d.estado}`} title={descricao}><i aria-hidden="true"/><small aria-hidden="true">{SEM3[diaDaSemana(d.dia)][0]}</small><span className="cg-so-leitor">{descricao}</span></li>;
        })}</ol>
      </section>

      {/* 6. Temas e assuntos em risco */}
      <section className="cg-caixa cg-col-7" aria-labelledby="cg-areas-titulo">
        <h2 className="cg-caixa__titulo" id="cg-areas-titulo">Desempenho por tema <small>onde vale mais melhorar primeiro{media!==null?`; o traço é a sua média, ${media}%`:""}</small></h2>
        <div className="cg-tabela" role="table" aria-label="Desempenho por tema">
          <div className="cg-tabela__cab" role="row"><span role="columnheader">Tema</span><span role="columnheader">Acerto</span><span role="columnheader">Já vistas</span><span role="columnheader" className="cg-so-leitor">Ação</span></div>
          {(todosTemas?temas:temas.slice(0,TEMAS_TABELA)).map(a=><div key={a.nome} className={`cg-tabela__linha cg-sit--${a.situacao}`} role="row" style={tinta(a.nome)}>
            <span role="cell" className="cg-tabela__nome"><i aria-hidden="true"/><strong>{a.nome}</strong><em>{({melhorar:"melhorar","na-media":"na média",forte:"forte","sem-dados":"sem dados"})[a.situacao]}</em></span>
            <span role="cell" className="cg-tabela__barra">{a.acerto!==null?<>
              <span className="cg-trilho" aria-hidden="true"><i style={{width:a.acerto+"%"}}/>{media!==null && <u style={{left:media+"%"}}/>}</span>
              <b>{a.acerto}%</b></>:<small>menos de 3 respostas</small>}</span>
            <span role="cell" className="cg-tabela__vistas"><b>{a.cobertura}%</b></span>
            <span role="cell"><button type="button" className="cg-mini" onClick={()=>iniciar(idsDoTema(questoes,dados,a.nome),"treino",{tipo:"tema"})} aria-label={`Treinar 15 questões de ${a.nome}`}>treinar 15</button></span>
          </div>)}
        </div>
        {temas.length>TEMAS_TABELA && <button type="button" className="cg-btn cg-btn--curto" aria-expanded={todosTemas} onClick={()=>mostrarTemas(!todosTemas)}>{todosTemas?"Mostrar menos":"Mostrar todos os temas"}</button>}
        {!semDias && p.dias.some(d=>d.novas.length) && <details className="cg-linha--sep"><summary>O que ainda vem no plano</summary><FaltaPorTema p={p}/></details>}
      </section>
      <section className="cg-caixa cg-col-5" aria-labelledby="cg-risco-titulo">
        <h2 className="cg-caixa__titulo" id="cg-risco-titulo">Assuntos em risco <small>menos de 65% de acerto em 3 respostas ou mais</small></h2>
        {riscos.length?<ul className="cg-riscos">{riscos.slice(0,6).map(r=><li key={r.tema+r.assunto}>
          <span><strong>{r.assunto}</strong><small>{r.tema} · {r.vistas} respondidas</small></span>
          <b className="cg-riscos__pct">{r.acerto}%</b>
          <button type="button" className="cg-mini" onClick={()=>treinarAssunto(r)} aria-label={`Treinar ${r.assunto}`}>treinar</button>
        </li>)}</ul>:<p className="cg-nota">Nenhum assunto nessa faixa por enquanto.</p>}
        {cegos.length>0 && <><h3 className="cg-rotulo cg-linha--sep">Caem no TEP e você ainda não viu</h3>
          <ul className="cg-cegos">{cegos.map(c=><li key={c.tema+c.assunto}><button type="button" className="cg-mini" onClick={()=>treinarAssunto(c)} aria-label={`Treinar ${c.assunto}, de ${c.tema}`}>{c.assunto}</button></li>)}</ul></>}
      </section>

      {/* 7. Como funciona e os ajustes */}
      <ComoFunciona plano={plano} p={p} capacidade={capacidade}/>
      <Ajustes plano={plano} p={p} opcoes={painel.opcoes} simular={simular} aoOpcoes={aoOpcoes} agora={agora} aoAjustar={aoAjustar} aoMudar={aoMudar} aoAbandonar={aoAbandonar}/>
    </div>
    <p className="cg-nota cg-rodape">Horário de Brasília. Questões novas: objetivas do TEP até 2019 com gabarito da banca. As revisões incluem outras provas já respondidas.</p>
  </div>;
}

function Extra({Icone,titulo,nota,rotulo,aoClicar}:{Icone:LucideIcon;titulo:string;nota:string;rotulo:string;aoClicar:()=>void}){
  return <li><Icone size={16}/><span><strong>{titulo}</strong><small>{nota}</small></span><button type="button" className="cg-mini" onClick={aoClicar} aria-label={rotulo+": "+titulo}>{rotulo}</button></li>;
}

function Indicador({rotulo,valor,nota,tom}:{rotulo:string;valor:string;nota:string;tom?:"aviso"}){
  return <div className={"cg-ind"+(tom?" cg-ind--"+tom:"")}><dt>{rotulo}</dt><dd><b>{valor}</b><small>{nota}</small></dd></div>;
}

function Anel({pct,rotulo,children}:{pct:number;rotulo:string;children:ReactNode}){
  const r=26,c=2*Math.PI*r;
  return <div className="cg-anel" role="img" aria-label={rotulo}>
    <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r={r} className="cg-anel__fundo"/><circle cx="32" cy="32" r={r} className="cg-anel__valor" strokeDasharray={`${Math.max(0,Math.min(100,pct))/100*c} ${c}`} transform="rotate(-90 32 32)"/></svg>
    <span>{children}</span>
  </div>;
}

/** A estrada: as etapas do plano em pílulas que quebram de linha (nenhum nome é cortado). */
function Estrada({etapas:lista,hoje,plano}:{etapas:ReturnType<typeof etapas>;hoje:string;plano:Plano}){
  const inicio=lista[0].de,prova=plano.dataProva;
  const pos=Math.min(100,Math.max(0,diasEntre(inicio,hoje)/Math.max(1,diasEntre(inicio,prova))*100));
  const atual=lista.findIndex(t=>hoje>=t.de && hoje<t.ate);
  const [aberta,abrir]=useState<string|null>(null);
  const mostrada=lista.find(t=>t.id===aberta);
  const textos={
    novas:<>As revisões do dia entram primeiro e o tempo que sobra vai para questões novas do TEP, com prioridade para os temas em que você erra ou tem dúvida. O plano divide o que falta pelos dias de estudo até {plano.retaFinal?"a reta final":"a véspera"}.</>,
    p1:<>Comece pelos assuntos prioritários do plano.</>,
    p2:<>Continue os temas previstos e retome os erros recentes.</>,
    p3:<>Complete as questões restantes antes da revisão.</>,
    revisao:<>Retome as questões que ainda precisam de revisão.</>,
    modo:<>Os últimos {Math.min(7,plano.retaFinal)} dias antes da prova: sem questão nova. Cada dia traz só as revisões que vencem, com os erros primeiro.</>,
    prova:<>No dia ({longa(prova)}) o cronograma não pede nada: só a prova. Depois dela você informa a próxima data quando quiser.</>
  };
  return <div className="cg-estrada">
    <div className="cg-estrada__barra" aria-hidden="true">
      {lista.slice(0,-1).map((t,i)=><i key={t.id} className={i<atual?"cg-feita":i===atual?"cg-atual":""} style={{flexGrow:Math.max(1,diasEntre(t.de,t.ate))}}/>)}
      <span className="cg-estrada__voce" style={{left:pos+"%"}}/>
    </div>
    <ol className="cg-estrada__etapas">
      {lista.map((t,i)=><li key={t.id}><button type="button" className={"cg-etapa"+(i<atual?" cg-etapa--feita":i===atual?" cg-etapa--atual":"")} aria-expanded={aberta===t.id} onClick={()=>abrir(aberta===t.id?null:t.id)}>
        <b>{t.nome}</b><small>{i===atual?"você está aqui":t.id==="prova"?curta(t.de):"a partir de "+curta(t.de)}</small>
      </button></li>)}
    </ol>
    {mostrada && <p className="cg-estrada__texto" aria-live="polite"><b>{mostrada.nome}{mostrada.id!=="prova"?` (${curta(mostrada.de)} a ${curta(somarDias(mostrada.ate,-1))})`:""}.</b> {textos[mostrada.id]}</p>}
  </div>;
}

function Previsao({p,plano,prev,naRetaFinal,semDias}:{p:Roteiro;plano:Plano;prev:ReturnType<typeof previsao>;naRetaFinal:boolean;semDias:boolean}){
  if(semDias) return <p className="cg-nota">Sem plano ativo: a previsão volta quando houver uma data de prova futura.</p>;
  if(naRetaFinal) return <p className="cg-nota">As questões novas terminaram: agora o plano é de revisão.</p>;
  if(p.pendentes===0) return <p className="cg-nota"><b>Você respondeu todas as questões do banco do plano.</b> Mantenha a revisão em dia.</p>;
  if(prev.ritmo===null || !prev.termina) return <p className="cg-nota">Ainda sem questões novas nos últimos 7 dias para medir o seu ritmo. O plano pede <b>{plural(prev.precisa,"questão nova","questões novas")} por dia</b> (cerca de {tempo(minutosDe(Math.max(1,prev.precisa),p.minutosQuestao))}){prev.limite?<> e a última questão nova entra em {curta(prev.limite)}</>:null}.</p>;
  const atrasa=(prev.folga??0)<0;
  const ritmo=String(prev.ritmo).replace(".",",");
  return <>
    <p className={"cg-previsao"+(atrasa?" cg-previsao--aviso":"")}><b>{curta(prev.termina)}{prev.termina.slice(0,4)!==p.hoje.slice(0,4)?"/"+prev.termina.slice(0,4):""}</b><span>{prev.folga===null?"é quando as questões novas acabam":atrasa?`${-prev.folga} dias depois do prazo das novas (${curta(prev.limite!)})`:`${prev.folga} dias antes do prazo das novas (${curta(prev.limite!)})`}</span></p>
    <p className="cg-nota">Mantendo <b>{ritmo} questões novas por dia de estudo</b>, a média dos últimos 7 dias. {atrasa?<>Para fechar no prazo, o plano pede <b>{prev.precisa} por dia</b>{p.fora>0?"; o que não cabe no seu tempo diário fica de fora":""}.</>:prev.folga!==null?<>O plano pede {prev.precisa} por dia: você está com folga.</>:null}</p>
    {atrasa && <details className="cg-linha--sep">
      <summary>Como recuperar o atraso</summary>
      <ul className="cg-extras">
        <li><span><strong>Manter meu ritmo</strong><small>Cerca de {ritmo} novas por dia de estudo. Neste ritmo, o banco acaba em {porExtenso(prev.termina)}.</small></span></li>
        <li><span><strong>Seguir a meta do plano</strong><small>{prev.precisa} novas por dia de estudo, dentro do limite de {plano.novas} e dos seus {tempo(plano.minutos)} diários.</small></span></li>
        <li><span><strong>Rever tempo e folgas</strong><small>Mais tempo por dia ou uma folga a menos mudam a meta na hora.</small></span></li>
      </ul>
    </details>}
  </>;
}

function ComoFunciona({plano,p,capacidade}:{plano:Plano;p:Roteiro;capacidade:number}){
  const perguntas:{p:string;r:ReactNode}[]=[
    {p:"Quais questões eu faço hoje?",r:<>As do passo 2. Primeiro entram as <b>revisões que vencem hoje</b> (os erros na frente) e, no tempo que sobra, <b>questões novas do TEP</b>. Em um dia normal, cabem até {capacidade} questões, com uma estimativa de {porQuestao(p.minutosQuestao)} por questão. Nos dias de plantão, vale o limite do dia leve.</>},
    {p:"Como as questões novas são escolhidas?",r:<>Só objetivas do TEP até 2019 com gabarito da banca que você ainda não respondeu. Temas maiores no acervo e temas em que você erra ou tem dúvida recebem mais questões.</>},
    {p:"E se eu não terminar o dia?",r:<>Nada se perde. O que faltou volta para a fila e o plano divide de novo pelos dias que restam{p.ate!==null?", sempre dentro do seu tempo diário e do limite de novas":""}. Se não couber tudo até a prova, a previsão avisa quantas ficam de fora.</>},
    {p:"E se eu fizer a mais?",r:<>O que você responder sai da fila. No calendário dá para fazer agora as questões de qualquer dia, e os dias seguintes ficam mais leves.</>},
    {p:"Onde entram os erros e as revisões?",r:<>Cada resposta agenda a volta da questão conforme a sua confiança: chute volta cedo, certeza espaça mais, erro volta já. O teto de revisões por dia empurra o excesso para o próximo dia com espaço. "Refaça o que errou" reúne as questões cuja última resposta foi errada.</>},
    {p:"O que é o mini-simulado?",r:<>{TAMANHO_MINI} questões que você já viu, cronometradas, com os erros e as dúvidas primeiro. A cada 14 dias, o calendário reserva tempo para o mini-simulado se for um dia normal de estudo, fora da reta final, com tempo suficiente e questões disponíveis.</>},
    ...(plano.dataProva && plano.retaFinal?[{p:"Como é a reta final?",r:<>Nos últimos {plano.retaFinal} dias antes da prova acabam as questões novas: cada dia traz só as revisões que vencem. Dá para desligar ou mudar o tamanho em "Data, ritmo e folgas".</>}]:[]),
    {p:"Folga e dia da prova?",r:<>Dia de folga não tem meta nem revisão. No dia da prova o cronograma não pede nada. Sem data informada, o plano segue pelo tempo diário, sem contar os dias.</>}
  ];
  return <section className="cg-caixa cg-col-7" id="como-funciona" aria-labelledby="cg-como-titulo">
    <h2 className="cg-caixa__titulo" id="cg-como-titulo">Como o cronograma funciona <small>com os números do seu plano</small></h2>
    <div className="cg-faq">{perguntas.map(x=><details key={x.p}><summary>{x.p}<ChevronDown size={14}/></summary><p>{x.r}</p></details>)}</div>
  </section>;
}

function Ajustes({plano,p,opcoes,simular,aoOpcoes,agora,aoAjustar,aoMudar,aoAbandonar}:{plano:Plano;p:Roteiro;opcoes:Opcoes;simular:(o:Opcoes)=>Roteiro;aoOpcoes:(o:Opcoes)=>void;agora:number;aoAjustar:()=>void;aoMudar:(parte:Partial<Plano>)=>void;aoAbandonar:()=>void}){
  const [hora,definirHora]=useState(7);
  function baixar(){
    const url=URL.createObjectURL(new Blob([gerarIcs(p,hora,agora)],{type:"text/calendar;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="cronograma-ped-questoes.ics";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  const segunda=segundaDe(p.hoje),dificil=opcoes.semanasDificeis.includes(segunda);
  const trocada:Opcoes={...opcoes,semanasDificeis:dificil?opcoes.semanasDificeis.filter(d=>d!==segunda):[...opcoes.semanasDificeis,segunda].sort()};
  // A conta da semana difícil só roda quando a pessoa pergunta por ela.
  const [efeito,verEfeito]=useState<ReturnType<typeof efeitoDaSemana>|null>(null);
  const folgaDe=(dia:number)=>plano.folgas.includes(dia);
  return <section className="cg-caixa cg-col-5" aria-labelledby="cg-ajustes-titulo">
    <h2 className="cg-caixa__titulo" id="cg-ajustes-titulo">Ajustes do plano <small>mudam na hora; o histórico continua</small></h2>
    <ul className="cg-ajustes">
      <li className="cg-ajuste cg-ajuste--folgas"><span><strong>Dias de folga</strong><small>sem meta e sem revisão</small></span>
        <span className="cg-pilulas">{[1,2,3,4,5,6,0].map(d=><button key={d} type="button" className="cg-pilula cg-pilula--mini" aria-pressed={folgaDe(d)} aria-label={SEMANA[d]+(folgaDe(d)?": folga":": dia de estudo")}
          disabled={!folgaDe(d) && plano.folgas.length>=6} onClick={()=>aoMudar({folgas:folgaDe(d)?plano.folgas.filter(x=>x!==d):[...plano.folgas,d]})}>{SEM3[d]}</button>)}</span></li>
      {(p.ate===null||p.ate>0) && <li><button type="button" role="switch" aria-checked={dificil} className="cg-ajuste cg-chave" onClick={()=>dificil?(verEfeito(null),aoOpcoes(trocada)):verEfeito(efeito?null:efeitoDaSemana(p,simular(trocada),segunda))}>
        <span><strong>Semana difícil</strong><small>só o dia mínimo até domingo; o resto é redistribuído</small></span><i aria-hidden="true"><i/></i></button>
        {efeito && !dificil && <div className="cg-aviso cg-efeito" role="status"><Clock3 size={16}/><span>Esta semana passa de {efeito.semanaAntes} para <b>{plural(efeito.semanaDepois,"questão","questões")}</b>.{efeito.cotaDepois!==efeito.cotaAntes && <> Depois dela, {efeito.cotaDepois} novas por dia em vez de {efeito.cotaAntes}.</>}{efeito.foraDepois>efeito.foraAntes && " Parte das novas deixa de caber até a prova."}
          <span className="cg-linha"><button type="button" className="cg-mini" onClick={()=>{verEfeito(null);aoOpcoes(trocada)}}>Marcar a semana</button><button type="button" className="cg-mini" onClick={()=>verEfeito(null)}>Cancelar</button></span></span></div>}</li>}
      {!!plano.dataProva && p.ate!==null && p.ate>0 && <li><button type="button" role="switch" aria-checked={plano.retaFinal>0} className="cg-ajuste cg-chave" onClick={()=>aoMudar({retaFinal:plano.retaFinal?0:7})}>
        <span><strong>Reta final só de revisão</strong><small>{plano.retaFinal?`os últimos ${plano.retaFinal} dias sem questões novas`:"questões novas até a véspera"}</small></span><i aria-hidden="true"><i/></i></button></li>}
      {p.dias.some(d=>d.novas.length+d.revisar.length>0) && <li className="cg-ajuste"><span><strong>Levar para o calendário do celular</strong><small>cada dia vira um compromisso com lembrete</small></span>
        <span className="cg-linha"><select value={hora} aria-label="Horário do lembrete" onChange={e=>definirHora(+e.target.value)}><option value={7}>7h</option><option value={12}>12h</option><option value={19}>19h</option></select><button type="button" className="cg-mini" onClick={baixar}>baixar</button></span></li>}
      <li className="cg-ajuste"><span><strong>Abandonar o cronograma</strong><small>o plano volta ao começo; as respostas e as revisões continuam salvas</small></span><button type="button" className="cg-mini" onClick={aoAbandonar}>abandonar</button></li>
    </ul>
    <p className="cg-linha cg-linha--sep">
      <button type="button" className="cg-btn" onClick={aoAjustar}><Pencil size={14}/> Data, ritmo e folgas</button>
      <a className="cg-btn" href="#/desempenho"><ChartNoAxesColumn size={14}/> Desempenho completo</a>
    </p>
  </section>;
}

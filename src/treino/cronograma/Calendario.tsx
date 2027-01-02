import {useMemo,useState,type ReactNode} from "react";
import {ArrowLeft,ArrowRight,CalendarDays} from "lucide-react";
import {diaCivil,chaveCivil,diaDaSemana,somarDias} from "../../util/dia";
import type {DiaFeito,Roteiro} from "../plano/painel";
import type {Marca,Opcoes} from "./estado";
import type {Plano} from "../ritmo";
import type {Questao} from "../tipos";
import {SEM3,assuntosDe,corDoTema,curta,longa,minutosDe,plural,resumosDoDia,temasDoDia,tempo,tinta,type Resumo} from "./apoio";
import {ListaResumos} from "./Resumos";
import selo from "../../arte/cronograma/mini-simulado.webp";

type Estado="fora"|"folga"|"feito"|"vazio"|"plano"|"final"|"dia";
const FASES={novas:"",revisao:"revisão dirigida",prova:"modo prova",vespera:"véspera"};
const TIPOS={folga:"",estudo:"",leve:"dia leve",dificil:"semana difícil"};
type Celula={chave:string;outro:boolean;hoje:boolean;passado:boolean;plano:Roteiro["dias"][number]|null;feito:DiaFeito|null;estado:Estado;mini:boolean};
const segundaDe=(chave:string)=>somarDias(chave,-((diaDaSemana(chave)+6)%7));
const mesDe=(chave:string)=>chave.slice(0,7);
const somarMes=(mes:string,n:number)=>{const d=new Date(+mes.slice(0,4),+mes.slice(5,7)-1+n,1);return chaveCivil(d).slice(0,7)};
const F_MES=new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric"});

/** O calendário do plano: a semana como vista de entrada, o mês a um toque, e o detalhe do dia escolhido. */
export function Calendario({p,plano,feitos,inicio,porId,resumos,lidos,marcas,opcoes,vistaSalva,aoMudarVista,botaoHoje,aoFazer}:{
  p:Roteiro;plano:Plano;feitos:Map<string,DiaFeito>;inicio:string;porId:Map<string,Questao>;resumos:Resumo[]|null;lidos:string[];marcas:Record<string,Marca>;opcoes:Opcoes;
  vistaSalva:"semana"|"mes";aoMudarVista:(v:"semana"|"mes")=>void;botaoHoje:ReactNode;aoFazer?:(ids:string[],data:string)=>void
}){
  const hoje=p.hoje,prova=plano.dataProva&&plano.dataProva>=hoje?plano.dataProva:null;
  const fim=prova??p.dias[p.dias.length-1]?.data??hoje;
  const [vista,definirVista]=useState(vistaSalva);
  // Sem navegação explícita, a grade e a seleção acompanham a data do painel.
  const [fixada,fixar]=useState<{semana:string;mes:string;dia:string}|null>(null);
  const {semana,mes,dia:escolhida}=fixada??{semana:segundaDe(hoje),mes:mesDe(hoje),dia:hoje};
  const doPlano=useMemo(()=>new Map(p.dias.map(d=>[d.data,d])),[p.dias]);
  const naSemana=vista==="semana";
  const celulas=useMemo(()=>{
    const primeiro=naSemana?semana:segundaDe(mes+"-01");
    const lista:Celula[]=[];
    for(let i=0;i<(naSemana?7:42);i++){
      const chave=somarDias(primeiro,i),outro=!naSemana && mesDe(chave)!==mes;
      if(!naSemana && i>=35 && outro) break;
      const plano_=doPlano.get(chave)??null,feito=feitos.get(chave)??null,passado=chave<hoje;
      const folga=plano.folgas.includes(diaDaSemana(chave));
      const estado:Estado=chave===prova?"dia":chave>fim||(passado&&chave<inicio&&!feito)?"fora":passado?(feito?"feito":folga?"folga":"vazio")
        :plano_?.folga?"folga":plano_?.final?"final":plano_?"plano":"fora";
      lista.push({chave,outro,hoje:chave===hoje,passado,plano:plano_,feito,estado,mini:chave>=hoje&&estado==="plano"&&!!plano_?.mini});
    }
    return lista;
  },[naSemana,semana,mes,doPlano,feitos,plano.folgas,hoje,inicio,prova,fim]);
  const sel=celulas.find(c=>c.chave===escolhida)??celulas.find(c=>c.hoje)??celulas.find(c=>!c.outro)!;
  // Na vista mensal a grade também começa na segunda-feira.
  const inicioDaSemana=naSemana?0:Math.floor(celulas.indexOf(sel)/7)*7;
  const paraImprimir=celulas.slice(inicioDaSemana,inicioDaSemana+7);
  const doMes=celulas.filter(c=>!c.outro);
  const totais={agendadas:doMes.reduce((s,c)=>s+(c.passado||!c.plano?0:c.plano.novas.length+c.plano.revisar.length),0),
    feitas:doMes.reduce((s,c)=>s+(c.feito?.n??0),0),estudo:doMes.filter(c=>!c.passado&&(c.estado==="plano"||c.estado==="final")).length};
  const primeiraSemana=segundaDe(inicio<hoje?inicio:hoje),ultimaSemana=segundaDe(fim);
  const ir=(n:number)=>fixar({semana:naSemana?somarDias(semana,7*n):semana,mes:naSemana?mes:somarMes(mes,n),dia:escolhida});
  const fimSemana=somarDias(semana,6);
  const tituloSemana=semana===segundaDe(hoje)?"Esta semana":`Semana de ${+semana.slice(8)}${mesDe(semana)!==mesDe(fimSemana)?"/"+semana.slice(5,7):""} a ${diaCivil(fimSemana).toLocaleDateString("pt-BR",{day:"numeric",month:"long"})}`;
  function trocar(){
    const nova=naSemana?"mes":"semana";
    if(fixada && naSemana) fixar({...fixada,mes:mesDe(sel.chave)});
    else if(fixada) fixar({...fixada,semana:segundaDe(sel.outro?(mesDe(hoje)===mes?hoje:mes+"-01"):sel.chave)});
    definirVista(nova);aoMudarVista(nova);
  }
  const marco=opcoes.provaExtra&&opcoes.provaExtra.data>=hoje?opcoes.provaExtra:null;
  const etiqueta=(c:Celula)=>c.passado||!c.plano?"":FASES[c.plano.fase]||TIPOS[c.plano.tipo];
  const n=(c:Celula)=>c.passado?c.feito?.n??0:c.plano?c.plano.novas.length+c.plano.revisar.length:0;
  const texto=(c:Celula)=>c.estado==="folga"?"folga":c.estado==="dia"?"PROVA":c.estado==="vazio"?"sem estudo":c.estado==="fora"?""
    :n(c)?n(c)+(c.passado?" feitas":c.estado==="final"?" de revisão":" questões"):c.estado==="final"?FASES[c.plano!.fase]:c.hoje&&p.feitasHoje?"feito":"livre";
  const curto=(c:Celula)=>c.estado==="vazio"?"0":c.estado==="dia"?"prova":c.estado==="folga"?"folga":n(c)?String(n(c)):c.estado==="final"?"final":"";
  const itens=(c:Celula)=>c.passado?temasDoDia(c.feito?.temas??new Map()):temasDoDia(c.plano?.temas??new Map());
  const idsSel=sel.plano?[...sel.plano.revisar,...sel.plano.novas]:[];
  const resumosSel=useMemo(()=>sel.plano&&!sel.passado?resumosDoDia(resumos,sel.plano.temas,lidos):[],[resumos,sel.plano,sel.passado,lidos]);

  return <>
    <section className={`cg-caixa cg-mes cg-mes--${vista}`} id="calendario" aria-labelledby="cg-mes-titulo">
      <div className="cg-papel">
        <h1>Cronograma · TEP</h1>
        <p>{curta(paraImprimir[0].chave)} a {curta(paraImprimir[6].chave)}/{paraImprimir[6].chave.slice(0,4)}</p>
        <ol>{paraImprimir.map(c=><li key={c.chave}>
          <strong>{longa(c.chave)}</strong>
          <div>{texto(c)||"Sem tarefa"}{c.mini&&" · mini-simulado"}
            {c.estado!=="folga"&&itens(c).map(i=><p key={i.nome}><b>{i.n} · {i.nome}</b>
              {c.plano&&!c.passado&&<small>{assuntosDe([...c.plano.revisar,...c.plano.novas],porId,i.nome).join(" · ")}</small>}</p>)}
          </div>
        </li>)}</ol>
      </div>
      <header className="cg-caixa__cabeca">
        <h2 className="cg-caixa__titulo" id="cg-mes-titulo"><span className="cg-mes__nome">{naSemana?tituloSemana:F_MES.format(diaCivil(mes+"-01"))}</span>
          <small>{plural(totais.estudo,"dia","dias")} de estudo pela frente · {totais.agendadas} questões agendadas · {totais.feitas} feitas</small></h2>
        <div className="cg-linha">
          <button type="button" className="cg-mini" onClick={()=>ir(-1)} disabled={naSemana?semana<=primeiraSemana:mes<=mesDe(primeiraSemana)} aria-label={naSemana?"Semana anterior":"Mês anterior"}><ArrowLeft size={14}/></button>
          <button type="button" className="cg-mini" onClick={()=>fixar(null)}>hoje</button>
          <button type="button" className="cg-mini" onClick={()=>ir(1)} disabled={naSemana?semana>=ultimaSemana:mes>=mesDe(fim)} aria-label={naSemana?"Próxima semana":"Próximo mês"}><ArrowRight size={14}/></button>
          <button type="button" className="cg-btn cg-mes__troca" onClick={trocar} aria-pressed={!naSemana}><CalendarDays size={14}/> {naSemana?"Abrir o mês inteiro":"Voltar para a semana"}</button>
        </div>
      </header>
      <ol className="cg-mes__semana" aria-hidden="true">{[1,2,3,4,5,6,0].map(d=><li key={d}>{SEM3[d]}</li>)}</ol>
      <ol className="cg-mes__grade">
        {celulas.map(c=>{
          const lista=itens(c),topo=lista[0];
          return <li key={c.chave} className={c.outro?"cg-dia--outro":""}><button type="button" className={`cg-dia cg-dia--${c.estado}${c.hoje?" cg-dia--hoje":""}`}
            aria-pressed={sel.chave===c.chave} disabled={c.estado==="fora"} onClick={()=>fixar(c.hoje?null:{semana,mes,dia:c.chave})}
            aria-label={`${longa(c.chave)}: ${texto(c)||"sem tarefa"}${topo&&c.estado!=="folga"?", "+topo.nome:""}${etiqueta(c)?", "+etiqueta(c):""}${c.mini?", dia de mini-simulado":""}${marco?.data===c.chave?", "+marco.nome:""}`}>
            <span className="cg-dia__n"><span><b className="cg-dia__sem">{SEM3[diaDaSemana(c.chave)]} </b>{+c.chave.slice(8)}{c.hoje && <em> hoje</em>}</span>{c.mini && <img className="cg-selo-mini" src={selo} alt="" width={22} height={22} loading="lazy" decoding="async" draggable={false}/>}</span>
            {(etiqueta(c) || marco?.data===c.chave) && <span className="cg-dia__marca">{marco?.data===c.chave && <b>{marco.nome}</b>}{etiqueta(c) && c.estado!=="final" && <i>{etiqueta(c)}</i>}</span>}
            {lista.length>0 && c.estado!=="folga" && <span className="cg-dia__area">{lista.slice(0,naSemana?4:3).map(i=><span key={i.nome} style={tinta(i.nome)}>{naSemana && <b>{i.n} </b>}{i.nome}
              {naSemana && !c.passado && c.plano && <small>{assuntosDe([...c.plano.revisar,...c.plano.novas],porId,i.nome,2).join(" · ")}</small>}</span>)}
              {lista.length>(naSemana?4:3) && <small>+{lista.length-(naSemana?4:3)} {lista.length-(naSemana?4:3)===1?"tema":"temas"}</small>}
              {naSemana && c.passado && c.feito && c.feito.validas>0 && <small>{Math.round(100*c.feito.certas/c.feito.validas)}% de acerto</small>}</span>}
            <span className="cg-dia__pe"><span className="cg-largo">{texto(c)}</span><span className="cg-estreito">{curto(c)}</span></span>
            {lista.length>0 && c.estado!=="folga" && <span className="cg-dia__faixa" aria-hidden="true">{lista.map(i=><i key={i.nome} style={{flexGrow:i.n,background:corDoTema(i.nome)}}/>)}</span>}
          </button></li>;
        })}
      </ol>
      <p className="cg-legenda"><span className="cg-legenda--feito">feito</span><span className="cg-legenda--hoje">hoje</span><span className="cg-legenda--folga">folga</span>
        {plano.retaFinal>0 && prova && <span className="cg-legenda--reta">reta final</span>}{(opcoes.diasLeves.length>0 || opcoes.semanasDificeis.length>0) && <span className="cg-legenda--leve">dia leve ou semana difícil</span>}<span><img className="cg-selo-mini" src={selo} alt="" width={18} height={18} loading="lazy" decoding="async" draggable={false}/> mini-simulado</span><span>a faixa colorida mostra os temas do dia</span></p>
    </section>

    {/* Na semana, hoje já está inteiro na caixa "Hoje": o detalhe só abre para outro dia. */}
    {!(naSemana && sel.hoje) && <section className={"cg-caixa cg-diasel "+(naSemana?"cg-diasel--larga":"cg-col-4")} aria-live="polite" aria-label="O dia escolhido">
      <p className="cg-rotulo">{sel.hoje?"Hoje":sel.passado?"Dia que passou":"Dia escolhido"}</p>
      <h2 className="cg-caixa__titulo">{longa(sel.chave)}</h2>
      {sel.estado==="dia"?<p className="cg-nota"><b>O dia da prova.</b> Sem tarefa: só a prova. Boa prova.</p>
        :sel.passado?(sel.feito?<>
          <p className="cg-diasel__num"><b>{sel.feito.n}</b> {sel.feito.n===1?"questão respondida":"questões respondidas"}{marcas[sel.chave]?.meta?` de ${marcas[sel.chave].meta!.total} da meta`:""}{sel.feito.validas?<> · <b>{Math.round(100*sel.feito.certas/sel.feito.validas)}%</b> de acerto</>:null}</p>
          <ul className="cg-areas cg-areas--mini">{temasDoDia(sel.feito.temas).map(a=><li key={a.nome} style={tinta(a.nome)}><b>{a.n}</b><span><strong>{a.nome}</strong></span></li>)}</ul>
        </>:<p className="cg-nota">{sel.estado==="folga"?"Folga.":"Nenhuma questão nesse dia. O que estava previsto voltou para a fila e foi redistribuído."}</p>)
        :sel.estado==="folga"?<p className="cg-nota">Folga no seu plano: sem meta.</p>
        :sel.plano && idsSel.length>0?<>
          <p className="cg-diasel__num"><b>{idsSel.length}</b> {idsSel.length===1?"questão":"questões"} · cerca de {tempo(minutosDe(idsSel.length,p.minutosQuestao))}{etiqueta(sel)?" · "+etiqueta(sel):""}{sel.mini?" · dia de mini-simulado":""}</p>
          <p className="cg-nota">{sel.plano.revisar.length} para rever · {sel.plano.novas.length} novas{sel.plano.credito>0?` · você já fez ${plural(sel.plano.credito,"questão","questões")} deste dia`:""}{sel.plano.reservadas>0?` · ${plural(sel.plano.reservadas,"reservada","reservadas")} para este dia`:""}</p>
          {marco?.data===sel.chave && <p className="cg-nota"><b>{marco.nome}</b> é neste dia. O plano do TEP continua igual.</p>}
          <ul className="cg-areas cg-areas--mini">{temasDoDia(sel.plano.temas).map(i=><li key={i.nome} style={tinta(i.nome)}><b>{i.n}</b><span><strong>{i.nome}</strong><small>{assuntosDe(idsSel,porId,i.nome).join(" · ")}</small></span></li>)}</ul>
          {resumosSel.length>0 && <><p className="cg-rotulo cg-linha--sep">Resumos desse dia</p><ListaResumos itens={resumosSel} total={idsSel.length}/></>}
          <div className="cg-linha cg-linha--sep">{sel.hoje?botaoHoje:aoFazer && <button type="button" className="cg-btn cg-btn--forte" onClick={()=>aoFazer(idsSel,sel.chave)}>Fazer agora as questões deste dia</button>}</div>
          {!sel.hoje && aoFazer && <p className="cg-nota">O que você fizer conta para este dia; o resto continua nele. A meta de hoje não muda.</p>}
        </>:<p className="cg-nota">{sel.plano?.fase==="vespera"?"Véspera: só um aquecimento leve com o que você já acertou, tudo pronto e descanso.":sel.plano?.final?"Reta final: sem questões novas. Nenhuma revisão vence nesse dia.":sel.hoje&&p.feitasHoje?"A meta de hoje já foi feita.":sel.plano?.mini?"Dia de mini-simulado: ele ocupa o tempo do dia.":sel.plano?.credito?"Livre: você já adiantou as questões deste dia.":"Sem questões agendadas."}</p>}
    </section>}
  </>;
}

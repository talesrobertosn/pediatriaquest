import {useCallback,useEffect,useMemo,useState,type CSSProperties} from "react";
import {acervo} from "../treino/acervo";
import {ROTULO_FAIXA,ROTULO_MOTIVO,corDaNota,tintaDaNota,distribuicaoNotas,efeitoReescritas,ehNotaRuim,faixaDaNota,mediaFormatada,motivosSomados,
  notasPorSemana,ordenarResumos,resumoGeral,saldoNotas,type FaixaNota,type NotaRecente,type ResumoNota} from "../treino/notasComentario";
import type {Questao} from "../treino/tipos";
import {cliente} from "./questoes/administrador";
import {numero} from "./indicadores";
import "./notas.css";

type Nota=NotaRecente&{usuario?:string|null;comentario_em?:string|null};
import {estados,pendente,selecionarRelatos,type Relato} from "./triagem";
import {baixar} from "./pessoas";
type Leitura<T>={estado:"carregando"}|{estado:"falta"|"falha"}|{estado:"pronto";dados:T};

const TIPOS:Record<string,string>={gabarito:"Gabarito",enunciado:"Enunciado",imagem:"Imagem",comentario:"Comentário",outro:"Outro"};
const FAIXAS:[FaixaNota,string][]=[
  ["prioridade","Média abaixo de 6 com 3 notas ou mais, ou uma nota de 1 a 3 com mensagem. Reescrever primeiro."],
  ["atencao","Média abaixo de 7,5 ou notas muito espalhadas, ou uma nota de 5 ou menos quando ainda há poucas notas."],
  ["post","Média 9 ou mais, com 2 notas ou mais. Bom modelo de comentário e bom tema de post."],
  ["normal","As demais questões que já receberam nota."]
];
const quando=(d:string)=>new Date(d).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"});
const pct=(n:number,t:number)=>t?Math.round(100*n/t):0;
const editor=(id:string)=>"#/admin/questoes/"+encodeURIComponent(id);

function usarLista<T>(funcao:string,argumentos?:Record<string,unknown>){
  const [r,definir]=useState<Leitura<T[]>>({estado:"carregando"});
  const ler=useCallback(async(outros?:Record<string,unknown>)=>{
    try{
      const {data,error}=await (await cliente()).rpc(funcao,outros??argumentos);
      if(error||!Array.isArray(data)){
        if(!outros) definir({estado:error?.code==="PGRST202"?"falta":"falha"});
        return false;
      }
      definir({estado:"pronto",dados:data as T[]});
      return true;
    }catch{if(!outros) definir({estado:"falha"});return false}
  },[funcao]);
  useEffect(()=>{void ler()},[ler]);
  return [r,ler] as const;
}
function Aviso({estado,oque}:{estado:"carregando"|"falta"|"falha";oque:string}){
  return <p role={estado==="falha"?"alert":"status"}>{estado==="carregando"?"Abrindo…":estado==="falta"?"A migração que guarda "+oque+" ainda não foi aplicada no banco."
    :"Não deu para ler agora. Use Atualizar para tentar de novo."}</p>;
}

/** Notas dos comentários por faixa e a fila de erros relatados (do Orto, src/admin/modulos/Triagem.tsx e notasHub.tsx). */
export function NotasComentarios(){
  const [aba,abrir]=useState<"notas"|"mensagens"|"relatos">("notas");
  const [resumos]=usarLista<ResumoNota>("ped_notas_comentarios_admin");
  const [recentes]=usarLista<Nota>("ped_avaliacoes_comentario_admin");
  const [relatos,mudarRelatos]=usarLista<Relato>("ped_relatos_admin",{acao:"listar"});
  const [questoes,definir]=useState<Map<string,Questao>>(new Map());
  useEffect(()=>{acervo().then(l=>definir(new Map(l.map(q=>[q.id,q])))).catch(()=>{ /* sem o acervo, aparece o código da questão */ })},[]);
  const titulo=(id:string)=>{const q=questoes.get(id);return q?q.prova.nome+" · Questão "+q.numero+" · "+q.tema:id};
  const mensagens=recentes.estado==="pronto"?recentes.dados.filter(a=>a.observacao?.trim()||ehNotaRuim(a)):[];
  const abertos=relatos.estado==="pronto"?relatos.dados.filter(pendente).length:0;
  return <div className="nc">
    <div className="nc-abas" role="group" aria-label="O que ver">
      {([["notas","Notas por faixa"],["mensagens","Para ler"+(mensagens.length?" · "+mensagens.length:"")],["relatos","Erros relatados"+(abertos?" · "+abertos:"")]] as const).map(([id,nome])=>
        <button key={id} className="botao" aria-pressed={aba===id} onClick={()=>abrir(id)}>{nome}</button>)}
    </div>
    {aba==="notas"&&(resumos.estado!=="pronto"?<Aviso estado={resumos.estado} oque="as notas"/>:
      !resumos.dados.length?<p>Ainda não chegou nenhuma nota. Quando os estudantes derem nota aos comentários, as faixas e a distribuição aparecem aqui.</p>:
      <Painel resumos={resumos.dados} recentes={recentes.estado==="pronto"?recentes.dados:[]} titulo={titulo}/>)}
    {aba==="mensagens"&&(recentes.estado!=="pronto"?<Aviso estado={recentes.estado} oque="as notas"/>:<>
      <p>Notas de 5 ou menos e as que vieram com mensagem, das 500 mais recentes.</p>
      {!mensagens.length?<p>Nada para ler agora.</p>:<ul className="pa-lista">{mensagens.map(a=><li key={a.id_questao+a.usuario+a.atualizado_em}>
        <Selo nota={a.nota??0}/><div><b>{titulo(a.id_questao)}</b>{a.observacao&&<p className="nc-texto">{a.observacao}</p>}
          <small>{[a.motivo&&(ROTULO_MOTIVO[a.motivo]??a.motivo),a.usuario??"Conta excluída",quando(a.atualizado_em)].filter(Boolean).join(" · ")}</small></div>
        <a href={editor(a.id_questao)}>Editar</a></li>)}</ul>}</>)}
    {aba==="relatos"&&(relatos.estado!=="pronto"?<Aviso estado={relatos.estado} oque="os relatos"/>:<Relatos lista={relatos.dados} titulo={titulo}
      mudar={(relato,nova)=>mudarRelatos({acao:"situacao",relato,nova})}/>)}
  </div>;
}
function Selo({nota}:{nota:number|string}){
  return <span className="nc-selo" style={{"--av-cor":corDaNota(Number(nota)),"--av-tinta":tintaDaNota(Number(nota))} as CSSProperties}>{Number.isInteger(nota)?nota:mediaFormatada(nota)}</span>;
}

function Painel({resumos,recentes,titulo}:{resumos:ResumoNota[];recentes:Nota[];titulo:(id:string)=>string}){
  const [faixa,escolher]=useState<FaixaNota>(()=>FAIXAS.find(([f])=>resumos.some(r=>faixaDaNota(r)===f))![0]);
  const c=useMemo(()=>{
    const geral=resumoGeral(resumos),dist=distribuicaoNotas(recentes);
    return {geral,dist,saldo:saldoNotas(dist.contagem),semanas:notasPorSemana(recentes,12),motivos:motivosSomados(resumos),reescritas:efeitoReescritas(resumos)};
  },[resumos,recentes]);
  const {contagem,total}=c.dist,maior=Math.max(1,...contagem),maiorSemana=Math.max(1,...c.semanas.map(s=>s.n));
  const soma=(a:number,b:number)=>contagem.slice(a,b).reduce((t,n)=>t+n,0);
  const daFaixa=(f:FaixaNota)=>resumos.filter(r=>faixaDaNota(r)===f);
  const lista=ordenarResumos(daFaixa(faixa),faixa);
  return <>
    <div className="pa-cards">
      <article><h3>Média geral</h3><strong>{c.geral.media===null?"–":mediaFormatada(c.geral.media)}</strong><p>{numero(c.geral.notas)} notas em {numero(c.geral.questoes)} questões.</p></article>
      <article><h3>Saldo das notas</h3><strong>{c.saldo===null?"–":(c.saldo>0?"+":"")+c.saldo}</strong><p>Porcentagem de 9 e 10 menos a de 1 a 6.</p></article>
      <article><h3>Notas 9 e 10</h3><strong>{pct(soma(8,10),total)}%</strong><p>{numero(soma(8,10))} das {numero(total)} recentes.</p></article>
      <article><h3>Notas de 5 ou menos</h3><strong>{pct(soma(0,5),total)}%</strong><p>{numero(soma(0,5))} das {numero(total)} recentes.</p></article>
    </div>
    <section><h3>Questões por faixa</h3>
      <div className="nc-abas" role="group" aria-label="Faixa">{FAIXAS.map(([f])=><button key={f} className="botao" aria-pressed={faixa===f} onClick={()=>escolher(f)}>{ROTULO_FAIXA[f]} · {daFaixa(f).length}</button>)}</div>
      <p>{FAIXAS.find(([f])=>f===faixa)![1]}</p>
      {!lista.length?<p>Nenhuma questão nesta faixa.</p>:<ul className="pa-lista">{lista.slice(0,60).map(r=><li key={r.id_questao}>
        <Selo nota={Number(r.media)}/><div><b>{titulo(r.id_questao)}</b>
          <small>{r.n} {r.n===1?"nota":"notas"} · de {r.minima} a {r.maxima}{r.mensagens>0&&" · "+r.mensagens+(r.mensagens===1?" mensagem":" mensagens")}{Object.entries(r.motivos??{}).map(([m,n])=>" · "+(ROTULO_MOTIVO[m]??m)+" ("+n+")")}</small></div>
        <a href={editor(r.id_questao)}>Editar</a></li>)}</ul>}
      {lista.length>60&&<p>Mostrando 60 de {numero(lista.length)}.</p>}
    </section>
    <div className="nc-duas">
      <article><h3>Como as notas se distribuem</h3><ol className="nc-colunas" aria-label="Notas de 1 a 10">{contagem.map((n,i)=><li key={i} style={{"--h":100*n/maior+"%","--av-cor":corDaNota(i+1)} as CSSProperties}>
        <span>{n||""}</span><i aria-hidden="true"/><b aria-label={"Nota "+(i+1)+": "+n}>{i+1}</b></li>)}</ol></article>
      <article><h3>Semana a semana</h3><ol className="nc-colunas" aria-label="Notas por semana">{c.semanas.map(s=>{
        const dia=s.inicio.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});
        return <li key={dia} title={"Semana de "+dia+": "+s.n+" notas"+(s.media===null?"":", média "+mediaFormatada(s.media))} style={{"--h":100*s.n/maiorSemana+"%","--av-cor":s.media===null?"transparent":corDaNota(s.media)} as CSSProperties}>
          <span>{s.media===null?"":mediaFormatada(s.media)}</span><i aria-hidden="true"/><b>{dia}</b></li>})}</ol><p>A altura é a quantidade; o número e a cor são a média.</p></article>
      <article><h3>O que faltou</h3>{!c.motivos.length?<p>Ninguém marcou motivo ainda.</p>:<ul>{c.motivos.map(([m,n])=><li key={m}>{ROTULO_MOTIVO[m]??m}: <b>{n}</b></li>)}</ul>}</article>
      <article><h3>Efeito das reescritas</h3>{!c.reescritas.length?<p>Quando um comentário com nota for reescrito, o antes e o depois aparecem aqui.</p>:
        <ul>{c.reescritas.slice(0,8).map(r=><li key={r.id_questao}><a href={editor(r.id_questao)}>{titulo(r.id_questao)}</a>: {mediaFormatada(r.antes)} para {mediaFormatada(r.depois)}</li>)}</ul>}</article>
    </div>
  </>;
}

export function Relatos({lista,titulo,mudar}:{lista:Relato[];titulo:(id:string)=>string;mudar:(id:number,nova:Relato["situacao"])=>Promise<boolean>}){
  const [estado,mostrar]=useState("pendentes"),[tipo,filtrar]=useState(""),[busca,buscar]=useState("");
  const [mudando,ocupar]=useState(0);
  const [falhou,avisar]=useState(false);
  const aceitaVisto=lista.some(r=>r.aceita_visto);
  const visiveis=selecionarRelatos(lista,estado,tipo,busca,titulo);
  async function definir(r:Relato,nova:Relato["situacao"]){
    ocupar(r.id);avisar(!await mudar(r.id,nova));ocupar(0);
  }
  return <>
    <div className="pa-filtros">
      <label>Buscar relato<input type="search" value={busca} onChange={e=>buscar(e.target.value)} placeholder="Questão, texto ou pessoa"/></label>
      <label>Situação<select value={estado} onChange={e=>mostrar(e.target.value)}>
        <option value="pendentes">Pendentes</option><option value="">Todas</option>
        {Object.entries(estados).filter(([k])=>k!=="visto"||aceitaVisto).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
      <label>Tipo<select value={tipo} onChange={e=>filtrar(e.target.value)}><option value="">Todos</option>
        {Object.entries(TIPOS).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
      <button className="botao" disabled={!visiveis.length} onClick={()=>baixar("relatos",[["Questão","Data","Situação","Tipo","Texto"],...visiveis.map(r=>[r.questao,r.criado,estados[r.situacao],TIPOS[r.tipo],r.texto])])}>Exportar CSV</button>
    </div>
    <p>{visiveis.length} de {lista.length} relatos carregados. Limite de 200, com prioridade para pendentes.</p>
    {falhou&&<p role="alert">A mudança não foi confirmada. Atualize a lista.</p>}
    {!visiveis.length?<p>Nenhum relato nesta seleção.</p>:<ul className="pa-lista">{visiveis.map(r=><li key={r.id}>
      <div><b>{titulo(r.questao)}</b><p className="nc-texto">{r.texto}</p><small>{TIPOS[r.tipo]??r.tipo} · {r.quem??"Conta excluída"} · {quando(r.criado)} · {estados[r.situacao]}</small></div>
      <a href={editor(r.questao)}>Editar</a>
      {r.aceita_visto&&r.situacao==="aberto"&&<button className="botao" disabled={!!mudando} onClick={()=>void definir(r,"visto")}>Marcar como visto</button>}
      {pendente(r)?<><button className="botao" disabled={!!mudando} onClick={()=>void definir(r,"resolvido")}>Resolver</button><button className="botao" disabled={!!mudando} onClick={()=>void definir(r,"descartado")}>Descartar</button></>
        :<button className="botao" disabled={!!mudando} onClick={()=>void definir(r,"aberto")}>Reabrir</button>}</li>)}</ul>}
  </>;
}

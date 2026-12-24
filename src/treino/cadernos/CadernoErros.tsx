import {Esqueleto} from "../../componentes/EsperaTurma";
import {chaveDeCorrecao,AVISO_PROVAVEL} from "../sessao/motor";
import {flushSync} from "react-dom";
import {useEffect,useMemo,useState} from "react";
import {ArrowRight,BookOpen,CalendarCheck,Check,ChevronUp,Printer,RotateCcw,Search,Target,TriangleAlert,X,Zap} from "lucide-react";
import {linkTreinar} from "../filtros/consulta";
import {gravar,ler} from "../historico";
import {usarComentario} from "../comentarios";
import {usarNome} from "../nome";
import {TextoEditorial} from "../sessao/TextoEditorial";
import type {RegistroQuestao} from "../../estado/revisao";
import type {PainelProps} from "../tipos";
import {focosDosErros,levantarErros,type Erro} from "./erros";
import {casaBusca,comNome,contar,dataCurta,Etiquetas,linkQuestao,milhar,origem,Passos,Placa,Segmentos,Topo,Vazio} from "./Comuns";

/*
 * Caderno de erros (rota #/erros), copiado do Orto Questões (src/paginas/CadernoErros.tsx): tudo o que a pessoa já
 * errou, com o que marcou, o gabarito e o porquê. Refazer está a um toque, e o que virou acerto continua à vista.
 */
type Situacao="abertos"|"certeza"|"corrigidos"|"todos";
type Ordem="recentes"|"frequentes";
const POR_PAGINA=12;
const SITUACOES=["abertos","certeza","corrigidos","todos"], CHAVE_SITUACAO="ped:erros:situacao", CHAVE_ORDEM="ped:erros:ordem";

const tituloCaderno=(nome:string,abertos:number)=>comNome(nome,abertos===0?"todos os seus erros já viraram acerto"
  :abertos>=10?milhar(abertos)+" erros esperando revanche":"os primeiros erros esperando revanche");
const PASSOS:[string,string][]=[
  ["Errou, entrou","Toda resposta errada, numa sessão ou numa questão aberta sozinha, vem para cá com a letra que você marcou."],
  ["Entenda o porquê","Em “Entender o erro” ficam o gabarito, o conceito-chave e por que a sua letra não serve."],
  ["Refaça e recupere","Acertou ao refazer, o erro passa para “Já recuperei”. A revisão espaçada traz a questão de volta nos dias certos."]
];

export function CadernoErros({questoes,dados,iniciar,registro,devidas}:PainelProps&{registro:Record<string,RegistroQuestao>;devidas:ReadonlySet<string>}){
  const nome=usarNome();
  const [situacao,definirSituacao]=useState<Situacao>(()=>{const s=ler<string>(CHAVE_SITUACAO,"abertos");return SITUACOES.includes(s)?s as Situacao:"abertos"});
  const [ordem,definirOrdem]=useState<Ordem>(()=>ler<string>(CHAVE_ORDEM,"recentes")==="frequentes"?"frequentes":"recentes");
  const [tema,definirTema]=useState("");
  const [prova,definirProva]=useState("");
  const [busca,buscar]=useState("");
  // A prévia precisa receber todo o filtro antes que o navegador capture a página.
  const [imprimindo,imprimir]=useState(false);
  useEffect(()=>{
    const antes=()=>flushSync(()=>imprimir(true));
    const depois=()=>imprimir(false);
    window.addEventListener("beforeprint",antes);
    window.addEventListener("afterprint",depois);
    return ()=>{
      window.removeEventListener("beforeprint",antes);
      window.removeEventListener("afterprint",depois);
    };
  },[]);
  const [limite,ampliar]=useState(POR_PAGINA);
  useEffect(()=>ampliar(POR_PAGINA),[situacao,ordem,tema,prova,busca]);

  const todos=useMemo(()=>levantarErros(questoes,registro),[questoes,registro]);
  const abertos=useMemo(()=>todos.filter(e=>e.aberto).sort((a,b)=>b.registro.q-a.registro.q),[todos]);
  const certeza=abertos.filter(e=>e.comCerteza), corrigidos=todos.length-abertos.length;
  const deHoje=abertos.filter(e=>devidas.has(e.q.id));
  const focos=useMemo(()=>focosDosErros(abertos),[abertos]);

  const daSituacao=todos.filter(e=>situacao==="todos"||(situacao==="corrigidos"?!e.aberto:e.aberto&&(situacao==="abertos"||e.comCerteza)));
  const porTema=contar(daSituacao.map(e=>e.q.tema)), porProva=contar(daSituacao.map(e=>e.q.prova.id));
  const nomeProva=new Map(daSituacao.map(e=>[e.q.prova.id,e.q.prova.nome]));
  const visiveis=daSituacao.filter(e=>(!tema||e.q.tema===tema)&&(!prova||e.q.prova.id===prova)&&(!busca.trim()||casaBusca(e.q,dados.notas[e.q.id],busca)))
    .sort((a,b)=>(ordem==="frequentes"?b.erros-a.erros:0)||b.registro.q-a.registro.q);
  const abertosDoRecorte=visiveis.filter(e=>e.aberto);
  const recortado=!!(tema||prova||busca.trim())||situacao==="certeza";
  const refazer=(lista:Erro[],revisao=false)=>{if(lista.length) iniciar(lista.map(e=>e.q.id),"treino",revisao)};
  const limpar=()=>{definirTema("");definirProva("");buscar("")};

  if(!todos.length) return <>
    <Topo id="ce-titulo" selo="Caderno de erros" icone={Target} cena="treinar" titulo={comNome(nome,"nenhum erro por aqui, ainda")}>
      <p>Cada questão que você errar vem para este caderno, com o que você marcou, o gabarito e o porquê. É o material de revisão feito sob medida pelas suas próprias dúvidas.</p>
      <div className="cd-acoes"><a className="cd-acao" href="#/treinar"><Zap aria-hidden="true"/><span><strong>Treinar agora</strong><small>os erros chegam sozinhos</small></span></a></div>
    </Topo>
    <Passos titulo="Como o caderno funciona" passos={PASSOS}/>
  </>;

  return <>
    <Topo id="ce-titulo" selo="Caderno de erros" icone={Target} cena="treinar" titulo={tituloCaderno(nome,abertos.length)} placas={<>
      <Placa icone={X} nome="Ainda erro" valor={milhar(abertos.length)} apoio="esperando revanche"/>
      <Placa icone={Check} nome="Já recuperei" valor={milhar(corrigidos)} apoio="errou, refez e acertou"/>
      <Placa icone={TriangleAlert} nome="Errou com certeza" valor={milhar(certeza.length)} apoio="o conceito, não o esquecimento" dica="Errou marcando “tenho certeza”"/></>}>
      <p>{abertos.length?"Toda questão que você erra vem para cá, com o que marcou, o gabarito e o porquê. Refez e acertou, ela passa para “Já recuperei”."
        :"Continue treinando: o caderno se preenche sozinho a cada erro, e cada um que você recupera fica guardado aqui."}
        {corrigidos>=10?" Você já recuperou "+milhar(corrigidos)+": errou, refez e acertou.":corrigidos>0?" Os primeiros já viraram acerto: errou, refez e acertou.":""}</p>
      <div className="cd-acoes cd-nao-imprime">
        {abertos.length>0?<button type="button" className="cd-acao" onClick={()=>refazer(abertos.slice(0,10))}><RotateCcw aria-hidden="true"/>
          <span><strong>Refazer os erros</strong><small>{abertos.length>10?"os 10 mais recentes":abertos.length===1?"o que está em aberto":"todos os que estão em aberto"}</small></span></button>
          :<a className="cd-acao" href="#/treinar"><Zap aria-hidden="true"/><span><strong>Começar uma sessão</strong><small>questões novas para o caderno</small></span></a>}
        {deHoje.length>0&&<button type="button" className="cd-leve" onClick={()=>refazer(deHoje,true)}><CalendarCheck size={16} aria-hidden="true"/> Revisar hoje <b>{deHoje.length}</b></button>}
        {abertos.length>10&&deHoje.length!==abertos.length&&<button type="button" className="cd-leve" onClick={()=>refazer(abertos)}><RotateCcw size={16} aria-hidden="true"/> Todos os erros <b>{abertos.length}</b></button>}
        <button type="button" className="cd-leve cd-leve--imprimir" onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/> Imprimir</button>
      </div>
    </Topo>

    {focos.length>0&&<section className="cd-focos cd-nao-imprime" aria-labelledby="ce-focos">
      <div><h2 id="ce-focos">Onde há mais para ganhar</h2><p>Os assuntos que mais se repetem nos seus erros em aberto. Reler o resumo antes de refazer rende mais.</p></div>
      <ul>{focos.map(f=><li key={f.caminho}><a href={linkTreinar({estado:"erradas",simulados:true,chave:false,limite:0,temas:[f.caminho]})}>{f.subtema} <ArrowRight size={14} aria-hidden="true"/></a></li>)}</ul>
    </section>}

    <section className="cd-filtros cd-nao-imprime" aria-label="Filtros do caderno">
      <Segmentos nome="Situação" valor={situacao} aoMudar={s=>{definirSituacao(s);gravar(CHAVE_SITUACAO,s);limpar()}}
        opcoes={[["abertos","Ainda erro",abertos.length],["certeza","Com certeza",certeza.length],["corrigidos","Já recuperei",corrigidos],["todos","Todos",todos.length]]}/>
      <div className="cd-selecoes">
        {porProva.length>1&&<label>Prova <select value={prova} onChange={e=>definirProva(e.target.value)}><option value="">Todas</option>
          {porProva.map(([p,n])=><option key={p} value={p}>{nomeProva.get(p)} ({n})</option>)}</select></label>}
        <label>Ordenar <select value={ordem} onChange={e=>{const o=e.target.value as Ordem;definirOrdem(o);gravar(CHAVE_ORDEM,o)}}><option value="recentes">Mais recentes</option><option value="frequentes">Mais erradas</option></select></label>
      </div>
      <label className="cd-busca"><Search size={17} aria-hidden="true"/><input type="search" aria-label="Procurar no caderno" placeholder="Procurar por palavra, prova ou anotação" value={busca} onChange={e=>buscar(e.target.value)}/></label>
      {porTema.length>1&&<Etiquetas nome="Tema" todas="Todos os temas" opcoes={porTema} valor={tema} aoMudar={definirTema}/>}
    </section>

    {recortado&&abertosDoRecorte.length>0&&<div className="cd-recorte cd-nao-imprime">
      <p>{visiveis.length===1?"Um erro neste filtro.":visiveis.length+" erros neste filtro."}</p>
      <button type="button" className="cd-leve" onClick={()=>refazer(abertosDoRecorte)}><RotateCcw size={15} aria-hidden="true"/> {abertosDoRecorte.length===1?"Refazer o que está em aberto":"Refazer os "+abertosDoRecorte.length+" em aberto"}</button>
    </div>}

    {!visiveis.length?daSituacao.length?<Vazio titulo="Nenhum erro com esses filtros"><button type="button" className="cd-leve" onClick={limpar}>Limpar filtros</button></Vazio>
      :situacao==="abertos"?<Vazio titulo="Nenhum erro em aberto" texto="Você corrigiu todos. Pode descansar até a próxima sessão."><a className="cd-leve" href="#/treinar">Começar uma sessão nova</a></Vazio>
      :situacao==="certeza"?<Vazio titulo="Nenhum erro com certeza" texto="Aqui ficam as que você errou marcando que tinha certeza. É o erro que mais engana, e agora não há nenhum."/>
      :<Vazio titulo="Nenhum erro recuperado ainda" texto="Refaça um erro e acerte: ele aparece aqui, para você ver o progresso."/>
    :<ol className="cd-lista">{(imprimindo?visiveis:visiveis.slice(0,limite)).map(e=><Item key={e.q.id} erro={e} nota={dados.notas[e.q.id]}/>)}</ol>}

    {visiveis.length>limite&&<button type="button" className="cd-leve cd-mais cd-nao-imprime" onClick={()=>ampliar(n=>n+POR_PAGINA)}>
      Mostrar mais {Math.min(POR_PAGINA,visiveis.length-limite)} de {visiveis.length-limite}</button>}
    <Passos titulo="Como o caderno funciona" passos={PASSOS} resumido/>
  </>;
}

function Item({erro,nota}:{erro:Erro;nota?:string}){
  const {q,registro}=erro;
  const [aberto,abrir]=useState(false);
  const {comentario,estado,tentar}=usarComentario(q,aberto);
  const discursiva=q.prova.tipo==="discursiva";
  const marcada=discursiva?undefined:registro.m;
  const texto=(letra?:string|null)=>letra?q.alternativas?.[(q.letras??"ABCDEFGHIJ").indexOf(letra)]:undefined;
  const chave=chaveDeCorrecao(q);
  const porQueErrei=marcada&&marcada!==chave?comentario?.incorretas?.[marcada]:undefined;
  const nada=estado==="pronto"&&!comentario?.conceito&&!porQueErrei&&!comentario?.correta;
  return <li className="cd-item" data-situacao={erro.aberto?"errou":"acertou"} data-aberto={aberto||undefined}>
    <span className="cd-item__icone" aria-hidden="true">{erro.aberto?<X size={17}/>:<Check size={17}/>}</span>
    <div className="cd-item__corpo">
      <div className="cd-item__topo"><span><b>{origem(q)}</b></span>
        <span className="cd-item__selos">{erro.comCerteza&&<span className="cd-etiqueta" data-tom="aviso" title="Você marcou “tenho certeza” e errou">Errou com certeza</span>}
          <span className="cd-etiqueta" data-tom={erro.aberto?"erro":"acerto"}>{erro.aberto?"Ainda erro":"Já recuperei"}</span></span></div>
      <p className="cd-item__assunto">{q.tema}{q.subtema&&" · "+q.subtema}</p>
      <p className={"cd-item__enunciado"+(aberto?"":" cd-item__enunciado--curto")}>{q.enunciado??"O enunciado desta questão não está no site."}</p>
      {!discursiva&&<div className="cd-respostas">
        {marcada&&marcada!==chave&&erro.aberto&&<p data-tom="erro"><b>{marcada}</b><span><small>Você marcou</small>{texto(marcada)}</span></p>}
        {chave&&<p data-tom="acerto"><b>{chave}</b><span><small>{q.gabarito?"Gabarito":AVISO_PROVAVEL}</small>{texto(chave)}</span></p>}
      </div>}
      {nota?.trim()&&<blockquote><small>Sua anotação</small>{nota}</blockquote>}
      {aberto&&<div className="cd-porque">
        {estado==="carregando"&&<Esqueleto parado altura={160}>Abrindo o comentário…</Esqueleto>}
        {estado==="falhou"&&<p>O comentário não pôde ser carregado. <button type="button" className="cd-vinculo" onClick={tentar}>Tentar de novo</button></p>}
        {nada&&<p>Esta questão ainda não tem comentário.</p>}
        {comentario?.conceito&&<><h4>Conceito-chave</h4><TextoEditorial texto={comentario.conceito}/></>}
        {porQueErrei&&<><h4>Por que a {marcada} está errada</h4><TextoEditorial texto={porQueErrei}/></>}
        {comentario?.respostaModelo&&<><h4>Resposta-modelo</h4><TextoEditorial texto={comentario.respostaModelo}/></>}
        {comentario?.correta&&<><h4>{discursiva?"Resposta esperada":"Por que a "+chave+" está certa"}</h4><TextoEditorial texto={comentario.correta}/></>}
      </div>}
      <div className="cd-item__pe"><small>Errou {erro.erros} {erro.erros===1?"vez":"vezes"} · última resposta em {dataCurta(registro.q)}</small>
        <span className="cd-item__acoes cd-nao-imprime">
          <button type="button" className="cd-leve" aria-expanded={aberto} onClick={()=>abrir(v=>!v)}>{aberto?<ChevronUp size={16} aria-hidden="true"/>:<BookOpen size={16} aria-hidden="true"/>} {aberto?"Fechar":"Entender o erro"}</button>
          <a className="cd-botao" href={linkQuestao(q.id)}><RotateCcw size={16} aria-hidden="true"/> Refazer</a></span></div>
    </div>
  </li>;
}

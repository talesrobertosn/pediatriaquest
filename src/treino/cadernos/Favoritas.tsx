import {useMemo,useState} from "react";
import {ArrowRight,Check,Heart,Bookmark,NotebookPen,Search,Target,X,Zap} from "lucide-react";
import {usarNome} from "../nome";
import {usarPreferenciasSessao} from "../sessao/preferencias";
import type {RegistroQuestao} from "../../estado/revisao";
import type {PainelProps} from "../tipos";
import {situacaoDe,type SituacaoFavorita} from "./erros";
import {casaBusca,comNome,contar,dataCurta,Desfazer,Etiquetas,linkQuestao,milhar,origem,Passos,Placa,Segmentos,Topo,Vazio} from "./Comuns";

/*
 * Favoritas (rota #/favoritas), copiada do Orto Questões (src/paginas/Favoritas.tsx). O Ped guarda também as questões
 * com anotação: elas continuam aqui, numa aba própria.
 */
type Filtro="todas"|SituacaoFavorita|"notas";
const ROTULO:Record<SituacaoFavorita,string>={nova:"Ainda não respondida",acertou:"Acertou na última",errou:"Errou na última"};
const ICONE={nova:Target,acertou:Check,errou:X};
const TOM:Record<SituacaoFavorita,string>={nova:"",acertou:"acerto",errou:"erro"};
/** A partir de quantas na tela vale separar por tema. */
const AGRUPAR=7, POR_PAGINA=40;

function frase(c:Record<SituacaoFavorita,number>,total:number){
  if(c.errou) return "Algumas delas você errou na última vez: são o melhor ponto de partida.";
  if(c.nova===total) return "Nenhuma respondida ainda. Um treino só com elas é um bom começo.";
  if(c.nova) return "Parte delas você ainda não respondeu. Treinar junta as novas e as que já viu.";
  return "Você acertou todas na última vez. Rever de tempos em tempos é o que fixa.";
}

export function Favoritas({questoes,dados,iniciar,favoritar,registro}:PainelProps&{favoritar:(id:string)=>void;registro:Record<string,RegistroQuestao>}){
  const nome=usarNome();
  // Quem escondeu os temas para não se entregar também não quer vê-los aqui: desta lista se vai direto para a questão.
  const {prefs:{etiquetas}}=usarPreferenciasSessao();
  const mapa=useMemo(()=>new Map(questoes.map(q=>[q.id,q])),[questoes]);
  const comNota=useMemo(()=>Object.keys(dados.notas).filter(id=>dados.notas[id]?.trim()&&mapa.has(id)),[dados.notas,mapa]);
  const favoritas=useMemo(()=>[...dados.favoritas].reverse(),[dados.favoritas]);
  const [filtro,definirFiltro]=useState<Filtro>(()=>dados.favoritas.length||!comNota.length?"todas":"notas");
  const [tema,definirTema]=useState("");
  const [prova,definirProva]=useState("");
  const [busca,buscar]=useState("");
  const [removida,remover]=useState("");
  const [limite,ampliar]=useState(POR_PAGINA);
  const contagem={nova:0,acertou:0,errou:0};
  for(const id of favoritas) contagem[situacaoDe(registro[id])]++;

  const daSituacao=filtro==="notas"?comNota:filtro==="todas"?favoritas:favoritas.filter(id=>situacaoDe(registro[id])===filtro);
  const temas=contar(daSituacao.map(id=>mapa.get(id)?.tema??"")), provas=contar(daSituacao.map(id=>mapa.get(id)?.prova.id??""));
  const temaAtivo=etiquetas&&temas.some(([t])=>t===tema)?tema:"", provaAtiva=provas.some(([p])=>p===prova)?prova:"";
  const visiveis=daSituacao.filter(id=>{
    const q=mapa.get(id);
    return (!temaAtivo||q?.tema===temaAtivo)&&(!provaAtiva||q?.prova.id===provaAtiva)&&(!busca.trim()||!!q&&casaBusca(q,dados.notas[id],busca));
  });
  const recortado=visiveis.length!==favoritas.length||filtro==="notas";
  const mostrados=visiveis.slice(0,limite);
  const grupos=etiquetas&&!temaAtivo&&visiveis.length>=AGRUPAR?contar(mostrados.map(id=>mapa.get(id)?.tema??"Fora do acervo")):[];
  const treinar=(ids:string[])=>{const existem=ids.filter(id=>mapa.has(id));if(existem.length) iniciar(existem,"treino")};
  const limpar=()=>{definirTema("");definirProva("");buscar("");ampliar(POR_PAGINA)};
  const desfazer=removida&&!dados.favoritas.includes(removida)&&<Desfazer texto="Tirada das favoritas." voltar={()=>{favoritar(removida);remover("")}} encerrar={()=>remover("")}/>;

  if(!favoritas.length&&!comNota.length) return <>
    <Topo id="fv-titulo" selo="Favoritas" icone={Heart} cena="biblioteca" titulo={comNome(nome,"suas favoritas moram aqui")}>
      <p>Você ainda não favoritou nenhuma questão. Guarde as que quer rever e treine só com elas quando quiser.</p>
      <div className="cd-acoes"><a className="cd-acao" href="#/treinar"><Zap aria-hidden="true"/><span><strong>Montar uma sessão</strong><small>e guardar as que valem rever</small></span></a></div>
    </Topo>
    {desfazer}
    <Passos titulo="Como guardar uma questão" passos={[
      ["Toque no marcador",<>Ele fica no alto de cada questão, durante a sessão ou ao abrir uma questão sozinha. No computador, a tecla <kbd>F</kbd> faz o mesmo.</>],
      ["Ela aparece aqui","Com o tema, a prova e como foi a sua última resposta. Com a conta aberta, vai junto para os seus outros aparelhos."],
      ["Treine só com elas","Um toque monta a sessão com as favoritas. Quando dominar uma, toque de novo no marcador para tirá-la."]]}/>
  </>;

  const linha=(id:string)=>{
    const q=mapa.get(id), r=registro[id], s=situacaoDe(r), Icone=ICONE[s], marcada=dados.favoritas.includes(id);
    return <li className="cd-item cd-item--linha" data-situacao={s} key={id}>
      <span className="cd-item__icone" aria-hidden="true"><Icone size={17}/></span>
      {q?<a className="cd-item__corpo" href={linkQuestao(id)}>
        <span className="cd-item__topo"><span><b>{origem(q)}</b>{etiquetas&&<span className="cd-item__assunto">{grupos.length>1?q.subtema||q.tema:q.tema+(q.subtema?" · "+q.subtema:"")}</span>}</span></span>
        <span className="cd-item__enunciado cd-item__enunciado--curto">{q.enunciado??"O enunciado desta questão não está no site."}</span>
        {dados.notas[id]?.trim()&&<span className="cd-item__nota"><NotebookPen size={14} aria-hidden="true"/> {dados.notas[id]}</span>}
        <span className="cd-item__meta"><span className="cd-etiqueta" data-tom={TOM[s]}>{ROTULO[s]}</span>{r?.q?<small>em {dataCurta(r.q)}{(r.tentativas??1)>1?" · "+r.tentativas+" tentativas":""}</small>:null}</span>
      </a>:<p className="cd-item__corpo">{id}: esta questão saiu do acervo.</p>}
      <button type="button" className="cd-estrela" aria-pressed={marcada} title={marcada?"Tirar das favoritas":"Guardar nas favoritas"}
        aria-label={(marcada?"Tirar ":"Guardar ")+(q?origem(q):id)+(marcada?" das favoritas":" nas favoritas")}
        onClick={()=>{remover(marcada?id:"");favoritar(id)}}><Bookmark size={21} fill={marcada?"currentColor":"none"} aria-hidden="true"/></button>
    </li>;
  };

  const n=favoritas.length;
  return <>
    <Topo id="fv-titulo" selo="Favoritas" icone={Heart} cena="biblioteca" titulo={comNome(nome,n>=10?milhar(n)+" questões guardadas para rever":n?"os primeiros passos das suas favoritas":"suas anotações moram aqui")}
      placas={n>0&&<><Placa icone={X} nome="Errou na última" valor={contagem.errou} apoio="pedem revanche"/>
        <Placa icone={Target} nome="Ainda novas" valor={contagem.nova} apoio="guardadas sem responder"/>
        <Placa icone={Check} nome="Acertou na última" valor={contagem.acertou} apoio="vale manter de olho"/></>}>
      <p>{n?frase(contagem,n):"Você ainda não favoritou nenhuma questão, mas já anotou em algumas. Elas estão logo abaixo."}</p>
      {n>0&&<div className="cd-acoes"><button type="button" className="cd-acao" onClick={()=>treinar(favoritas)}><Zap aria-hidden="true"/>
        <span><strong>Treinar as favoritas</strong><small>{n===1?"uma sessão com a sua favorita":"uma sessão só com elas"}</small></span></button></div>}
    </Topo>
    {desfazer}
    <section className="cd-filtros" aria-label="Filtrar favoritas">
      <Segmentos nome="Situação" valor={filtro} aoMudar={v=>{definirFiltro(v);limpar()}} opcoes={([["todas","Todas",n],["errou","Errei",contagem.errou],["nova","Novas",contagem.nova],["acertou","Acertei",contagem.acertou],["notas","Com anotações",comNota.length]] as [Filtro,string,number][]).filter(([v,,q])=>v==="todas"||q>0)}/>
      {provas.length>1&&<div className="cd-selecoes"><label>Prova <select value={provaAtiva} onChange={e=>definirProva(e.target.value)}><option value="">Todas</option>
        {provas.map(([p,q])=><option key={p} value={p}>{questoes.find(x=>x.prova.id===p)?.prova.nome} ({q})</option>)}</select></label></div>}
      <label className="cd-busca"><Search size={17} aria-hidden="true"/><input type="search" aria-label="Procurar nas favoritas" placeholder="Procurar por palavra, prova ou anotação" value={busca} onChange={e=>buscar(e.target.value)}/></label>
      {etiquetas&&temas.length>1&&<Etiquetas nome="Tema" todas="Todos os temas" opcoes={temas} valor={temaAtivo} aoMudar={definirTema}/>}
    </section>
    {recortado&&visiveis.length>0&&<div className="cd-recorte"><p>{visiveis.length===1?"Uma questão neste filtro.":visiveis.length+" questões neste filtro."}</p>
      <button type="button" className="cd-leve" onClick={()=>treinar(visiveis)}><Zap size={15} aria-hidden="true"/> {visiveis.length===1?"Treinar esta":"Treinar estas "+visiveis.length}</button></div>}
    {!visiveis.length?<Vazio titulo={n||filtro==="notas"?"Nenhuma questão com esses filtros":"Nenhuma favorita ainda"}>{!!(tema||prova||busca)&&<button type="button" className="cd-leve" onClick={limpar}>Limpar filtros</button>}</Vazio>
      :grupos.length>1?grupos.map(([g])=>{const ids=mostrados.filter(id=>(mapa.get(id)?.tema??"Fora do acervo")===g);return <section className="cd-grupo" key={g} aria-label={g}><h2>{g} <span>{ids.length}</span></h2><ul className="cd-lista">{ids.map(linha)}</ul></section>})
      :<ul className="cd-lista">{mostrados.map(linha)}</ul>}
    {visiveis.length>limite&&<button type="button" className="cd-leve cd-mais" onClick={()=>ampliar(x=>x+POR_PAGINA)}>Mostrar mais <ArrowRight size={15} aria-hidden="true"/></button>}
    <p className="cd-dica"><Bookmark size={16} fill="currentColor" aria-hidden="true"/><span>Para guardar mais, toque no marcador no alto de qualquer questão (no computador, a tecla <kbd>F</kbd>). Para tirar, toque no marcador da linha. Com a conta aberta, elas acompanham você em qualquer aparelho.</span></p>
  </>;
}

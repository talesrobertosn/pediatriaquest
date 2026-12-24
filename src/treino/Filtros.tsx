import {ehPrograma,programas,programasDe,listaProgramas,catalogoR4} from "./programasR4";
import {categoria,categorias,listaCategorias} from "./categorias";
import {estimada,origemChave,resumoChaves} from "./chaves";
import {carregarBanco} from "./Percentuais";
import {faixas,type BancoReal} from "./provaReal";
import {usarMaisErradas} from "./turma";
import {useDeferredValue, useEffect, useRef, useMemo, useState, type ReactNode} from "react";
import {ArrowRight, BookOpen, CalendarCheck, Heart, Layers, Link2, CalendarDays, ChartNoAxesColumn, Check, Clock, History, Pencil, RefreshCcw, RotateCcw, Search,
  SlidersHorizontal, Sparkles, Star, Target, Timer, Trash2, X, Zap, Users, type LucideIcon} from "lucide-react";
import {Passeio} from "../componentes/Passeio";
import {Personagem} from "../componentes/Personagem";
import {useTurma} from "../componentes/Turma";
import {progresso, type Rodada} from "./historico";
import {lerConsulta,trocarConsulta} from "../rota";
import {daConsulta,paraConsulta} from "./filtros/consulta";
import {usarPreferenciasSessao} from "./sessao/preferencias";
import {usarNome} from "./nome";
import {chaveDoDia} from "../util/dia";
import {corDaArea} from "./temas/areas";
import {temFigura} from "./imagens";
import {semEnunciado,type PainelProps,type Questao} from "./tipos";
import {arvoreAssuntos,atalhos,avancados,chaveLocal,contar,doTipo,estados,filtrar,indexar,lerSalvos,montarSessao,ordens,padrao,recorteValido,
  recuperar,semInexistentes,tipos,type Atalho,type Recorte,type Salvo} from "./filtros/motor";
import {SeletorArvore} from "./filtros/SeletorArvore";
import {Gaveta, PedirNome} from "./filtros/Gaveta";
import "./filtros.css";

type Tipo=Recorte["tipo"]; type Estado=Recorte["estado"];
const chaves=<T extends object>(obj:T)=>Object.keys(obj) as (keyof T)[];
const alternar=(lista:string[],id:string)=>lista.includes(id)?lista.filter(x=>x!==id):[...lista,id];
const dobrar=(t:string)=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const qtd=(n:number)=>n.toLocaleString("pt-BR");
const questoesDe=(n:number)=>n===1?"questão":"questões";

const PADRAO:Recorte={...padrao,chave:true};
const padraoDoTipo=(tipo:Tipo):Recorte=>({...padrao,tipo,chave:tipo==="objetiva"});
const chaveDoRecorte=(r:Recorte)=>JSON.stringify([r.tipo,r.estado,r.ordem,r.provas,r.temas,r.busca,r.imagem,r.chave,r.limite,r.modo,r.real||"",r.dificuldade||"",!!r.comentario,!!r.simulados,r.minutos||0,r.categoria||"",r.programa||""]);
const mesmo=(a:Recorte,b:Recorte)=>chaveDoRecorte(a)===chaveDoRecorte(b);
/** Situações que são da pessoa. "Todas" e "Não respondidas" sozinhas mostrariam o tamanho do banco. */
const pessoal=(e:Estado)=>e!=="todas"&&e!=="novas"&&e!=="turmaErra";
const DURACOES=[[0,"Sem limite"],[60,"1 h"],[120,"2 h"],[180,"3 h"],[240,"4 h"]] as const;
const LIMITES=[5,10,20,30,50,100];
const MAXIMO_SALVOS=12;
/** Rascunho da montagem enquanto a aba estiver aberta: voltar de uma sessão não desmonta o filtro. */
const CHAVE_RASCUNHO="ped:treinar:rascunho:v1";
function lerRascunho():Recorte{
  try{const f=JSON.parse(sessionStorage.getItem(CHAVE_RASCUNHO)??"null");return recorteValido(f)?f:PADRAO}
  catch{return PADRAO}
}

const DESCRICAO_TIPO:Record<Tipo,string>={
  todas:"TEP, residências, concursos, títulos e simulados na mesma sessão",
  simulado:"Questões autorais do Ped Questões, baseadas no que já caiu",
  objetiva:"Múltipla escolha do Título de Especialista em Pediatria",
  discursiva:"Casos de resposta livre, sem correção automática",
  externa:"Todas as residências, os concursos e o título juntos"
};
const TIPO_CURTO:Record<Tipo,string>={todas:"Todas as provas",objetiva:"TEP objetivas",discursiva:"TEP discursivas",externa:"Residências e concursos",simulado:"Ped Simulados"};
const nomeCurto=(r:Recorte)=>r.programa?programas[r.programa]:r.categoria?categorias[r.categoria].curto:TIPO_CURTO[r.tipo];
const SITUACOES_LIVRES:Estado[]=["todas","novas","favoritas","notas"];
/** O que cada situação seleciona, dito por extenso. */
const DESCRICAO_SITUACAO:Record<Estado,string>={
  todas:"Todas as questões do recorte, respondidas ou não. Revisões, novas e já respondidas vêm intercaladas.",
  novas:"Só as que você ainda não respondeu.",
  erradas:"As que você errou na última vez que respondeu.",
  certas:"As que você acertou na última vez que respondeu.",
  favoritas:"As que você marcou como favoritas durante as sessões.",
  revisarHoje:"As que o seu ritmo de revisão separou para hoje.",
  turmaErra:"Menos de 50% da turma acertou de primeira. As questões com menor taxa de acerto vêm primeiro.",
  incertas:"As que você marcou como chute ou dúvida ao responder.",
  dominadas:"As que você acertou em todas as revisões programadas.",
  notas:"As que têm uma anotação sua."
};
const SITUACAO_CURTA:Record<Estado,string>={todas:"todas",novas:"não respondidas",erradas:"que errei",certas:"que acertei",favoritas:"favoritas",
  revisarHoje:"revisar hoje",incertas:"chute ou dúvida",dominadas:"dominadas",notas:"com anotações",turmaErra:"que a turma mais erra"};
const DIFICULDADES=[["alta","Errei ou chutei"],["media","Acertei com dúvida"],["baixa","Acertei com certeza"]] as const;
const ICONE_ATALHO:Record<Atalho["id"],LucideIcon>={turmaErra:Users,erradas:RotateCcw,revisar:CalendarCheck,ineditas:Target,favoritas:Heart,simulado:Timer,prova:Clock};

/** Frase do topo: curta, com o que os dados da pessoa dizem. */
function fraseTreinar(respondidas:number,acerto:number|null,revisar:number,nome:string){
  if(revisar>=10) return (nome?nome+", ":"")+qtd(revisar)+" questões estão no ponto de revisão hoje.";
  if(respondidas>=10&&acerto!==null&&acerto>=50) return qtd(respondidas)+" respondidas e "+acerto+"% de acerto. Vamos para a próxima?";
  if(respondidas>=10) return qtd(respondidas)+" questões respondidas. Cada uma deixa a próxima mais fácil.";
  return "Escolha o assunto e quantas questões cabem no seu tempo.";
}

type Props=PainelProps & {recentes?:Rodada[]; diaria?:Questao; destino?:(r:Rodada)=>string;
  /** O texto das provas, que a busca por palavras precisa, desce só quando alguém busca. */
  busca?:"parada"|"baixando"|"pronta"|"falhou"; pedirTextos?:()=>void};

export function Filtros({questoes,dados,iniciar,recentes=[],diaria,destino=()=>"#/treinar",busca="pronta",pedirTextos}:Props){
  const {guia}=useTurma();
  const turma=usarMaisErradas();
  const [atalhoReal,treinarDificeis]=useState(false);
  const [banco,guardarBanco]=useState<BancoReal|null>();
  const base=useMemo(()=>indexar(questoes,dados,turma,banco),[questoes,dados,turma,banco]);
  const nome=usarNome();
  const {prefs,alternar:alternarPreferencia}=usarPreferenciasSessao();
  function doEndereco():Recorte|null{
    const pedido=daConsulta(lerConsulta(),tipo=>arvoreAssuntos(base.filter(l=>doTipo(l.q,{tipo}))));
    return pedido&&semInexistentes(base,pedido);
  }
  const [f,definir]=useState<Recorte>(()=>{
    // O endereço manda; sem filtro nele, volta a montagem desta aba.
    const inicial=doEndereco()??semInexistentes(base,lerRascunho());
    // Quem já respondeu tudo cai em "Todas", não em zero questões.
    return mesmo(inicial,PADRAO)&&!filtrar(base,PADRAO).length?{...PADRAO,estado:"todas"}:inicial;
  });
  useEffect(()=>{
    if((!f.real&&!atalhoReal)||banco) return;
    let ativo=true;
    guardarBanco(undefined);
    void carregarBanco().then(resultado=>{
      if(!ativo) return;
      guardarBanco(resultado);
      if(!resultado) treinarDificeis(false);
    });
    return ()=>{ativo=false};
  },[f.real,atalhoReal]);
  useEffect(()=>{
    if(!atalhoReal||!banco) return;
    treinarDificeis(false);
    const recorte:Recorte={...PADRAO,estado:"todas",real:"dificil"};
    const lista=filtrar(base,recorte);
    if(lista.length) iniciar(montarSessao(lista,recorte,Date.now()),"treino");
  },[atalhoReal,banco,base,iniciar]);
  useEffect(()=>{try{sessionStorage.setItem(CHAVE_RASCUNHO,JSON.stringify(f))}catch{/* sem armazenamento, o filtro vale só nesta tela */}},[f]);
  const atualizar=(parte:Partial<Recorte>)=>definir(atual=>({...atual,...parte}));

  // A busca vai para o filtro depois de 250 ms sem digitar, e as contagens usam a versão adiada do filtro.
  const [digitada,digitar]=useState(f.busca);
  useEffect(()=>{digitar(f.busca)},[f.busca]);
  useEffect(()=>{
    if(digitada===f.busca) return;
    const t=window.setTimeout(()=>atualizar({busca:digitada}),250);
    return ()=>clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[digitada]);
  const buscando=!!f.busca.trim()||!!digitada.trim();
  useEffect(()=>{if(buscando) pedirTextos?.()},[buscando,pedirTextos]);
  const adiado=useDeferredValue(f);
  const contagem=useMemo(()=>contar(base,adiado),[base,adiado]);
  const pendente=(!!f.real&&banco===undefined)||(f.estado==="turmaErra"&&turma===undefined)||digitada!==f.busca||adiado!==f||(buscando&&(busca==="parada"||busca==="baixando"));
  // Questão não respondida não tem dificuldade: nesse caso as pílulas contam (e escolhem) entre todas as respondidas.
  const porDificuldade=useMemo(()=>adiado.estado==="novas"?contar(base,{...adiado,estado:"todas"}).porDificuldade:contagem.porDificuldade,[base,adiado,contagem]);

  const grupo=useMemo(()=>base.filter(l=>doTipo(l.q,f)),[base,f.tipo,f.simulados,f.categoria,f.programa]); // eslint-disable-line react-hooks/exhaustive-deps
  const arvore=useMemo(()=>arvoreAssuntos(grupo),[grupo]);
  const temTurma=grupo.some(l=>l.turmaErra);
  useEffect(()=>{
    if(f.estado==="turmaErra"&&turma!==undefined&&!temTurma) atualizar({estado:"todas"});
  },[f.estado,turma,temTurma]);
  // O endereço acompanha o filtro: dá para copiar, guardar nos favoritos do navegador e voltar. Tocar em Treinar de novo volta ao padrão.
  useEffect(()=>{trocarConsulta(paraConsulta(f,arvore))},[f,arvore]);
  // Mantenha o ouvinte durante as renderizações disparadas pela navegação.
  const relerFiltro=useRef<()=>void>(()=>{});
  useEffect(()=>{
    relerFiltro.current=()=>{
      if(!/^#\/?treinar\/?(\?|$)/.test(location.hash)) return;
      const pedido=doEndereco();
      if(pedido) definir(pedido); else limpar();
    };
  });
  useEffect(()=>{
    const ouvir=()=>relerFiltro.current();
    window.addEventListener("hashchange",ouvir);
    return ()=>window.removeEventListener("hashchange",ouvir);
  },[]);
  const provas=useMemo(()=>[...new Map(grupo.map(({q})=>[q.prova.id,q.prova])).values()].sort((a,b)=>b.ano-a.ano||a.nome.localeCompare(b.nome,"pt-BR")),[grupo]);
  // Mostrar apenas origens presentes no acervo.
  const porTipo=useMemo(()=>chaves(tipos).flatMap((tipo):Pick<Recorte,"tipo"|"categoria">[]=>tipo==="externa"?[...listaCategorias.map(c=>({tipo,categoria:c})),{tipo}]:[{tipo}]).map(t=>{
    const existe=base.some(l=>doTipo(l.q,t));
    return {...t,existe,nome:t.categoria?categorias[t.categoria].nome:tipos[t.tipo].replace(" • "," · "),
      descricao:t.categoria?categorias[t.categoria].descricao:DESCRICAO_TIPO[t.tipo]};
  }).filter(t=>t.existe),[base]);
  const prontos=useMemo(()=>atalhos(base),[base]);
  const temClassificacao=arvore.some(t=>t.nome!=="Sem classificação");
  const temImagem=grupo.some(l=>temFigura(l.q)), temComentario=grupo.some(l=>l.comentada);
  const porNome=f.tipo==="todas"||f.tipo==="externa"||f.tipo==="simulado";
  const temPed=porTipo.some(t=>t.tipo==="simulado");
  const livres=f.tipo==="discursiva";
  const [caderno,buscarCaderno]=useState("");
  const [expandir,mostrarTodos]=useState(false);

  const edicoes=useMemo(()=>{
    if(!caderno.trim())return provas;
    const termos=dobrar(caderno).trim().split(/\s+/);
    return provas.filter(p=>{
      const texto=dobrar(p.nome+" "+p.ano);
      return termos.every(t=>texto.includes(t));
    });
  },[provas,caderno]);
  const oferecidas=expandir?edicoes:edicoes.filter((p,i)=>i<8||f.provas.includes(p.id));
  const areasR4=useMemo(()=>{
    const edicoes=new Map(base.map(l=>[l.q.prova.id,l.q.prova]));
    return new Set([...edicoes.values()].filter(p=>categoria(p)==="r4").flatMap(p=>programasDe(p.id)));
  },[base]);
  useEffect(()=>{buscarCaderno("");mostrarTodos(false)},[f.tipo,f.categoria,f.programa]);

  // A próxima edição inteira: a mais recente com gabarito da banca que ainda não foi concluída.
  const provaInteira=useMemo(()=>{
    const lista=[...new Map(base.filter(l=>l.q.prova.tipo==="objetiva"&&l.q.prova.corrigidas>0).map(l=>[l.q.prova.id,l.q.prova])).values()].sort((a,b)=>b.ano-a.ano);
    return lista.find(p=>!progresso({chave:"prova-"+p.id} as Rodada).fim)??lista[0];
  },[base]);

  const [semente,sortear]=useState(Date.now);
  const [gaveta,abrirGaveta]=useState(false);
  const [rascunhoQtd,rascunharQtd]=useState<string|null>(null);

  const total=contagem.total;
  // Mesmo com filtros, somar as edições ou os assuntos revelaria o tamanho do banco.
  const tudo=total>0&&(!f.limite||f.limite>=total)&&!pessoal(f.estado);
  const quantidade=f.limite?Math.min(f.limite,total):total;
  const simulado=f.modo==="simulado";
  const minutos=Math.max(1,Math.round(quantidade*(simulado?1.5:0.8)));
  const mapa=useMemo(()=>new Map(questoes.map(q=>[q.id,q])),[questoes]);
  const corrigidas=useMemo(()=>dados.historico.filter(t=>{
    const q=mapa.get(t.id);
    return t.certa!==null&&q&&!estimada(q);
  }),[dados.historico,mapa]);
  const acerto=corrigidas.length?Math.round(100*corrigidas.filter(t=>t.certa).length/corrigidas.length):null;
  const respondidas=useMemo(()=>new Set(dados.historico.map(t=>t.id)).size,[dados.historico]);

  // Assuntos marcados, agrupados por área (área inteira vira um nome só).
  const marcados=new Set(f.temas);
  const inteiras=arvore.filter(no=>no.filhos.every(c=>marcados.has(c)));
  const soltos=arvore.flatMap(no=>inteiras.includes(no)?[]:no.filhos.filter(c=>marcados.has(c)).map(c=>c.slice(no.nome.length+1)));
  const selecionados=inteiras.length+soltos.length;
  function rotuloOQue(r:Recorte){
    if(r!==f){
      // Recorte de um filtro salvo: resume pelo que dá para saber sem a árvore do tipo dele.
      const areas=new Set(r.temas.map(c=>c.split("/")[0]));
      if(r.temas.length===1) return r.temas[0].split("/").slice(1).join("/");
      if(areas.size===1) return [...areas][0];
      return r.temas.length?r.temas.length+" assuntos":nomeCurto(r);
    }
    if(selecionados===1) return inteiras[0]?.nome??soltos[0];
    return selecionados>1?selecionados+" assuntos":nomeCurto(f);
  }
  const rotuloFiltro=(r:Recorte)=>[rotuloOQue(r),SITUACAO_CURTA[r.estado],r.real&&faixas[r.real]+" na prova real",r.limite||"todas"].filter(Boolean).join(" · ");

  // Filtros salvos (mesma chave e mesmo formato de antes: {nome, f}).
  const [salvos,guardarSalvos]=useState(lerSalvos);
  const [aviso,avisar]=useState("");
  const [pedido,pedir]=useState<{tipo:"salvar"}|{tipo:"renomear";salvo:Salvo}|null>(null);
  const [desfazer,definirDesfazer]=useState<{texto:string;voltar:()=>void}|null>(null);
  useEffect(()=>{
    if(!desfazer) return;
    const t=window.setTimeout(()=>definirDesfazer(null),8000);
    return ()=>clearTimeout(t);
  },[desfazer]);
  function gravarSalvos(lista:Salvo[]){
    try{localStorage.setItem(chaveLocal,JSON.stringify(lista));guardarSalvos(lista);avisar("");return true}
    catch{avisar("O navegador bloqueou o armazenamento. Você ainda pode iniciar a sessão.");return false}
  }
  const visiveis=salvos.filter(s=>s.f.estado!=="turmaErra"||base.some(l=>l.turmaErra&&doTipo(l.q,s.f)));
  const salvoAtual=salvos.find(s=>mesmo(s.f,f));
  function aplicar(novo:Recorte){
    definir(semInexistentes(base,novo));
    avisar("");
  }
  function limpar(){
    const alvo=filtrar(base,PADRAO).length?PADRAO:{...PADRAO,estado:"todas" as const};
    if(!mesmo(alvo,f)){const antes=f;definirDesfazer({texto:"Filtros de volta ao padrão.",voltar:()=>definir(antes)})}
    definir(alvo);
  }
  function apagarSalvo(salvo:Salvo){
    const antes=salvos;
    if(gravarSalvos(salvos.filter(s=>s!==salvo))) definirDesfazer({texto:"Filtro “"+salvo.nome+"” apagado.",voltar:()=>gravarSalvos(antes)});
  }

  function comecar(){
    if(!total||pendente) return;
    iniciar(montarSessao(filtrar(base,f),f,semente),f.modo,false,f.minutos);
  }
  async function copiarLink(){
    try{await navigator.clipboard.writeText(location.href);avisar("Link copiado. Ele abre esta mesma montagem em outro aparelho.")}
    catch{avisar("Não deu para copiar sozinho. O endereço no alto do navegador já é o link deste filtro.")}
  }
  const feitaHoje=diaria?dados.historico.filter(t=>t.id===diaria.id&&chaveDoDia(t.data)===chaveDoDia(Date.now())).at(-1):undefined;
  function rapida(r:Recorte){
    iniciar(montarSessao(filtrar(base,r),r,Date.now()),r.modo,false,r.minutos);
  }

  const ids=useMemo(()=>total&&!pendente?montarSessao(filtrar(base,f),f,semente):[],[base,f,semente,total,pendente]);


  // Filtros fora do caminho principal que estão valendo, cada um com o seu "tirar".
  const valem:{rotulo:string;tirar:Partial<Recorte>}[]=[
    ...provas.filter(p=>f.provas.includes(p.id)).map(p=>({rotulo:porNome||p.tipo==="simulado"?p.nome:String(p.ano),tirar:{provas:f.provas.filter(x=>x!==p.id)}})),
    ...(f.real?[{rotulo:faixas[f.real]+" na prova real",tirar:{real:undefined}}]:[]),
    ...(f.dificuldade?[{rotulo:DIFICULDADES.find(d=>d[0]===f.dificuldade)![1],tirar:{dificuldade:"" as const}}]:[]),
    ...(f.busca.trim()?[{rotulo:"texto “"+f.busca.trim()+"”",tirar:{busca:""}}]:[]),
    ...(f.simulados?[{rotulo:"com Ped Simulados",tirar:{simulados:false}}]:[]),
    ...(f.imagem?[{rotulo:"só com imagem",tirar:{imagem:false}}]:[]),
    ...(f.comentario?[{rotulo:"só com comentário",tirar:{comentario:false}}]:[]),
    ...(f.tipo==="objetiva"&&!f.chave?[{rotulo:"inclui sem correção",tirar:{chave:true}}]:[]),
    ...(f.tipo!=="objetiva"&&f.chave?[{rotulo:"só com correção",tirar:{chave:false}}]:[]),
    ...(f.ordem!=="mista"?[{rotulo:ordens[f.ordem].toLowerCase(),tirar:{ordem:"mista" as const}}]:[])
  ];
  const listaValem=valem.length>0 && <ul className="tn-valem" aria-label="Outros filtros que valem">
    {valem.map(v=><li key={v.rotulo}><button type="button" className="tn-valem__tirar" onClick={()=>atualizar(v.tirar)} aria-label={"Tirar o filtro "+v.rotulo}>{v.rotulo}<X size={12} aria-hidden="true"/></button></li>)}
  </ul>;

  const escolha=rotuloOQue(f)+" · "+SITUACAO_CURTA[f.estado];
  const verbo=simulado?"Iniciar simulado":"Responder";
  const rotuloComecar=total===0?"Ajuste os filtros":verbo+" "+(tudo?"todas":quantidade)+" · "+escolha;
  const botaoComecar=(classe:string)=><button type="button" className={"tn-comecar "+classe} disabled={total===0||pendente} onClick={comecar} title={rotuloComecar} aria-label={rotuloComecar}>
    {total===0?"Ajuste os filtros":<>
      <span className="tn-comecar__verbo">{verbo} <b className="tn-num">{tudo?"todas":quantidade}</b> <ArrowRight size={18} aria-hidden="true"/></span>
      <span className="tn-comecar__escolha">{escolha}</span>
    </>}
  </button>;

  const totalLinha=<p className="tn-resumo__total"><strong className="tn-num">{total===0?0:tudo?"Todas":qtd(quantidade)}</strong> {tudo?"as questões":questoesDe(quantidade)}</p>;
  const escolhas=(sufixo:string)=><>
    <div className="tn-resumo__grupo">
      <span className="tn-resumo__rotulo" id={"tn-quantas"+sufixo}>Quantas questões</span>
      <div className="tn-quantas" role="group" aria-labelledby={"tn-quantas"+sufixo}>
        {LIMITES.map(n=><button key={n} type="button" className="tn-escolha" aria-pressed={f.limite===n} disabled={total<n&&f.limite!==n} onClick={()=>atualizar({limite:n})}>{n}</button>)}
        <button type="button" className="tn-escolha" aria-pressed={f.limite===0} onClick={()=>atualizar({limite:0})}>Todas</button>
        <label className="tn-outra">
          <span className="so-leitor">Quantidade personalizada</span>
          <input className="tn-entrada" type="number" inputMode="numeric" min="1" step="1" placeholder="Outra"
            value={rascunhoQtd??(f.limite&&!LIMITES.includes(f.limite)?f.limite:"")} onChange={e=>rascunharQtd(e.target.value)}
            onBlur={()=>{if(rascunhoQtd===null) return;const n=Math.floor(Number(rascunhoQtd));atualizar({limite:n>0?Math.min(n,9999):0});rascunharQtd(null)}}
            onKeyDown={e=>{if(e.key==="Enter") e.currentTarget.blur()}}/>
        </label>
      </div>
    </div>
    <div className="tn-resumo__grupo">
      <span className="tn-resumo__rotulo" id={"tn-modo"+sufixo}>Como responder</span>
      <div className="tn-modos" role="radiogroup" aria-labelledby={"tn-modo"+sufixo}>
        <button type="button" role="radio" aria-checked={!simulado} className="tn-modo" onClick={()=>atualizar({modo:"treino"})}>
          <BookOpen size={18} aria-hidden="true"/><span><strong>Treino</strong><small>{livres?"Resposta livre, uma a uma":"Gabarito a cada resposta"}</small></span>
        </button>
        <button type="button" role="radio" aria-checked={simulado} className="tn-modo" onClick={()=>atualizar({modo:"simulado"})}>
          <Clock size={18} aria-hidden="true"/><span><strong>Simulado</strong><small>Cronômetro e gabarito no fim</small></span>
        </button>
      </div>
      </div>
    {simulado && <div className="tn-resumo__grupo">
      <span className="tn-resumo__rotulo" id={"tn-tempo"+sufixo}>Tempo de prova</span>
      <div className="tn-quantas" role="group" aria-labelledby={"tn-tempo"+sufixo}>
        {DURACOES.map(([n,rotulo])=><button key={n} type="button" className="tn-escolha tn-escolha--tempo" aria-pressed={(f.minutos||0)===n} onClick={()=>atualizar({minutos:n||undefined})}>{rotulo}</button>)}
      </div>
      <p className="tn-nota">{f.minutos?quantidade>0&&!tudo?"Dá cerca de "+(f.minutos/quantidade).toLocaleString("pt-BR",{maximumFractionDigits:1})+" min por questão. Dá para mudar dentro da sessão.":"Dá para mudar dentro da sessão.":"O relógio só conta o tempo. No TEP são 4 horas."}</p>
    </div>}
  </>;
  const fontesSessao=useMemo(()=>resumoChaves(ids,mapa,!tudo),[ids,mapa,tudo]);
  const linhasResumo=<dl className="tn-resumo__dados">
    <div><dt>Prova</dt><dd>{f.programa?programas[f.programa]:f.categoria?categorias[f.categoria].nome:tipos[f.tipo].replace(" • "," · ")}</dd></div>
    <div><dt>Assunto</dt><dd>{selecionados?rotuloOQue(f):"Todos"}</dd></div>
    {fontesSessao&&<div><dt>Correção</dt><dd>{fontesSessao}</dd></div>}
    <div><dt>Situação</dt><dd>{estados[f.estado]}</dd></div>
    {total>0 && !tudo && <div><dt>Duração</dt><dd>{simulado&&f.minutos?f.minutos/60+" h":"cerca de "+minutos+" min"}</dd></div>}
    {acerto!==null && <div><dt>Seu acerto</dt><dd className="tn-num">{acerto}%</dd></div>}
  </dl>;
  const acoesResumo=<>
    <div className="tn-resumo__acoes">
      <button type="button" className="tn-fantasma" onClick={()=>pedir({tipo:"salvar"})} disabled={!!salvoAtual||salvos.length>=MAXIMO_SALVOS}
        title={salvoAtual?"Salvo como “"+salvoAtual.nome+"”":"Guardar este filtro com um nome"}>
        {salvoAtual?<Check size={16} aria-hidden="true"/>:<Star size={16} aria-hidden="true"/>} {salvoAtual?"Filtro salvo":"Salvar filtro"}
      </button>
      <button type="button" className="tn-fantasma" title="O link abre esta mesma montagem em outro aparelho" onClick={copiarLink}><Link2 size={16} aria-hidden="true"/> Copiar link do filtro</button>
      <button type="button" className="tn-fantasma" title="Voltar ao padrão: TEP objetivas, não respondidas, 20" onClick={limpar}><RefreshCcw size={16} aria-hidden="true"/> Limpar tudo</button>
    </div>
    {desfazer && <p className="tn-desfazer" role="status">{desfazer.texto} <button type="button" onClick={()=>{desfazer.voltar();definirDesfazer(null)}}>Desfazer</button></p>}
    {aviso && <p className="tn-nota" role="status">{aviso}</p>}
  </>;
  const previa=ids.length>0 && <section className="tn-previa" aria-labelledby={"tn-previa-titulo"}>
    <header>
      <h3 id="tn-previa-titulo">Prévia da sessão</h3>
      {f.ordem==="mista" && <button type="button" className="tn-fantasma" onClick={()=>sortear(Date.now())}><RefreshCcw size={15} aria-hidden="true"/> Sortear de novo</button>}
    </header>
    <ol>{ids.slice(0,20).map(id=>{const q=mapa.get(id)!;return <li key={id}>{q.prova.nome} · nº {q.numero} · {origemChave(q)}</li>})}</ol>
    {ids.length>20 && <p className="tn-nota">{tudo?"E todas as outras":"Mais "+qtd(ids.length-20)+" "+questoesDe(ids.length-20)}</p>}
  </section>;

  const sugestoes=total===0&&!pendente?recuperar(base,f):[];
  const situacoes=chaves(estados).filter(k=>k==="turmaErra"?temTurma:!livres||SITUACOES_LIVRES.includes(k));
  const nAvancados=avancados(f);
  const nMais=nAvancados-Number(!!f.dificuldade);
  // Tudo aberto, uma seção embaixo da outra: título, o que está valendo agora e o conteúdo.
  const bloco=(id:string,titulo:string,conta:ReactNode,texto:ReactNode,filhos:ReactNode)=>
    <section className="tn-bloco" id={"tn-"+id} aria-labelledby={"tn-"+id+"-titulo"}>
      {id==="prova"?<>
        <header className="tn-bloco__cabeca"><h3 id="tn-prova-titulo">{titulo}</h3><p>{texto}</p></header>
        {filhos}
      </>:<details>
        <summary id={"tn-"+id+"-titulo"}>{titulo} <span className="tn-bloco__n tn-num">{conta||"Todas"}</span></summary>
        <div className="tn-opcional"><p className="tn-nota">{texto}</p>{filhos}</div>
      </details>}
    </section>;

  const vistas=recentes.slice(0,4);

  return <div className="tn">
    <section className="tn-palco" aria-labelledby="tn-titulo">
      <div className="tn-palco__texto">
        <p className="tn-trilha"><span>Estudar</span><span aria-hidden="true">/</span><span>Treinar</span></p>
        <h1 id="tn-titulo">Montar sessão</h1>
        <p className="tn-palco__frase">{fraseTreinar(respondidas,acerto,prontos.find(a=>a.id==="revisar")?.n??0,nome)}</p>
        <button type="button" className="tn-rapido" disabled={!total||pendente} onClick={comecar}>
          <Zap size={20} aria-hidden="true"/>
          <span><strong>{!total?"Ajuste os filtros":verbo+" "+(tudo?"todas":quantidade)}</strong><small>{escolha}</small></span>
        </button>
        <p className="tn-palco__links">
          <a href="#/provas"><BookOpen size={15} aria-hidden="true"/> Cadernos de prova</a>
          <a href="#/temas"><ChartNoAxesColumn size={15} aria-hidden="true"/> Temas que mais caem</a>
          <a href="#/cronograma"><CalendarDays size={15} aria-hidden="true"/> Hoje no cronograma</a>
          <a href="#/flashcards"><Layers size={15} aria-hidden="true"/> Flashcards</a>
        </p>
      </div>
      <div className="tn-palco__arte"><Passeio rota="treinar"/></div>
    </section>

    <details className="tn-recortes">
      <summary>Atalhos rápidos <small>Comece sem montar filtros</small></summary>
      <ul>
        {prontos.map(a=>{
          const Icone=ICONE_ATALHO[a.id], vai=a.recorte.limite?Math.min(a.recorte.limite,a.n):a.n;
          const meu=pessoal(a.recorte.estado);
          return <li key={a.id}>
            <button type="button" className="tn-atalho" disabled={!a.n} onClick={()=>rapida(a.recorte)}
              aria-label={a.titulo+": "+(a.n?"começar "+vai+(meu&&a.n>vai?" de "+qtd(a.n):"")+", "+a.dica:"nenhuma questão agora")}>
              <Icone size={18} aria-hidden="true"/>
              <span className="tn-atalho__nome">{a.titulo}<small>{a.n?a.dica:"nenhuma agora"}</small></span>
              <b className="tn-num tn-atalho__n">{qtd(meu?a.n:vai)}</b>
            </button>
          </li>;
        })}
        {provaInteira && <li>
          <a className="tn-atalho" href={"#/treinar/"+provaInteira.id} aria-label={"Prova inteira: "+provaInteira.nome+", na ordem do caderno"}>
            <BookOpen size={18} aria-hidden="true"/>
            <span className="tn-atalho__nome">Prova inteira<small>{provaInteira.nome}, na ordem do caderno</small></span>
            <ArrowRight size={18} aria-hidden="true"/>
          </a>
        </li>}
      </ul>
    </details>

    {visiveis.length>0 && <section className="tn-salvos" aria-labelledby="tn-salvos-titulo">
      <h2 id="tn-salvos-titulo" className="tn-rotulo"><Star size={15} aria-hidden="true"/> Seus filtros salvos</h2>
      <ul className="tn-salvos__lista">
        {visiveis.map(s=><li key={s.nome} className="tn-salvo">
          <button type="button" className="tn-salvo__usar" aria-pressed={s===salvoAtual} onClick={()=>aplicar(s.f)}>
            <strong>{s.nome}</strong><small>{rotuloFiltro(s.f)}</small>
          </button>
          <button type="button" className="tn-salvo__acao" aria-label={"Renomear o filtro "+s.nome} title="Renomear" onClick={()=>pedir({tipo:"renomear",salvo:s})}><Pencil size={15}/></button>
          <button type="button" className="tn-salvo__acao" aria-label={"Apagar o filtro "+s.nome} title="Apagar" onClick={()=>apagarSalvo(s)}><Trash2 size={15}/></button>
        </li>)}
      </ul>
      {salvos.length>=MAXIMO_SALVOS&&!salvoAtual && <p className="tn-nota">Chegou a {MAXIMO_SALVOS} filtros salvos: apague um para salvar outro.</p>}
    </section>}

    <div className="tn-grade">
      <div className="tn-montagem" role="region" aria-labelledby="tn-montagem-titulo">
        <h2 className="so-leitor" id="tn-montagem-titulo">Personalizar sessão</h2>
        {total===0&&!pendente && <div className="tn-estado" role="status">
          <Personagem quem={guia} movimento="pensando" tamanho={96}/>
          <div>
            <h3>Nenhuma questão atende a esse recorte.</h3>
            <p>{f.busca.trim()?"Nenhuma questão contém “"+f.busca.trim()+"”. A busca procura no enunciado, nas alternativas, no tema e na prova, e exige todas as palavras."
              :sugestoes.length?"O jeito mais curto de voltar a ter questões:":"Tire um filtro por vez. O botão volta a habilitar assim que houver questões."}</p>
            <div className="tn-estado__acoes">
              {sugestoes.map(s=><button key={s.rotulo} type="button" className="tn-botao tn-botao--contorno" onClick={()=>atualizar(s.parcial)}>{s.rotulo}</button>)}
              <button type="button" className="tn-fantasma" onClick={limpar}><RefreshCcw size={16} aria-hidden="true"/> Voltar ao padrão</button>
            </div>
          </div>
        </div>}

        {bloco("prova","Prova",null,"Escolha uma origem ou misture todas na mesma sessão.",<>
          <div className="tn-provas" role="radiogroup" aria-label="Prova">
            {porTipo.map(t=><button key={t.tipo+(t.categoria??"")} type="button" role="radio" className="tn-prova" aria-checked={f.tipo===t.tipo&&f.categoria===t.categoria}
              title={t.descricao} onClick={()=>{if(t.tipo!==f.tipo||t.categoria!==f.categoria) aplicar({...padraoDoTipo(t.tipo),...(t.categoria?{categoria:t.categoria}:{}),ordem:f.ordem,modo:f.modo,limite:f.limite})}}>
              <strong>{t.nome}</strong>
              <small className="so-leitor">{t.descricao}</small>
              <Check size={16} aria-hidden="true"/>
            </button>)}
          </div>
          {f.categoria==="r4"&&<div className="tn-r4">
            <label>Especialidade de destino
              <select className="tn-entrada" value={f.programa??""} onChange={e=>{
                const v=e.target.value;
                aplicar({...f,programa:ehPrograma(v)?v:undefined,provas:[],temas:[]});
              }}>
                <option value="">Todas as especialidades</option>
                {listaProgramas.filter(id=>areasR4.has(id)).map(id=><option key={id} value={id}>{programas[id]}</option>)}
              </select>
            </label>
            <a href={catalogoR4(f.programa)}>Ver cadernos e fontes</a>
            <small>A seleção considera o programa do caderno, que pode atender a mais de uma área.</small>
          </div>}
          {f.tipo==="todas"&&<p className="tn-nota">Misture questões objetivas, discursivas e simulados. Para excluir as questões sem correção, marque a opção em Mais filtros.</p>}
          {f.tipo==="objetiva" && temPed && <label className="tn-caixa"><input type="checkbox" checked={!!f.simulados} onChange={e=>atualizar({simulados:e.target.checked||undefined,...(e.target.checked?{}:{provas:f.provas.filter(p=>base.some(l=>l.q.prova.id===p&&l.q.prova.tipo==="objetiva"))})})}/>
            <span>Juntar os Ped Simulados<small>Questões autorais, com quatro alternativas, no meio das do TEP.</small></span></label>}
          {(f.tipo==="externa"||f.tipo==="todas") && grupo.some(({q})=>(!f.provas.length||f.provas.includes(q.prova.id))&&semEnunciado(q)) && <p className="tn-aviso">Para as questões sem enunciado, tenha a prova em mãos e marque a resposta aqui.</p>}
          {livres && <p className="tn-aviso">Nas discursivas você escreve a resposta. Não há correção automática.</p>}
          <div className="tn-grupo tn-busca-texto">
            <label className="tn-grupo__rotulo" htmlFor="busca-acervo">{f.tipo==="externa"?"Buscar nos cadernos":"Buscar no texto das questões"} <small>filtra a sessão pelas palavras</small></label>
            <div className="tn-busca">
              <Search size={18} aria-hidden="true"/>
              <input id="busca-acervo" className="tn-entrada" type="search" autoComplete="off" placeholder={f.tipo==="externa"?"Instituição, ano ou especialidade":"Ex.: bronquiolite, Kawasaki, 2019"} value={digitada} onFocus={pedirTextos} onChange={e=>digitar(e.target.value)}/>
              {digitada && <button type="button" className="tn-busca__limpar" onClick={()=>digitar("")} aria-label="Limpar as palavras do texto"><X size={16}/></button>}
            </div>
            {buscando&&(busca==="baixando"||busca==="falhou")&&<p className="tn-nota" role="status">{busca==="baixando"?"Buscando no texto das questões…":
              <>O texto das questões não carregou. A busca vale para prova e assunto. <button type="button" className="tn-fantasma" onClick={pedirTextos}>Tentar de novo</button></>}</p>}
          </div>

        </>)}

        {bloco("assuntos","Assuntos",selecionados?selecionados+(selecionados===1?" marcado":" marcados"):"Todos os assuntos",
          selecionados?"A sessão sai só do que está marcado. Toque de novo para desmarcar.":"Sem marcar nenhum, entram todas as áreas. Marque a área inteira ou só os assuntos que quiser.",<>
          {temClassificacao
            ?<SeletorArvore arvore={arvore} marcados={f.temas} porArea={contagem.porArea} porAssunto={contagem.porAssunto} aoMudar={temas=>atualizar({temas})}/>
            :<p className="tn-aviso">Estas questões ainda não foram separadas por área. Use a busca no texto ou as edições, em Mais filtros.</p>}
          {f.tipo==="objetiva" && <a className="tn-incidencia" href="#/temas"><ChartNoAxesColumn size={16} aria-hidden="true"/><span>Não sabe por onde começar? <b>Veja os temas que mais caem</b></span></a>}
        </>)}

        {bloco("situacao","Situação",estados[f.estado],DESCRICAO_SITUACAO[f.estado],<>
          <div className="tn-pilulas" role="group" aria-label="Situação da questão">
            {situacoes.map(k=><button key={k} type="button" className="tn-pilula" aria-pressed={f.estado===k}
              disabled={k!=="todas"&&k!==f.estado&&!contagem.porEstado[k]} onClick={()=>atualizar({estado:k})}>
              {estados[k]}{pessoal(k) && <span className="tn-num">{qtd(contagem.porEstado[k])}</span>}
            </button>)}
          </div>
          {(f.tipo==="externa"||f.tipo==="todas")&&f.estado==="novas"&&<p className="tn-nota">Questões sem imagem com o mesmo enunciado e as mesmas alternativas contam uma vez, mesmo quando aparecem em mais de uma prova.</p>}
          <label className={"tn-caixa"+(temComentario?"":" tn-caixa--parada")}><input type="checkbox" checked={!!f.comentario} disabled={!temComentario&&!f.comentario} onChange={e=>atualizar({comentario:e.target.checked})}/>
            <span>Só questões com comentário{!temComentario && <small>Ainda não há questões comentadas nesta prova.</small>}</span></label>
          {(f.estado==="favoritas"||f.estado==="revisarHoje"||f.estado==="erradas") && <p className="tn-nota">
            {f.estado==="favoritas" && <a href="#/favoritas">Ver a lista das favoritas</a>}
            {f.estado==="revisarHoje" && <a href="#/revisao">Ajustar o ritmo da revisão</a>}
            {f.estado==="erradas" && <a href="#/erros">Abrir o caderno de erros</a>}
          </p>}
        </>)}

        {f.tipo==="objetiva" && bloco("real","Dificuldade na prova real",f.real?faixas[f.real]:"Qualquer uma",
          "Percentual de acertos no TEP. Ao escolher uma faixa, entram só questões com dados da SBP.",
          <div className="tn-pilulas" role="group" aria-label="Dificuldade na prova real">
            {chaves(faixas).map(id=><button key={id} type="button" className="tn-pilula" aria-pressed={f.real===id}
              onClick={()=>atualizar({real:f.real===id?undefined:id})}>
              {faixas[id]} <span>{id==="facil"?"75% ou mais":id==="media"?"40% a 74%":"menos de 40%"}</span>
            </button>)}
            <button type="button" className="tn-fantasma" disabled={atalhoReal} onClick={()=>treinarDificeis(true)}>
              As que mais derrubaram <ArrowRight size={16} aria-hidden="true"/>
            </button>
            {banco===null&&<p role="status">Não foi possível carregar os dados da SBP. Tente de novo.</p>}
          </div>)}

        {!livres && bloco("dificuldade","Dificuldade",f.dificuldade?<>{qtd(porDificuldade[f.dificuldade])} {questoesDe(porDificuldade[f.dificuldade])}</>:"Qualquer uma",
          "Para você, pela sua última resposta em cada questão."+(f.estado==="novas"?" Escolher uma troca a situação para Todas.":" Toque de novo para tirar."),<>
          <div className="tn-pilulas" role="group" aria-label="Dificuldade para você">
            {DIFICULDADES.map(([id,nome])=><button key={id} type="button" className="tn-pilula" aria-pressed={f.dificuldade===id}
              disabled={f.dificuldade!==id&&!porDificuldade[id]} onClick={()=>atualizar(f.dificuldade===id?{dificuldade:""}:{dificuldade:id,...(f.estado==="novas"?{estado:"todas" as const}:{})})}>
              {nome}<span className="tn-num">{qtd(porDificuldade[id])}</span>
            </button>)}
          </div>
          {!respondidas && <p className="tn-nota">Aparece aqui depois das suas primeiras respostas.</p>}
        </>)}

        {bloco("mais","Mais filtros",nMais?nMais+(nMais===1?" ativo":" ativos"):"Nenhum ativo","Escolha cadernos, opções de correção e ordem das questões.",<>
          <div className="tn-grupo">
            <span className="tn-grupo__rotulo" id="tn-edicoes">{porNome?"Caderno":"Edição"}</span>
            {provas.length>8&&<input className="tn-entrada" type="search" aria-label="Localizar caderno" placeholder="Filtrar cadernos por nome ou ano" value={caderno} onChange={e=>{buscarCaderno(e.target.value);mostrarTodos(false)}}/>}
            <div className={"tn-pilulas"+(porNome?" tn-pilulas--longas":"")} role="group" aria-labelledby="tn-edicoes">
              <button type="button" className="tn-pilula" aria-pressed={!f.provas.length} onClick={()=>atualizar({provas:[]})}>Todas</button>
              {oferecidas.map(p=>{
                const marcada=f.provas.includes(p.id), n=contagem.porProva.get(p.id)??0;
                return <button key={p.id} type="button" className="tn-pilula" aria-pressed={marcada} disabled={!marcada&&!n}
                  onClick={()=>atualizar({provas:alternar(f.provas,p.id)})}>{porNome||p.tipo==="simulado"?p.nome:p.ano}</button>;
              })}
            </div>
            {!edicoes.length&&<small>Nenhum caderno com esse nome ou ano.</small>}
            {(expandir||edicoes.length>oferecidas.length)&&<button className="tn-fantasma" type="button" aria-expanded={expandir} onClick={()=>mostrarTodos(!expandir)}>{expandir?"Mostrar menos":"Ver todos os "+edicoes.length+" cadernos"}</button>}
          </div>
          <div className="tn-grupo">
            <span className="tn-grupo__rotulo">Opções</span>
            <div className="tn-opcoes">
              {!livres && <label className="tn-caixa"><input type="checkbox" checked={f.chave} onChange={e=>atualizar({chave:e.target.checked})}/>
                <span>Só questões com correção{f.tipo==="objetiva" && <small>Inclui respostas prováveis identificadas. Desmarque para incluir questões sem nota.</small>}</span></label>}
              <label className={"tn-caixa"+(temImagem?"":" tn-caixa--parada")}><input type="checkbox" checked={f.imagem} disabled={!temImagem&&!f.imagem} onChange={e=>atualizar({imagem:e.target.checked})}/>
                <span>Só questões com imagem no enunciado{!temImagem && <small>Nenhuma questão desta prova tem imagem.</small>}</span></label>
              <label className="tn-caixa"><input type="checkbox" checked={!prefs.etiquetas} onChange={()=>alternarPreferencia("etiquetas")}/>
                <span>Esconder área e assunto durante o treino<small>O tema às vezes entrega a resposta. Vale para todas as sessões, e dá para mudar em Preferências.</small></span></label>
            </div>
          </div>
          <div className="tn-grupo">
            <span className="tn-grupo__rotulo" id="tn-ordem">{f.estado==="turmaErra"?"Ordem em caso de empate":"Ordem"}</span>
            <div className="tn-segmentos" role="radiogroup" aria-labelledby="tn-ordem">
              {chaves(ordens).map(o=><button key={o} type="button" role="radio" className="tn-segmento" aria-checked={f.ordem===o} onClick={()=>atualizar({ordem:o})}>{ordens[o]}</button>)}
            </div>
          </div>
        </>)}
      </div>

      <aside className="tn-resumo" id="tn-resumo" aria-labelledby="tn-resumo-titulo">
        <div className="tn-resumo__cartao">
          <header className="tn-resumo__cabeca">
            <h2 className="tn-rotulo" id="tn-resumo-titulo">Sua sessão</h2>
            <div aria-live="polite">{totalLinha}</div>
          </header>
          {linhasResumo}
          {listaValem}
          {escolhas("")}
          {botaoComecar("tn-resumo__comecar")}
          {acoesResumo}
          {previa}
        </div>
      </aside>
    </div>

    <div className="tn-extras">
      {diaria && <section className="tn-cartao tn-dia" aria-labelledby="tn-dia-titulo">
        <header>
          <h2 className="tn-rotulo" id="tn-dia-titulo"><Sparkles size={15} aria-hidden="true"/> Questão do dia</h2>
          <span className="tn-area" style={{"--cor":corDaArea(diaria.tema)} as React.CSSProperties}><i aria-hidden="true"/>{diaria.tema}</span>
        </header>
        {diaria.enunciado?<p className="tn-dia__texto">{diaria.enunciado}</p>:<div className="tn-dia__texto tn-dia__texto--espera" aria-hidden="true"><i/><i/><i/><i/></div>}
        {feitaHoje && <p className="tn-dia__feita" data-certa={feitaHoje.certa??undefined} role="status">{feitaHoje.certa?<><Check size={16} aria-hidden="true"/> Você acertou a de hoje.</>:feitaHoje.certa===false?<><X size={16} aria-hidden="true"/> Hoje não foi. Amanhã tem outra.</>:"Você já respondeu a de hoje."}</p>}
        <div className="tn-dia__pe">
          <small>{diaria.prova.nome} · nº {diaria.numero} · a mesma para todo mundo hoje</small>
          {feitaHoje?<a className="tn-botao tn-botao--contorno" href={"#/questao/"+encodeURIComponent(diaria.id)}>Ver o comentário <ArrowRight size={16} aria-hidden="true"/></a>
            :<a className="tn-botao" href={"#/questao/"+encodeURIComponent(diaria.id)}>Responder <ArrowRight size={16} aria-hidden="true"/></a>}
        </div>
      </section>}
      <section className="tn-cartao tn-recentes" aria-labelledby="tn-recentes-titulo">
        <header>
          <h2 className="tn-rotulo" id="tn-recentes-titulo"><History size={15} aria-hidden="true"/> Sessões recentes</h2>
          {recentes.length>0 && <a href="#/treinar/historico">Ver todas{recentes.length>vistas.length?" ("+recentes.length+")":""}</a>}
        </header>
        {!vistas.length?<p className="tn-nota">Nenhuma sessão por aqui ainda. A primeira que você começar aparece neste espaço, pronta para continuar de onde parou.</p>
        :<ul>{vistas.map(r=>{
          const caderno=r.chave.startsWith("prova-");
          const p=progresso(r), feito=p.fim?r.ids.length:Math.min(p.pos,r.ids.length);
          return <li key={r.chave}>
            <a className="tn-sessao" href={destino(r)}>
              <span className="tn-sessao__nome"><strong>{r.titulo}</strong>
                <small>{caderno?"Prova inteira":(r.modo==="simulado"?"Simulado":"Treino")+" · "+r.ids.length+" "+questoesDe(r.ids.length)}{r.inicio>0?" · "+new Date(r.inicio).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}):""}</small></span>
              <span className="tn-sessao__barra" aria-hidden="true"><i style={{width:Math.round(100*feito/Math.max(1,r.ids.length))+"%"}}/></span>
              <span className={"tn-sessao__acao"+(p.fim?" tn-sessao__acao--fim":"")}>{p.fim?"Ver resultado":feito?"Continuar · "+(caderno?Math.round(100*feito/Math.max(1,r.ids.length))+"%":feito+" de "+r.ids.length):"Começar"}</span>
            </a>
          </li>;
        })}</ul>}
      </section>
    </div>

    <div className="tn-barra" role="region" aria-label="Começar a sessão">
      <button type="button" className="tn-barra__resumo" onClick={()=>abrirGaveta(true)} aria-haspopup="dialog"
        aria-label={(total===0?"Nenhuma questão":tudo?"Todas as questões":quantidade+" "+questoesDe(quantidade))+", modo "+(simulado?"Simulado":"Treino")+". Ajustar quantas questões e o modo"}>
        <strong>{total===0?"Nenhuma questão":tudo?"Todas":<><span className="tn-num">{qtd(quantidade)}</span> {questoesDe(quantidade)}</>} <SlidersHorizontal size={14} aria-hidden="true"/></strong>
        <span>{simulado?"Simulado":"Treino"} · ajustar</span>
      </button>
      {botaoComecar("tn-barra__comecar")}
    </div>
    <Gaveta titulo="Sua sessão" aberto={gaveta} aoFechar={()=>abrirGaveta(false)} rodape={botaoComecar("tn-gaveta__comecar")}>
      <div className="tn-gaveta__conteudo">
        {totalLinha}
        {escolhas("-gaveta")}
        {linhasResumo}
        {listaValem}
        {acoesResumo}
      </div>
    </Gaveta>
    {pedido?.tipo==="salvar" && <PedirNome titulo="Salvar este filtro" acao="Salvar" inicial={rotuloFiltro(f).replace(/ · /g," ").slice(0,40)}
      texto="Dê um nome curto. Ele fica no topo do Treinar e refaz este filtro com um toque. Fica guardado neste aparelho."
      aoFechar={()=>pedir(null)} aoConfirmar={nome=>{gravarSalvos([{nome,f},...salvos.filter(s=>s.nome!==nome&&!mesmo(s.f,f))].slice(0,MAXIMO_SALVOS));pedir(null)}}/>}
    {pedido?.tipo==="renomear" && <PedirNome titulo="Renomear filtro" acao="Renomear" inicial={pedido.salvo.nome} aoFechar={()=>pedir(null)}
      aoConfirmar={nome=>{gravarSalvos(salvos.filter(s=>s===pedido.salvo||s.nome!==nome).map(s=>s===pedido.salvo?{...s,nome}:s));pedir(null)}}/>}
  </div>;
}

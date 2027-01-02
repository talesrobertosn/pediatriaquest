import {compondoBusca} from "../componentes/composicaoBusca";
import {moverSugestao} from "./sugestoes";
import {linkPublico} from "../rota";
import {Brisa} from "../componentes/Brisa";
import {Esqueleto} from "../componentes/EsperaTurma";
import {Retrato} from "../componentes/Retrato";
import {usarFocoModal} from "../componentes/usarFocoModal";
import altaDia from "../arte/casa/biblioteca-alta-dia.webp";
import altaNoite from "../arte/casa/biblioteca-alta-noite.webp";
import tataLivros from "../arte/turma/biblioteca-vazia-tata.webp";
import {lazy,Suspense,useCallback,useEffect,useId,useMemo,useRef,useState,type CSSProperties,type KeyboardEvent,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {BookOpen,ChevronRight,CircleHelp,LayoutGrid,List,NotebookPen,Search,Star,X} from "lucide-react";
import {useTurma} from "../componentes/Turma";
import {lerDados} from "../treino/historico";
import {
  idDeLeitura,areaDoCatalogo,areasNaEstante,gruposDaEstante,nomesDaArea,corDaArea,AVISO_CLINICO,NOME_ESTADO,SELO_ANTIGO,novosPrimeiro,acaoDe,estadoDe,leituraDe,lerMarcas,normal,parouEm,pctDe,questoesDoResumo,separarQuestoes,semMovimento,linkResumo,urlResumo,usarEstante,usarGuardado,usarLigacoes,
  type Estado,type Leitura,type FichaLivro as Livro,
} from "./dados";
import {usarIndiceLivros,usarLivro,usarTextos,fichaAberta} from "./arquivos";
import {previaDe} from "./porta";
import {LIMITES} from "../treino/cota";
import {usarAcesso} from "../treino/niveis";
import {ExigeConta,PortaoConta} from "../componentes/ConviteConta";
import {Capa,Catalogo} from "./Estante";
import {Guia,ConviteGuia,type PassoGuia} from "./Guia";
import salaDia from "../arte/casa/biblioteca-dia.webp";
import salaNoite from "../arte/casa/biblioteca-noite.webp";
import gigiLendo from "../arte/turma/leitura-gigi-1.webp";
import "./biblioteca.css";

const Leitor=lazy(()=>import("./Leitor").then(m=>({default:m.Leitor})));
const Caderno=lazy(()=>import("./Caderno").then(m=>({default:m.Caderno})));

const PASSOS:PassoGuia[]=[
  {titulo:"Bem-vindo à Biblioteca",texto:"Cada resumo é um tema do TEP, organizado por grande área. Este tour leva menos de um minuto."},
  {alvo:'[data-guia="busca"]',titulo:"Ache o assunto",texto:"Digite o tema, a área ou uma palavra do texto. As sugestões abrem direto o resumo, a parte certa do resumo ou a área."},
  {alvo:'[data-guia="continuar"]',titulo:"Continue de onde parou",texto:"Os resumos que você começou ficam em Continuar lendo, com a parte em que parou. Um toque e o leitor abre no mesmo parágrafo."},
  {alvo:'[data-guia="filtros"]',titulo:"Uma área por vez",texto:"Escolha a área para ver só os resumos dela. Em Lista e filtros estão o progresso, os favoritos e a ordem."},
  {alvo:'[data-guia="caderno"]',titulo:"Seu caderno de estudo",texto:"Todos os grifos e notas de todos os resumos, guardados neste navegador. Dá para revisar em sequência e exportar."},
];

/**
 * Biblioteca do Ped (#/resumos), na estrutura da Biblioteca do Orto Questões:
 * - #/resumos: o salão ilustrado com a busca e os números, e a estante em fileiras de capas (ou a Lista);
 * - #/resumos/<id>?bloco=<bloco>: o leitor; #/resumos/caderno: Meu caderno de estudo.
 */
// A troca de rota desmonta a Biblioteca. Consome a intenção uma vez,
// apenas quando o retorno é feito nesta mesma aba.
let retornoDoErro=false;
function aoVoltar(e:React.MouseEvent<HTMLAnchorElement>){
  if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
  retornoDoErro=true;
}

export function Biblioteca({id}:{id?:string}){
  const [sub,consulta=""]=(id??"").split("?");
  const [repetiu,repetir]=useState(!sub&&retornoDoErro);
  useEffect(()=>{retornoDoErro=false},[]);
  const focarTentativa=useCallback((botao:HTMLButtonElement|null)=>{
    if(repetiu&&document.activeElement===document.body)botao?.focus();
  },[repetiu]);
  const {valor:inteiros,tentar:reabrir}=usarIndiceLivros(),acesso=usarAcesso("resumoInteiro");
  // Para quem não entrou, os livros já chegam cortados: nenhuma tela daqui para baixo conhece a parte fechada.
  const livros=useMemo(()=>acesso==="conferindo"?undefined:inteiros&&acesso==="fechado"?inteiros.map(fichaAberta):inteiros,[inteiros,acesso]);
  const opcoes=new URLSearchParams(consulta);
  const alvo=inteiros?.find(l=>l.id===sub);
  const ficha=opcoes.get("aprofundar")==="1"?alvo?.aprofundamento??alvo:alvo;
  const {valor:aberto,tentar}=usarLivro(acesso==="conferindo"?undefined:ficha,acesso==="fechado");
  const espera=<Esqueleto pagina forma="leitura">Abrindo a leitura…</Esqueleto>;
  if(livros===null)return <section className="bb-erro" role="alert"><h1>Não foi possível abrir a biblioteca</h1><p>Confira a conexão e tente de novo, por gentileza.</p><button type="button" className="botao principal" ref={focarTentativa} onClick={()=>{repetir(true);reabrir()}}>Tentar de novo</button></section>;
  if(livros===undefined)return sub?espera:<div className="bb"><SalaVazia/></div>;
  if(sub==="caderno")return <ExigeConta sobre="caderno" caminho="/resumos/caderno"><Suspense fallback={espera}><Caderno livros={livros}/></Suspense></ExigeConta>;
  if(sub){
    const livro=livros.find(l=>l.id===sub);
    if(!livro)return <section className="bb-erro"><h1>Resumo não encontrado</h1><p>Este resumo ainda não foi escrito, ou o endereço mudou.</p><a className="botao principal" href={linkPublico("resumos")} onClick={aoVoltar}>Ver a biblioteca</a></section>;
    if(aberto===undefined)return espera;
    if(!aberto)return <section className="bb-erro" role="alert"><h1>Não foi possível abrir o resumo</h1><button className="botao principal" ref={focarTentativa} onClick={()=>{repetir(true);tentar()}}>Tentar de novo</button><a href={linkPublico("resumos")} onClick={aoVoltar}>Voltar à biblioteca</a></section>;
    return <Suspense fallback={espera}><Leitor key={sub+acesso+consulta} livro={aberto} livros={livros} blocoInicial={opcoes.get("bloco")}/></Suspense>;
  }
  return <Salao livros={livros} retomando={repetiu}/>;
}

function Arte(){
  const {escuro}=useTurma();
  return <picture><source media="(max-width: 860px)" srcSet={escuro?altaNoite:altaDia}/><img className="bb-palco__arte" src={escuro?salaNoite:salaDia} alt="" width={1254} height={410} decoding="async" draggable={false} {...{fetchpriority:"high"}}/></picture>;
}
const SalaVazia=()=><header className="bb-salao"><div className="bb-palco"><Arte/><Brisa tipo="po"/><span className="bb-palco__veu"/></div><div className="bb-entrada bb-entrada--espera"><Esqueleto altura={220}>Abrindo a biblioteca…</Esqueleto></div></header>;

function usarSessao(nome:string,padrao:string){
  const chave="ped:livros:sessao:"+nome;
  const [v,definir]=useState(()=>{try{return sessionStorage.getItem(chave)??padrao}catch{return padrao}});
  return [v,useCallback((novo:string)=>{definir(novo);try{sessionStorage.setItem(chave,novo)}catch{/* sem sessionStorage: os filtros valem só nesta tela */}},[chave])] as const;
}

type Ordem="area"|"titulo"|"questoes"|"curtos"|"recentes";
const GRUPOS=["Todos","Por ler","Lendo","Lidos","Favoritos","Com grifos"] as const;

function tamanhoVisivel(){
  const tela=window.visualViewport;
  return {largura:window.innerWidth,altura:tela?.height??window.innerHeight,escala:tela?.scale??1};
}

// Não mova uma seleção já visível nem confunda um gesto de zoom com perda de altura.
function manterNaAltura(alvo:Element){
  const tela=window.visualViewport;
  const y=tela?.offsetTop??0;
  const topo=Math.max(y,document.querySelector(".cabecalho")?.getBoundingClientRect().bottom??0);
  const barra=document.querySelector(".navegacao-mobile")?.getBoundingClientRect();
  const fim=Math.min(y+(tela?.height??innerHeight),barra?.height?barra.top:innerHeight);
  const r=alvo.getBoundingClientRect();
  if(r.height>fim-topo)return;
  const margem=Math.min(6,(fim-topo-r.height)/2);
  const delta=r.bottom>fim?Math.ceil(r.bottom-fim+margem):r.top<topo?Math.floor(r.top-topo-margem):0;
  if(delta)window.scrollBy({top:delta,behavior:"instant"});
}

function Salao({livros,retomando}:{livros:Livro[];retomando:boolean}){
  const titulo=useRef<HTMLHeadingElement>(null);
  const campo=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(retomando&&document.activeElement===document.body)titulo.current?.focus();
  },[retomando]);
  const est=usarEstante();
  // Quantas questões cada tema tem é o ranking dos temas: sem conta, essas contas não aparecem.
  const temas=usarAcesso("temas"),todas=usarLigacoes(),ligacoes=temas==="livre"?todas:null;
  const previas=usarAcesso("resumoInteiro")==="fechado",semConta=usarAcesso("painel")==="fechado",[portao,abrirPortao]=useState(false);
  const [busca,buscar]=usarSessao("busca","");
  const [areaGuardada,escolher]=usarSessao("area","");
  const area=areaDoCatalogo(areaGuardada);
  const [grupo,filtrar]=usarSessao("grupo","Todos");
  const [ordem,ordenar]=usarSessao("ordem","area");
  const [vista,definirVista]=usarGuardado<"estante"|"lista">("vista","estante");
  const [ficha,definirFicha]=useState<Livro|null>(null);
  const [guia,definirGuia]=useState(false);

  const leitura=useCallback((l:Livro)=>leituraDe(l,est.leituras,est.lidos),[est.leituras,est.lidos]);
  const nQuestoes=useCallback((l:Livro)=>separarQuestoes(questoesDoResumo(ligacoes,l)).provas.length,[ligacoes]);
  const {valor:textos,tentar}=usarTextos(busca,previas);
  const pesquisaveis=useMemo(()=>livros.map(l=>({...l,texto:"",blocos:[],...textos?.get(l.id)})),[livros,textos]);
  const indexados=useMemo(()=>pesquisaveis.map(l=>{
    const grifos=lerMarcas(idDeLeitura(l));
    return {l,grifos:grifos.filter(m=>!m.marcador).length,indice:normal(l.titulo+" "+l.secoes.map(s=>s.titulo).join(" ")+" "+nomesDaArea(l.area).join(" ")+" "+l.texto+" "+grifos.map(m=>m.nota).join(" "))};
  }),[pesquisaveis]);
  const palavras=normal(busca).split(/\s+/).filter(Boolean);
  const passa=(g:string,l:Livro,grifos:number)=>{
    const e=estadoDe(leitura(l));
    return g==="Todos"||(g==="Por ler"?e==="novo":g==="Lendo"?e==="andamento":g==="Lidos"?e==="concluido":g==="Favoritos"?est.favoritos.includes(l.id):grifos>0);
  };
  const semGrupo=indexados.filter(x=>(!area||areaDoCatalogo(x.l.area)===area)&&palavras.every(p=>x.indice.includes(p)));
  const filtrados=useMemo(()=>{
    const lista=semGrupo.filter(x=>passa(grupo,x.l,x.grifos)).map(x=>x.l);
    if(palavras.length&&ordem==="area"){
      // Com busca, quem tem o termo no título vem primeiro.
      const peso=(l:Livro)=>palavras.every(p=>normal(l.titulo).includes(p))?0:1;
      return [...lista].sort((a,b)=>peso(a)-peso(b));
    }
    if(ordem==="titulo")return [...lista].sort((a,b)=>a.titulo.localeCompare(b.titulo,"pt-BR"));
    if(ordem==="questoes")return [...lista].sort((a,b)=>nQuestoes(b)-nQuestoes(a));
    if(ordem==="curtos")return [...lista].sort((a,b)=>a.palavras-b.palavras);
    if(ordem==="recentes")return [...lista].sort((a,b)=>(leitura(b)?.em??0)-(leitura(a)?.em??0));
    return novosPrimeiro(lista);
  },[semGrupo,grupo,ordem,nQuestoes,leitura]); // eslint-disable-line react-hooks/exhaustive-deps
  const contagem=Object.fromEntries(GRUPOS.map(g=>[g,semGrupo.filter(x=>passa(g,x.l,x.grifos)).length]));
  const ativos=!!(busca.trim()||area||grupo!=="Todos");
  const limpar=()=>{buscar("");escolher("");filtrar("Todos")};
  // Ao mudar favoritos em outra aba, o foco pode sumir junto com o
  // cartão ou o botão da lista vazia. Guardar a posição antes da atualização.
  const sala=useRef<HTMLDivElement>(null);
  // Os dois atalhos são desmontados na troca. Só transferir o foco na
  // mudança de vista, sem interromper a busca na abertura da Biblioteca.
  const vistaAnterior=useRef(vista);
  useEffect(()=>{
    if(vistaAnterior.current===vista)return;
    vistaAnterior.current=vista;
    const seletor=vista==="lista"?".bb-modo button":".bbc-filtro--lista";
    const botao=sala.current?.querySelector<HTMLButtonElement>(seletor);
    botao?.focus({preventScroll:true});
    if(vista==="estante")botao?.scrollIntoView({block:"center",inline:"nearest",behavior:semMovimento()?"auto":"smooth"});
  },[vista]);
  const focoFavorito=useRef<{alvo:Element;indice:number}|null>(null);
  const itensVisiveis=useCallback(()=>Array.from(sala.current?.querySelectorAll<HTMLElement>(".bbc-cartao,.bb-linha__titulo a")??[]),[]);
  const guardarFoco=useCallback(()=>{
    const alvo=document.activeElement;
    if(!alvo||!sala.current?.contains(alvo))return;
    const item=alvo.closest(".bbc-cartao,.bb-linha");
    const indice=item?itensVisiveis().findIndex(el=>item.contains(el)):alvo.matches(".bb-vazio button")?0:-1;
    if(indice>=0)focoFavorito.current={alvo,indice};
  },[itensVisiveis]);
  useEffect(()=>{
    const janela=window.visualViewport??window;
    let anterior=tamanhoVisivel();
    const ajustar=()=>{
      const antes=anterior;
      anterior=tamanhoVisivel();
      if(anterior.escala!==antes.escala||anterior.altura>=antes.altura)return;
      const alvo=document.activeElement;
      if(alvo?.matches(".bb-barra-filtros :focus-visible,.bb-linha :focus-visible,.bb-vazio :focus-visible")&&
        sala.current?.contains(alvo))manterNaAltura(alvo);
    };
    janela.addEventListener("resize",ajustar);
    return ()=>janela.removeEventListener("resize",ajustar);
  },[]);
  // Aguarde a ficha devolver o foco antes de realinhar o controle de origem.
  const tamanhoDaFicha=useRef<ReturnType<typeof tamanhoVisivel>|null>(null);
  useEffect(()=>{
    const agora=tamanhoVisivel();
    const antes=tamanhoDaFicha.current;
    tamanhoDaFicha.current=ficha?agora:null;
    if(ficha||!antes)return;
    const alvo=document.activeElement;
    if(!alvo?.matches(".bbc-cartao,.bb-linha__acao")||!sala.current?.contains(alvo))return;
    if(agora.escala>1){
      // A ficha libera a rolagem da página ao desmontar.
      const quadro=requestAnimationFrame(()=>{
        if(document.activeElement!==alvo)return;
        const r=alvo.getBoundingClientRect(),tela=window.visualViewport;
        if(tela&&(r.top<tela.offsetTop||r.bottom>tela.offsetTop+tela.height||
          r.left<tela.offsetLeft||r.right>tela.offsetLeft+tela.width))
          alvo.scrollIntoView({block:"center",inline:"center",behavior:"instant"});
      });
      return ()=>cancelAnimationFrame(quadro);
    }
    if(antes.largura!==agora.largura)
      alvo.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
    else if(antes.escala===agora.escala&&agora.altura<antes.altura)manterNaAltura(alvo);
  },[ficha]);
  const abrirFicha=(livro:Livro|null)=>{
    if(livro&&grupo==="Favoritos")guardarFoco();
    definirFicha(livro);
  };
  useEffect(()=>{
    if(ficha||grupo!=="Favoritos")return;
    const guardar=(e:StorageEvent)=>{
      if((e.key!==null&&e.key!=="ped:livros:favoritos")||e.storageArea!==localStorage)return;
      guardarFoco();
    };
    window.addEventListener("storage",guardar,true);
    return ()=>window.removeEventListener("storage",guardar,true);
  },[ficha,grupo,guardarFoco]);
  useEffect(()=>{
    // Enquanto a ficha estiver aberta, só o diálogo deve controlar o foco.
    if(ficha)return;
    const foco=focoFavorito.current;
    focoFavorito.current=null;
    if(!foco||grupo!=="Favoritos"||foco.alvo.isConnected||document.activeElement!==document.body)return;
    const itens=itensVisiveis();
    const destino=itens[Math.min(foco.indice,itens.length-1)]??sala.current?.querySelector<HTMLButtonElement>(".bb-vazio button");
    destino?.focus();
  },[est.favoritos,ficha,grupo,itensVisiveis]);

  // Os resumos dos temas das últimas questões erradas (as 40 mais recentes).
  const erros=useMemo(()=>{
    if(!ligacoes)return [];
    const porTitulo=new Map(livros.map(l=>[normal(l.titulo),l]));
    const conta=new Map<Livro,number>();
    for(const t of lerDados().historico.filter(t=>t.certa===false).slice(-40)){
      const livro=porTitulo.get(normal(ligacoes.classe.get(t.id)?.subtema??""));
      if(livro)conta.set(livro,(conta.get(livro)??0)+1);
    }
    return [...conta].map(([livro,cobre])=>({livro,cobre})).sort((a,b)=>b.cobre-a.cobre).slice(0,10);
  },[ligacoes,livros]);

  const lidos=livros.filter(l=>estadoDe(leitura(l))==="concluido").length;
  const destaques=indexados.reduce((n,x)=>n+x.grifos,0);
  const minutos=livros.reduce((n,l)=>n+l.minutos,0);
  const nAreas=areasNaEstante(livros).length;
  const irResultados=()=>document.getElementById("bb-resultados")?.scrollIntoView({behavior:semMovimento()?"auto":"smooth",block:"start"});
  const escolherArea=(a:string)=>{escolher(a);if(a)window.setTimeout(irResultados,60)};
  const soBusca=busca.trim()&&!filtrados.length?indexados.filter(x=>palavras.every(p=>x.indice.includes(p))).length:0;

  return <div ref={sala} className={"bb bb--"+vista}>
    <header className="bb-salao">
      <div className="bb-palco"><Arte/><Brisa tipo="po"/><span className="bb-palco__veu" aria-hidden="true"/><Retrato cena="leitura" className="bb-palco__gigi" src={gigiLendo} alt="" width={420} height={420} decoding="async" draggable={false} {...{fetchpriority:"high"}}/></div>
      <div className="bb-entrada">
        <div className="bb-placa">
          <p className="bb-placa__selo">Biblioteca do TEP</p>
          <h1 ref={titulo} tabIndex={-1}>Biblioteca de <em>resumos</em></h1>
          <div className="bb-trofeu" aria-label={`${livros.length} resumos em ${nAreas} grandes áreas, cerca de ${Math.round(minutos/60)} horas de leitura`}>
            <p className="bb-trofeu__grande"><b><ContaSobe ate={livros.length}/></b><span>resumos<small>para estudar</small></span></p>
            <ul className="bb-trofeu__mais" aria-hidden="true">
              <li><b>{nAreas}</b> grandes áreas</li>
              <li><b>~{Math.round(minutos/60)} h</b> de leitura</li>
            </ul>
            {lidos>0&&<p className="bb-trofeu__seus">{lidos} {lidos===1?"lido":"lidos"} por você</p>}
          </div>
        </div>
        <ConviteGuia id="biblioteca" abrir={()=>definirGuia(true)}/>
        <BuscaPrincipal campo={campo} ocultos={soBusca} livros={filtrados} leitura={leitura} valor={busca} aoMudar={buscar} aoAbrir={abrirFicha}
          aoArea={a=>{buscar("");escolherArea(a)}} aoVerResultados={irResultados}/>
        <p className="bb-porta bib-aviso">{AVISO_CLINICO}</p>
        {est.falha&&!ficha&&<p className="bb-porta" role="alert">Não foi possível gravar neste navegador.</p>}
        <div className="bb-entrada__acoes">
          <a className="bb-botao-vidro" href="#/resumos/caderno" data-guia="caderno"><NotebookPen size={15}/> Meu caderno{destaques?<span className="bb-botao-vidro__n">{destaques}</span>:null}</a>
          <button type="button" className="bb-botao-vidro" aria-pressed={grupo==="Favoritos"} onClick={()=>{filtrar(grupo==="Favoritos"?"Todos":"Favoritos");window.setTimeout(irResultados,60)}}><Star size={15}/> Favoritos{est.favoritos.length?<span className="bb-botao-vidro__n">{est.favoritos.length}</span>:null}</button>
          <button type="button" className="bb-botao-vidro" onClick={()=>definirGuia(true)}><CircleHelp size={15}/> Como usar</button>
        </div>
      </div>
    </header>

    {busca.trim()&&textos===undefined&&<p className="bb-porta" role="status">Buscando no texto…</p>}
    {busca.trim()&&textos===null&&<p className="bb-porta" role="alert">A busca no texto falhou. <button className="botao" onClick={()=>{tentar();campo.current?.focus()}}>Tentar de novo</button></p>}
    {vista==="lista"&&<div className="bb-barra-filtros" id="bb-resultados">
      <div className="bb-modo" role="group" aria-label="Modo de exibição">
        <button type="button" aria-pressed={false} onClick={()=>definirVista("estante")}><LayoutGrid size={16}/> Estante</button>
        <button type="button" aria-pressed={true}><List size={16}/> Lista</button>
      </div>
      <div className="bb-progresso" role="group" aria-label="Filtrar por progresso">
        {GRUPOS.map(g=><button key={g} type="button" aria-pressed={grupo===g} onClick={()=>filtrar(g)}>{g} <small>{contagem[g]}</small></button>)}
      </div>
      <label className="bb-campo"><span>Área</span>
        <select value={area} onChange={e=>escolher(e.target.value)}><option value="">Todas as áreas</option>{areasNaEstante(livros).map(a=><option key={a}>{a}</option>)}</select></label>
      <label className="bb-campo"><span>Ordem</span>
        <select value={ordem} onChange={e=>ordenar(e.target.value as Ordem)}>
          <option value="area">Por área</option><option value="titulo">Título, de A a Z</option>
          {ligacoes&&<option value="questoes">Mais questões do tema</option>}
          <option value="curtos">Leitura mais curta</option><option value="recentes">Abertos por último</option>
        </select></label>
      <p className="bb-achados" role="status"><b>{filtrados.length}</b> de {livros.length} {ativos&&<button type="button" onClick={()=>{limpar();campo.current?.focus()}}>Limpar filtros</button>}</p>
    </div>}

    {!filtrados.length&&(!busca.trim()||textos)&&<div className="bb-vazio" role="status">
      <Retrato cena="descanso" src={tataLivros} alt="" width={140} height={105} decoding="async" loading="lazy"/>
      {soBusca>0?<>
        <strong>Os filtros escondem {soBusca} {soBusca===1?"resumo":"resumos"} para “{busca.trim()}”.</strong>
        <p>A busca acha, mas a área ou o progresso escolhidos tiram {soBusca===1?"ele":"eles"} da tela.</p>
        <button type="button" className="bb-botao-ler" onClick={()=>{escolher("");filtrar("Todos");campo.current?.focus()}}>Manter só a busca</button>
      </>:<>
        <strong>{busca.trim()?`Nada para “${busca.trim()}”.`:grupo==="Favoritos"?"Nenhum favorito ainda.":grupo==="Com grifos"?"Nenhum resumo grifado ainda.":"Nenhum resumo com esses filtros."}</strong>
        <p>{busca.trim()?"Tente o nome da doença, do sinal ou da área.":grupo==="Favoritos"?"Abra a ficha de um resumo, ou o fim da leitura, e toque na estrela.":grupo==="Com grifos"?"No leitor, selecione um trecho e escolha uma cor.":"Tente outra área ou outro progresso."}</p>
        <button type="button" className="bb-botao-ler" onClick={()=>{limpar();campo.current?.focus()}}>Limpar filtros</button>
      </>}
    </div>}

    {vista==="estante"
      ?<Catalogo livros={livros} filtrados={filtrados} ativos={ativos} area={area} busca={busca} leituraDe={leitura} favoritos={est.favoritos}
          questoes={nQuestoes} erros={erros} aoArea={escolherArea} aoLimpar={limpar} aoLista={()=>{definirVista("lista");window.setTimeout(irResultados,60)}} aoAbrir={abrirFicha}/>
      :filtrados.length>0&&<Lista filtrados={filtrados} agrupar={ordem==="area"&&!palavras.length} leitura={leitura} questoes={nQuestoes} favoritos={est.favoritos}
          grifos={new Map(indexados.map(x=>[x.l.id,x.grifos]))} aoAbrir={abrirFicha}/>}

    <p className="bb-nota">Os resumos são material de estudo do Ped Questões e não orientam atendimento. As questões ligadas a cada tema vêm da classificação do acervo do site.</p>
    {portao&&<PortaoConta motivo="grifo" fechar={()=>abrirPortao(false)}/>}
    {ficha&&<Ficha falha={est.falhaFavoritos===ficha.id} livro={ficha} leitura={leitura(ficha)} questoes={ligacoes?nQuestoes(ficha):null} grifos={indexados.find(x=>x.l.id===ficha.id)?.grifos??0}
      favorito={est.favoritos.includes(ficha.id)} aoFavoritar={()=>{if(semConta){abrirFicha(null);abrirPortao(true)}else est.alternar("favoritos",ficha.id)}} aoFechar={()=>abrirFicha(null)}/>}
    {guia&&<Guia id="biblioteca" titulo="Como usar a Biblioteca" passos={PASSOS} aoFechar={()=>definirGuia(false)}/>}
  </div>;
}

/** O número sobe de 0 até o total quando a página abre; com menos movimento, já aparece pronto. */
function ContaSobe({ate}:{ate:number}){
  const [n,definir]=useState(()=>semMovimento()?ate:0);
  useEffect(()=>{
    if(semMovimento()){definir(ate);return}
    const inicio=performance.now();let quadro=0;
    const passo=(t:number)=>{const p=Math.min(1,(t-inicio)/900);definir(Math.round(ate*(1-Math.pow(1-p,3))));if(p<1)quadro=requestAnimationFrame(passo)};
    quadro=requestAnimationFrame(passo);
    return ()=>cancelAnimationFrame(quadro);
  },[ate]);
  return <>{n}</>;
}

// ── Busca principal: caixa de combinação com sugestões em grupos ──
type Opcao={tipo:"resumo";l:Livro}|{tipo:"parte";l:Livro;secao:{id:string;titulo:string}}|{tipo:"area";nome:string;total:number}|{tipo:"trecho";l:Livro;antes:string;achado:string;depois:string;bloco:string}|{tipo:"todos";total:number};

// O foco continua no campo enquanto a seleção por setas muda dentro da lista.
function mostrarSugestao(campo:HTMLInputElement,opcao:HTMLElement){
  const lista=opcao.closest<HTMLElement>(".bb-sug");
  if(!lista)return;
  const tela=window.visualViewport;
  const y=tela?.offsetTop??0;
  const cabecalho=document.querySelector(".cabecalho")?.getBoundingClientRect();
  const barra=document.querySelector(".navegacao-mobile")?.getBoundingClientRect();
  const topo=Math.max(y,cabecalho?.bottom??0)+6;
  const fim=Math.min(y+(tela?.height??innerHeight),barra?.height?barra.top:innerHeight)-6;
  const entrada=campo.getBoundingClientRect();
  const espaco=fim-topo-(lista.getBoundingClientRect().top-entrada.top);
  lista.style.setProperty("--bb-altura-disponivel",Math.max(opcao.offsetHeight+14,espaco)+"px");

  // Primeiro mover a lista, depois apenas o necessário na página.
  const caixa=lista.getBoundingClientRect(),item=opcao.getBoundingClientRect();
  if(item.bottom>caixa.bottom-8)lista.scrollTop+=Math.ceil(item.bottom-caixa.bottom+8);
  else if(item.top<caixa.top+6)lista.scrollTop-=Math.ceil(caixa.top+6-item.top);
  const baixo=opcao.getBoundingClientRect().bottom;
  const delta=baixo>fim?baixo-fim:Math.min(0,entrada.top-topo);
  if(delta)window.scrollBy({top:delta,behavior:"instant"});
}

function Realce({texto,q}:{texto:string;q:string}){
  const i=normal(texto).indexOf(normal(q));
  if(!q.trim()||i<0||normal(texto).length!==texto.length)return <>{texto}</>;
  return <>{texto.slice(0,i)}<mark>{texto.slice(i,i+q.trim().length)}</mark>{texto.slice(i+q.trim().length)}</>;
}

function BuscaPrincipal({campo,ocultos,livros,leitura,valor,aoMudar,aoAbrir,aoArea,aoVerResultados}:{
  campo:React.RefObject<HTMLInputElement>;ocultos:number;livros:(Livro&{blocos:import("./leitor/texto").Bloco[]})[];leitura:(l:Livro)=>Leitura|undefined;valor:string;aoMudar:(q:string)=>void;aoAbrir:(l:Livro)=>void;aoArea:(a:string)=>void;aoVerResultados:()=>void;
}){
  const id=useId();
  const [aberta,abrir]=useState(false);
  const [ativa,ativar]=useState(-1);
  const q=valor.trim(),nq=normal(q),total=livros.length;
  const opcoes=useMemo<Opcao[]>(()=>{
    if(!nq)return [];
    const resumos=livros.filter(l=>normal(l.titulo).includes(nq)).slice(0,5);
    const partes=livros.flatMap(l=>l.secoes.filter(s=>normal(s.titulo).includes(nq)).map(s=>({tipo:"parte" as const,l,secao:s}))).slice(0,4);
    const areas=gruposDaEstante(livros).filter(a=>nomesDaArea(a.nome).some(n=>normal(n).includes(nq)))
      .map(({nome,itens})=>({tipo:"area" as const,nome,total:itens.length}));
    const trechos:Opcao[]=[];
    for(const l of livros){
      for(const b of l.blocos){
        if(b.nivel||b.texto.startsWith("|"))continue;
        const limpo=b.texto.replace(/\*\*|==/g,"");
        const i=normal(limpo).indexOf(nq);
        if(i<0||normal(limpo).length!==limpo.length)continue;
        if(trechos.length<4&&!resumos.includes(l))trechos.push({tipo:"trecho",l,bloco:b.id,antes:limpo.slice(Math.max(0,i-40),i),achado:limpo.slice(i,i+q.length),depois:limpo.slice(i+q.length,i+q.length+60)});
        break;
      }
    }
    const lista:Opcao[]=[...resumos.map(l=>({tipo:"resumo" as const,l})),...partes,...areas,...trechos];
    if(total>resumos.length)lista.push({tipo:"todos",total});
    return lista;
  },[livros,nq,q,total]);
  const porTeclado=useRef(false);
  // O teclado pode reduzir só a área visível, sem redimensionar a página.
  useEffect(()=>{
    const tela=window.visualViewport;
    const janela=tela??window;
    const ajustar=()=>{
      const el=campo.current;
      if(!el||document.activeElement!==el||tela&&tela.scale!==1)return;
      const selecionada=el.getAttribute("aria-activedescendant");
      const opcao=selecionada&&document.getElementById(selecionada);
      if(opcao&&porTeclado.current)return mostrarSugestao(el,opcao);
      const r=el.getBoundingClientRect(),topo=tela?.offsetTop??0,altura=tela?.height??window.innerHeight;
      if(r.top<topo||r.bottom>topo+altura){
        window.scrollBy({top:r.top+r.height/2-topo-altura/2,behavior:"instant"});
      }
    };
    janela.addEventListener("resize",ajustar);
    return ()=>janela.removeEventListener("resize",ajustar);
  },[campo]);
  useEffect(()=>{if(!aberta)ativar(-1)},[aberta]);
  useEffect(()=>{ativar(-1)},[q]);
  useEffect(()=>{
    if(!aberta||ativa<0||!porTeclado.current)return;
    const opcao=document.getElementById(id+"-op-"+ativa);
    if(campo.current&&opcao)mostrarSugestao(campo.current,opcao);
  },[aberta,ativa,id,campo]);
  useEffect(()=>{
    const tecla=(e:globalThis.KeyboardEvent)=>{
      const alvo=e.target as HTMLElement|null;
      const emCampo=!!alvo&&(/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)||alvo.isContentEditable);
      // Ctrl/Cmd+K abre a busca do Menu. Focar aqui também deslocava a página antes da abertura.
      if(!e.defaultPrevented&&e.key==="/"&&!emCampo&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();campo.current?.focus()}
    };
    window.addEventListener("keydown",tecla);
    return ()=>window.removeEventListener("keydown",tecla);
  },[]);
  const escolher=(o:Opcao)=>{
    abrir(false);
    if(o.tipo==="resumo")aoAbrir(o.l);
    else if(o.tipo==="parte")location.hash=urlResumo(o.l.id,o.secao.id);
    else if(o.tipo==="trecho")location.hash=urlResumo(o.l.id,o.bloco);
    else if(o.tipo==="area")aoArea(o.nome);
    else aoVerResultados();
  };
  const teclar=(e:KeyboardEvent<HTMLInputElement>)=>{
    if(compondoBusca(e))return;
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();porTeclado.current=true;abrir(true);
      ativar(i=>moverSugestao(aberta?i:-1,opcoes.length,e.key==="ArrowDown"?1:-1));
    }
    else if(e.key==="Enter"){
      e.preventDefault();
      if(aberta&&ativa>=0&&opcoes[ativa])escolher(opcoes[ativa]);
      else if(q){abrir(false);aoVerResultados()}
    }else if(e.key==="Escape"){
      if(aberta&&q){e.preventDefault();abrir(false)}
      else if(q){e.preventDefault();aoMudar("")}
    }
  };
  const mostrar=aberta&&!!q;
  const idOpcao=(i:number)=>`${id}-op-${i}`;
  let i=-1;
  const opcao=(o:Opcao,conteudo:ReactNode,chave:string)=>{
    const k=++i;
    return <li key={chave} id={idOpcao(k)} role="option" aria-selected={ativa===k} className={"bb-sug__item"+(ativa===k?" bb-sug__item--ativa":"")}
      onMouseDown={e=>e.preventDefault()} onClick={()=>escolher(o)} onMouseMove={()=>{porTeclado.current=false;if(ativa!==k)ativar(k)}}>{conteudo}</li>;
  };
  const grupo=(titulo:string,itens:ReactNode[])=>itens.length?<li role="presentation" className="bb-sug__grupo"><p className="bb-sug__titulo" aria-hidden="true">{titulo}</p><ul role="group" aria-label={titulo}>{itens}</ul></li>:null;
  const doTipo=<T extends Opcao["tipo"]>(t:T)=>opcoes.filter((o):o is Extract<Opcao,{tipo:T}>=>o.tipo===t);
  const aviso=ocultos?`Os filtros escondem ${ocultos} ${ocultos===1?"resultado":"resultados"}.`:"Nenhum resumo encontrado";
  return <div className="bb-busca" data-guia="busca">
    <label className="bb-busca__rotulo" htmlFor={id+"-campo"}>Qual assunto você quer estudar?</label>
    <div className={"bb-busca__caixa"+(mostrar?" bb-busca__caixa--aberta":"")}>
      <Search size={20}/>
      <input ref={campo} id={id+"-campo"} type="search" role="combobox" aria-keyshortcuts="/" autoComplete="off" spellCheck={false} enterKeyHint="search"
        aria-expanded={mostrar} aria-controls={mostrar?id+"-lista":undefined} aria-autocomplete="list" aria-activedescendant={mostrar&&ativa>=0&&opcoes[ativa]?idOpcao(ativa):undefined}
        aria-describedby={id+"-dica"} placeholder="Assunto, área ou trecho" value={valor}
        onChange={e=>{aoMudar(e.target.value);abrir(true)}} onFocus={()=>q&&abrir(true)} onBlur={()=>abrir(false)} onKeyDown={teclar}/>
      {valor&&<button type="button" className="bb-busca__limpar" onClick={()=>{aoMudar("");campo.current?.focus()}} aria-label="Limpar a busca"><X size={18}/></button>}
      <kbd className="bb-busca__atalho" aria-hidden="true">/</kbd>
    </div>
    <p id={id+"-dica"} className="so-leitor">Digite e use as setas para escolher uma sugestão. Enter abre; Esc fecha.</p>
    <p className="so-leitor" role="status" aria-live="polite">{q?(total?`${total} ${total===1?"resumo encontrado":"resumos encontrados"}`:aviso):""}</p>
    {mostrar&&<ul id={id+"-lista"} role="listbox" aria-label="Sugestões" className="bb-sug">
      {opcoes.length===0&&<li className="bb-sug__nada" role="presentation">{ocultos?aviso:<>Nada para “{q}”. Tente o nome da doença, do sinal ou da área.</>}</li>}
      {grupo("Assuntos",doTipo("resumo").map(o=>{
        const r=leitura(o.l),e=estadoDe(r);
        return opcao(o,<>
          <span className="bb-sug__titulo-item"><Realce texto={o.l.titulo} q={q}/></span>
          <span className="bb-sug__sub">{areaDoCatalogo(o.l.area)} · {o.l.minutos} min de leitura</span>
          <span className={"bb-sug__estado bb-sug__estado--"+e}>{e==="andamento"?pctDe(r)+"%":NOME_ESTADO[e]}</span>
        </>,"r-"+o.l.id);
      }))}
      {grupo("Partes dos resumos",doTipo("parte").map(o=>opcao(o,<>
        <span className="bb-sug__titulo-item"><Realce texto={o.secao.titulo} q={q}/></span>
        <span className="bb-sug__sub">{o.l.titulo} · abre direto nesta parte</span>
      </>,"p-"+o.l.id+o.secao.id)))}
      {grupo("Áreas",doTipo("area").map(o=>opcao(o,<>
        <span className="bb-sug__titulo-item"><Realce texto={o.nome} q={q}/></span>
        <span className="bb-sug__sub">Mostrar os {o.total} resumos da área</span>
      </>,"a-"+o.nome)))}
      {grupo("No texto",doTipo("trecho").map(o=>opcao(o,<>
        <span className="bb-sug__titulo-item">{o.l.titulo}</span>
        <span className="bb-sug__sub">…{o.antes}<mark>{o.achado}</mark>{o.depois}…</span>
      </>,"t-"+o.l.id)))}
      {doTipo("todos").map(o=>opcao(o,<span className="bb-sug__todos">Ver os {o.total} resultados <ChevronRight size={15}/></span>,"todos"))}
    </ul>}
  </div>;
}

// ── A Lista: linhas editoriais, agrupadas por área ──
function Lista({filtrados,agrupar,leitura,questoes,favoritos,grifos,aoAbrir}:{
  filtrados:Livro[];agrupar:boolean;leitura:(l:Livro)=>Leitura|undefined;questoes:(l:Livro)=>number;favoritos:string[];grifos:Map<string,number>;aoAbrir:(l:Livro)=>void;
}){
  const grupos=agrupar?gruposDaEstante(filtrados):[{nome:"",itens:filtrados}];
  return <div className="bb-grupos">{grupos.map(g=><section key={g.nome||"todos"} className="bb-grupo" aria-label={g.nome||"Resumos"}>
    {g.nome&&<header className="bb-grupo__topo" style={{"--capa":corDaArea(g.nome)} as CSSProperties}>
      <span className="bb-grupo__marca" aria-hidden="true"/>
      <h2>{g.nome}</h2>
      <p className="bb-grupo__conta">{g.itens.length} {g.itens.length===1?"resumo":"resumos"} · {g.itens.filter(l=>estadoDe(leitura(l))==="concluido").length} lidos</p>
    </header>}
    <ul className="bb-lista">{g.itens.map(l=>{
      const r=leitura(l),e:Estado=estadoDe(r),pct=pctDe(r),parou=e==="andamento"?parouEm(l,r):null,nq=questoes(l),ng=grifos.get(l.id)??0;
      return <li key={l.id} className="bb-linha" data-cap={l.id}>
        <a className="bb-linha__capa" href={linkResumo(l.id)} tabIndex={-1} aria-hidden="true"><Capa livro={l} leitura={r} mini/></a>
        <div className="bb-linha__corpo">
          <h3 className="bb-linha__titulo"><a href={linkResumo(l.id)}>{l.titulo}</a>{favoritos.includes(l.id)&&<Star size={15} fill="currentColor" aria-label="Favorito"/>}</h3>
          <p className="bb-linha__meta"><span className="bb-linha__area"><i style={{background:l.cor}}/> {areaDoCatalogo(l.area)}</span><span>{l.minutos} min</span><span>{l.secoes.filter(s=>s.nivel===2).length} partes</span>{nq>0&&<span>Com questões de prova</span>}{ng>0&&<span>{ng} {ng===1?"grifo":"grifos"}</span>}{l.antigo&&<span className="bb-antigo">{SELO_ANTIGO}</span>}</p>
          {parou&&<p className="bb-linha__parou">Parou em: {parou}</p>}
        </div>
        <div className="bb-linha__lado">
          <p className={"bb-estado bb-estado--"+e}><span className="bb-anel" style={{"--pct":pct} as CSSProperties} aria-hidden="true"/>{e==="andamento"?pct+"% lido":NOME_ESTADO[e]}</p>
          <span className="bb-linha__acoes">
            <button type="button" className="bb-linha__acao" onClick={()=>aoAbrir(l)}>Ficha</button>
            <a className={"bb-linha__acao"+(e==="andamento"?" bb-linha__acao--forte":"")} href={linkResumo(l.id)}>{e==="novo"?"Ler":e==="andamento"?"Continuar":"Reler"}</a>
          </span>
        </div>
      </li>;
    })}</ul>
  </section>)}</div>;
}

// ── A ficha do volume: abre ao lado (no celular, sobe de baixo) ──
function Ficha({livro,leitura,questoes,grifos,favorito,aoFavoritar,aoFechar,falha}:{falha:boolean;livro:Livro;leitura?:Leitura;questoes:number|null;grifos:number;favorito:boolean;aoFavoritar:()=>void;aoFechar:()=>void}){
  const caixa=usarFocoModal();
  const [todas,verTodas]=useState(false);
  useEffect(()=>{
    const alvo=document.activeElement;
    if(alvo?.matches(".bb-botao-texto")&&caixa.current?.contains(alvo))
      alvo.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
  },[todas,caixa]);
  useEffect(()=>{
    const janela=window.visualViewport??window;
    let anterior=tamanhoVisivel();
    // Com zoom prévio, o foco inicial do modal pode cair fora da área ampliada.
    const painel=caixa.current;
    const alinhar=()=>{
      const alvo=document.activeElement;
      if(alvo&&alvo!==painel&&painel?.contains(alvo))
        alvo.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
    };
    if(painel&&anterior.escala>1){
      void Promise.allSettled(painel.getAnimations?.().map(a=>a.finished)??[]).then(alinhar);
    }
    const ajustar=()=>{
      const antes=anterior;
      anterior=tamanhoVisivel();
      if(anterior.altura>=antes.altura||anterior.escala!==antes.escala)return;
      alinhar();
    };
    // Após mudar a escala, Tab pode deixar o foco fora da janela ampliada.
    const navegar=(e:globalThis.KeyboardEvent)=>{
      if(e.key==="Tab"&&(window.visualViewport?.scale??1)>1)
        requestAnimationFrame(alinhar);
    };
    painel?.addEventListener("keydown",navegar);
    janela.addEventListener("resize",ajustar);
    return ()=>{
      painel?.removeEventListener("keydown",navegar);
      janela.removeEventListener("resize",ajustar);
    };
  },[caixa]);
  useEffect(()=>{
    const rolagem=document.documentElement.style.overflow;
    document.documentElement.style.overflow="hidden";
    const tecla=(e:globalThis.KeyboardEvent)=>{
      if(e.key==="Escape"){e.preventDefault();aoFechar();return}
    };
    window.addEventListener("keydown",tecla);
    return ()=>{window.removeEventListener("keydown",tecla);document.documentElement.style.overflow=rolagem};
  },[]); // eslint-disable-line react-hooks/exhaustive-deps
  const estado=estadoDe(leitura),pct=pctDe(leitura),parou=parouEm(livro,leitura);
  const partes=livro.secoes.filter(s=>s.nivel===2),previa=previaDe(livro);
  return createPortal(<div className="bb-fundo" onClick={e=>{if(e.target===e.currentTarget)aoFechar()}}>
    <div className="bb-inspecao" role="dialog" aria-modal="true" aria-label={"Ficha: "+livro.titulo} tabIndex={-1} ref={caixa} style={{"--capa":livro.cor} as CSSProperties}>
      <button type="button" className="bb-inspecao__fechar" onClick={aoFechar} aria-label="Fechar a ficha"><X size={20}/></button>
      <div className="bb-insp__palco" aria-hidden="true"><span className="bb-insp__alca"/><Capa livro={livro} leitura={leitura} favorito={favorito}/></div>
      <div className="bb-insp__dados">
        <p className="bb-insp__linha"><span className="bb-insp__area"><i/> {areaDoCatalogo(livro.area)}</span><span>Volume {livro.volume} da área</span>{livro.antigo&&<span className="bb-antigo">{SELO_ANTIGO}</span>}</p>
        <h2 className="bb-insp__titulo">{livro.titulo}</h2>
        <dl className="bb-insp__atributos">
          <div><dt>Leitura</dt><dd>~{livro.minutos} min</dd></div>
          <div><dt>Partes</dt><dd>{partes.length+(previa?.fechadas??0)}</dd></div>
          {questoes!==null&&<div><dt>Questões do tema</dt><dd>{questoes?"Disponíveis":"Sem questões"}</dd></div>}
          <div><dt>Seus grifos</dt><dd>{grifos}</dd></div>
        </dl>
        <div className={"bb-insp__progresso bb-insp__progresso--"+estado}>
          <span className="bb-barra" aria-hidden="true"><span style={{width:pct+"%"}}/></span>
          <p><b>{estado==="andamento"?pct+"% lido":NOME_ESTADO[estado]}</b>{estado==="andamento"&&parou?<> · parou em “{parou}”</>:null}{grifos>0?<> · <a href="#/resumos/caderno">{grifos} {grifos===1?"grifo":"grifos"} no caderno</a></>:null}</p>
        </div>
        <div className="bb-insp__acoes">
          <a className="bb-botao-ler" href={linkResumo(livro.id)}><BookOpen size={18}/> {acaoDe(leitura)}</a>
          <button type="button" className="bb-botao-linha" aria-pressed={favorito} onClick={aoFavoritar}><Star size={16} fill={favorito?"currentColor":"none"}/> {favorito?"Favorito":"Favoritar"}</button>
        </div>
        {falha&&<p role="alert" className="bb-insp__nota">Não foi possível atualizar os favoritos. Libere espaço e tente de novo.</p>}
        {partes.length>0&&<section className="bb-insp__bloco" aria-label="Partes do resumo">
          <h3>Partes do resumo</h3>
          <ol className="bb-insp__partes">{(todas?partes:partes.slice(0,6)).map(s=><li key={s.id}><a href={urlResumo(livro.id,s.id)}>{s.titulo}<ChevronRight size={14}/></a></li>)}</ol>
          {partes.length>6&&<button type="button" className="bb-botao-texto" onClick={()=>verTodas(!todas)} aria-expanded={todas}>{todas?"Mostrar menos":`Ver as ${partes.length} partes`}</button>}
          {!!previa?.fechadas&&<p className="bb-insp__nota">As outras partes abrem com {LIMITES?"o plano":"a sua conta"}.</p>}
        </section>}
        <p className="bb-insp__nota">{AVISO_CLINICO}</p>
      </div>
    </div>
  </div>,document.body);
}

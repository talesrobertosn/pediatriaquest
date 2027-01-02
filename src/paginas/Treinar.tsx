import {EsperaDaRota} from "../componentes/EsperaTurma";
import {ConferirAvulsa} from "../treino/nacional/Chamada";
const Conquistas=lazy(()=>import("../treino/Conquistas").then(m=>({default:m.Conquistas})));
import {AvisosConquistas} from "../treino/conquistas/AvisosConquistas";
const MinhaPagina=lazy(()=>import("../treino/MinhaPagina").then(m=>({default:m.MinhaPagina})));
const Cronograma=lazy(()=>import("../treino/Cronograma").then(m=>({default:m.Cronograma})));
const CronogramaFechado=lazy(()=>import("../treino/cronograma/SoAssinante"));
const Backup=lazy(()=>import("../treino/Backup").then(m=>({default:m.Backup})));
import {SaldoCota} from "../componentes/Cota";
import {lazy,useCallback,useEffect,useMemo,useRef,useState} from "react";
import { ArrowRight, BookOpen, CalendarCheck, Check, Heart, History, ListFilter, RefreshCcw, TriangleAlert } from "lucide-react";
import {carregarBanco} from "../treino/Percentuais";
import {acervo,comTexto,guardarParaSemRede,indicadores} from "../treino/acervo";
import {emSessao} from "../componentes/espera";
import {LIMITES} from "../treino/cota";
import {usarAcesso} from "../treino/niveis";
import {Exemplo} from "../componentes/Exemplo";
import {PortaoConta} from "../componentes/ConviteConta";
import {dadosDeExemplo,gavetaDeExemplo,questoesDeExemplo} from "../treino/modelo/exemplo";
import {aoMudarEdicoes} from "../treino/edicoes";
import {acrescentar,versaoConta,chaveDados,chaveSessoes,chaveSessao,abrirRodada,montarRevisao,vigiarConta,gravar,lerDados,progresso,registros,rodadas,type Rodada} from "../treino/historico";
import {usarDiaAtual} from "../util/usarDiaAtual";
import {escolherQuestaoDoDia} from "../estado/questaoDoDia";
import {faltaTexto,type Dados,type Modo,type Questao} from "../treino/tipos";
import {compartilharModulo,moduloTreino} from "../treino/moduloTreino";
const modulos={
  filtros:compartilharModulo(()=>import("../treino/Filtros").then(m=>({default:m.Filtros}))),
  sessao:compartilharModulo(()=>import("../treino/Sessao").then(m=>({default:m.Sessao}))),
};
const Filtros=lazy(modulos.filtros);
const Sessao=lazy(modulos.sessao);
const Desempenho=lazy(()=>import("../treino/Desempenho").then(m=>({default:m.Desempenho})));
import {Provas} from "./Provas";
import "./Treinar.css";

export const abas = ["desempenho","favoritas","erros","temas","revisao"];

const destino=(r:Rodada)=>r.chave.startsWith("prova-")?"#/treinar/"+r.chave.slice(6):"#/sessao/"+r.chave;
const plural=(n:number)=>n.toLocaleString("pt-BR")+(n===1?" questão":" questões");

/** As três portas do Treinar: montar a sessão, abrir uma prova inteira e voltar às sessões guardadas. */
function Abas({atual}:{atual:"montar"|"provas"|"historico"}){
  const aba=(id:typeof atual,href:string,Icone:typeof History,nome:string)=>
    <a href={href} aria-current={atual===id?"page":undefined}><Icone aria-hidden="true"/>{nome}</a>;
  return <nav className="mesa-ped" aria-label="Treinar">
    <div className="mesa-ped__abas">
      {aba("montar","#/treinar",ListFilter,"Montar sessão")}
      {aba("provas","#/provas",BookOpen,"Provas")}
      {aba("historico","#/treinar/historico",History,"Sessões")}
    </div>
    <div className="mesa-ped__atalhos">
      <a href="#/simulado-nacional">Simulado Nacional</a>
      <a href="#/revisao"><CalendarCheck aria-hidden="true"/>Revisão</a>
      <a href="#/favoritas"><Heart aria-hidden="true"/>Favoritas</a>
    </div>
  </nav>;
}

function Historico({recentes}:{recentes:Rodada[]}){
  return <section className="mesa-pagina">
    <header className="mesa-cabeca">
      <p className="mesa-trilha"><a href="#/treinar">Treinar</a><span aria-hidden="true">/</span><span>Sessões</span></p>
      <h1>Suas sessões</h1>
      <p>As últimas 30 sessões personalizadas e os cadernos que você abriu neste navegador.</p>
    </header>
    {!recentes.length ? <div className="mesa-vazio">
      <h2>Nenhuma sessão guardada ainda</h2>
      <p>Assim que você começar um treino ou abrir uma prova, a sessão aparece aqui para continuar de onde parou.</p>
      <div><a className="mesa-botao" href="#/treinar">Montar o primeiro treino <ArrowRight size={16} aria-hidden="true"/></a><a className="mesa-link" href="#/treinar/provas">Abrir uma prova inteira</a></div>
    </div> :
    <ul className="mesa-grade">{recentes.map(r=>{
      const caderno=r.chave.startsWith("prova-");
      const p=progresso(r), feito=p.fim?r.ids.length:Math.min(p.pos,r.ids.length);
      return <li key={r.chave}><a className="mesa-caderno" href={destino(r)}>
        <span className="mesa-caderno__texto"><strong>{r.titulo}</strong>
          <small>{caderno?"Prova inteira":(r.modo==="simulado"?"Simulado":"Treino")+" · "+plural(r.ids.length)}{r.inicio>0 && " · "+new Date(r.inicio).toLocaleString("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</small></span>
        <span className="mesa-barra" aria-hidden="true"><i style={{width:Math.round(100*feito/Math.max(1,r.ids.length))+"%"}}/></span>
        <span className={"mesa-caderno__acao"+(p.fim?" mesa-caderno__acao--fim":"")}>{p.fim?<><Check size={15} aria-hidden="true"/>Ver resultado</>:<>Continuar · {caderno?Math.round(100*feito/Math.max(1,r.ids.length))+"%":feito+" de "+r.ids.length}</>}<ArrowRight size={15} aria-hidden="true"/></span>
      </a></li>;
    })}</ul>}
  </section>;
}

const MODELOS={desempenho:"o seu desempenho",cronograma:"o seu cronograma",conquistas:"o seu álbum de conquistas","minha-pagina":"a sua página"};
const semEfeito=()=>{};
/** A página de verdade com um estudo inventado, para quem ainda não entrou. Nada aqui grava. */
function PaginaModelo({pagina,questoes}:{pagina:keyof typeof MODELOS;questoes:Questao[]}){
  const [agora]=useState(Date.now);
  const gaveta=useMemo(()=>gavetaDeExemplo(agora),[agora]);
  const exemplo=useMemo(()=>questoesDeExemplo(questoes),[questoes]);
  const dados=useMemo(()=>dadosDeExemplo(exemplo,agora),[exemplo,agora]);
  const props={questoes:exemplo,dados,iniciar:semEfeito};
  return <Exemplo pagina={pagina} nome={MODELOS[pagina]} gaveta={gaveta}>
    {pagina==="cronograma"?<Cronograma {...props}/>:pagina==="conquistas"?<Conquistas {...props}/>:
      pagina==="minha-pagina"?<MinhaPagina {...props} salvar={()=>false}/>:<Desempenho {...props} aba="desempenho" favoritar={semEfeito}/>}
  </Exemplo>;
}

export function Treinar({rota}:{rota:string[]}) {
  const visitante=usarAcesso("painel")==="fechado", soLer=usarAcesso("responder")==="fechado";
  const cronograma=usarAcesso("cronograma");
  const [portao,abrirPortao]=useState(false);
  const [pagina,id,numero] = rota;
  const [versaoSessoes,relerSessoes]=useState(0);
  useEffect(()=>{
    const mudou=(e:StorageEvent)=>{if(e.key===chaveSessoes)relerSessoes(v=>v+1)};
    window.addEventListener("storage",mudou);
    return ()=>window.removeEventListener("storage",mudou);
  },[]);
  const sessoes = useMemo(()=>rodadas(),[chaveSessoes,versaoSessoes]);
  const [dados,atualizar] = useState(lerDados);
  // Favoritas e erros mostram o enunciado. A lista cresce quando o estudo de outro aparelho chega: o texto vem junto.
  const listadas=useMemo(()=>{
    const ids=pagina==="favoritas"?dados.favoritas:
      pagina==="erros"?Object.entries(registros(dados)).filter(([,r])=>r.erros||r.c===false).map(([i])=>i):[];
    return [...new Set(ids.map(i=>i.slice(0,i.lastIndexOf(":"))))].sort().join(" ");
  },[pagina,dados]);
  // As telas usam o índice leve. O texto só desce das provas que esta página mostra por extenso.
  const textos=useMemo(()=>{
    if(pagina==="questao"&&id) return [id];
    if(pagina==="sessao") return sessoes.find(r=>r.chave===id)?.ids??[];
    if(emSessao(rota)) return [id+":"+(numero??"")];
    return listadas?listadas.split(" ").map(p=>p+":"):[];
  },[pagina,id,numero,sessoes,listadas]);
  const inteiro=useRef(false);
  const carregar=useCallback(()=>inteiro.current?acervo():textos.length?comTexto(textos):indicadores().catch(acervo),[textos]);
  const [questoes,listar] = useState<Questao[]>([]);
  const [erro,falhar] = useState(false);
  const [falhaLocal,avisar] = useState(false);
  useEffect(()=>{
    let ativo=true;
    if(pagina==="temas"||pagina==="desempenho"){
      void carregarBanco();
      void import("../treino/Desempenho").catch(()=>{});
    }
    carregar().then(q=>{if(ativo) listar(q)}).catch(()=>{if(ativo) falhar(true)});
    const sincronizar=(e:StorageEvent)=>{if(e.key===chaveDados) atualizar(lerDados())};
    window.addEventListener("storage",sincronizar);
    // O administrador corrigiu uma questão: ela muda na tela sem recarregar. Se a busca falhar, fica como estava.
    const parar=aoMudarEdicoes(()=>{carregar().then(q=>{if(ativo) listar(q)}).catch(()=>{})});
    return ()=>{ativo=false;parar();window.removeEventListener("storage",sincronizar)};
  },[carregar]);
  useEffect(()=>emSessao(rota)?undefined:guardarParaSemRede(),[]);
  // A busca por palavras é a única que precisa do texto de todas as provas: ele desce quando alguém vai buscar.
  const [busca,aoBuscar]=useState<"parada"|"baixando"|"pronta"|"falhou">("parada");
  const pedirTextos=useCallback(()=>aoBuscar(antes=>antes==="pronta"?antes:"baixando"),[]);
  useEffect(()=>{
    if(busca!=="baixando")return;
    let ativo=true;
    acervo().then(q=>{if(ativo){inteiro.current=true;listar(q);aoBuscar("pronta")}},()=>{if(ativo)aoBuscar("falhou")});
    return ()=>{ativo=false};
  },[busca]);
  // Baixar só a interface escolhida enquanto o acervo chega.
  useEffect(()=>{
    const alvo=moduloTreino(pagina,id);
    if(alvo)void modulos[alvo]().catch(()=>{ /* React.lazy recebe a rejeição original. */ });
  },[pagina,id]);
  const mapa = useMemo(()=>new Map(questoes.map(q=>[q.id,q])),[questoes]);
  const vigente=vigiarConta();
  const hoje = usarDiaAtual();
  const doDia = useMemo(()=>pagina==="treinar"&&!id?escolherQuestaoDoDia(questoes,hoje):undefined,[questoes,hoje,pagina,id]);
  const [completa,completar]=useState<Questao>();
  useEffect(()=>{
    if(!doDia||doDia.enunciado)return;
    let ativo=true;
    comTexto([doDia.id]).then(lista=>{if(ativo)completar(lista.find(q=>q.id===doDia.id))}).catch(()=>{});
    return ()=>{ativo=false};
  },[doDia]);
  const diaria=doDia&&completa?.id===doDia.id?completa:doDia;
  const atual = useMemo(():Rodada|undefined=>{
    if(pagina==="sessao") return sessoes.find(r=>r.chave===id);
    if(pagina==="questao" && mapa.has(id)) return {chave:"questao-"+id,ids:[id],modo:"treino",inicio:0,titulo:mapa.get(id)!.prova.nome};
    if(pagina==="treinar" && id){
      if(numero){
        const q=mapa.get(id+":"+numero);
        if(q) return {chave:"questao-"+q.id,ids:[q.id],modo:"treino",inicio:0,titulo:q.prova.nome};
        return;
      }
      const itens=questoes.filter(q=>q.prova.id===id);
      if(itens.length) return {chave:"prova-"+id,ids:itens.map(q=>q.id),modo:"treino",inicio:0,titulo:itens[0].prova.nome};
    }
  },[pagina,id,numero,mapa,sessoes,questoes]);
  const selecao = useMemo(()=>atual?.ids.map(i=>mapa.get(i)).filter((q):q is Questao=>!!q) ?? [],[atual,mapa]);

  const montagem=pagina==="provas"||pagina==="treinar" && (!id || id==="provas" || id==="historico");
  if(erro) return montagem ? <section className="mesa-vazio mesa-vazio--erro" role="alert">
      <TriangleAlert size={28} aria-hidden="true"/>
      <h1>Não deu para carregar as questões agora</h1>
      <p>Pode ter sido a conexão. Suas respostas continuam guardadas neste navegador: é só tentar de novo em instantes.</p>
      <div><button className="mesa-botao" onClick={()=>location.reload()}><RefreshCcw size={16} aria-hidden="true"/> Tentar de novo</button></div>
    </section> : <section><h1>Não foi possível abrir as provas</h1><button className="botao" onClick={()=>location.reload()}>Tentar novamente</button></section>;
  if(!questoes.length) return <EsperaDaRota rota={rota}/>;
  // Com o limite ligado, criar a conta não abre o cronograma: a página modelo prometeria o que não vem.
  if(visitante && Object.hasOwn(MODELOS,pagina) && !(LIMITES&&pagina==="cronograma")) return <PaginaModelo pagina={pagina as keyof typeof MODELOS} questoes={questoes}/>;
  function salvar(acao:(d:Dados)=>Dados,persistir?:(dados:Dados)=>boolean){
    // Sem conta, nada do estudo é gravado: responder, favoritar e anotar pedem para entrar.
    if(soLer){abrirPortao(true);return false}
    if(!vigente())return false;
    const antes=falhaLocal?dados:lerDados();
    const novo=acao(antes);
    const ok=persistir?persistir(novo):gravar(chaveDados,novo);
    // Uma cópia ou entrega que não coube não pode virar o histórico da tela.
    if(persistir&&!ok)return false;
    avisar(!ok);
    atualizar(novo);
    if(ok)window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes,dados:novo}}));
    return ok;
  }
  const favoritar=(item:string)=>salvar(d=>({...d,favoritas:d.favoritas.includes(item)?d.favoritas.filter(i=>i!==item):[...d.favoritas,item]}));
  function iniciar(ids:string[],modo:Modo,revisao=false,minutos=0){
    const unicos=[...new Set(ids)].filter(i=>mapa.has(i));
    if(!unicos.length||!vigente()) return;
    const primeira=mapa.get(unicos[0])!;
    const titulo=unicos.every(i=>mapa.get(i)?.prova.id===primeira.prova.id)?primeira.prova.nome:"Provas variadas";
    if(!abrirRodada(unicos,modo,titulo,revisao?montarRevisao(unicos,lerDados()):undefined,minutos))avisar(true);
  }
  const aviso=<>{portao && <PortaoConta motivo="guardar" fechar={()=>abrirPortao(false)}/>}{falhaLocal && <p role="alert">Sem espaço para salvar neste navegador. As alterações desta tela podem ser perdidas.</p>}{!visitante && <AvisosConquistas dados={dados} questoes={questoes}/>}</>;
  if(atual && selecao.length && selecao.length===atual.ids.length) {
    if(selecao.some(faltaTexto)) return <EsperaDaRota rota={rota}/>;
    const tela=<>{aviso}
    <Sessao questoes={selecao} dados={dados} chave={atual.chave} modo={atual.modo}
      registrar={(novas,exigirGravacao)=>salvar(d=>acrescentar(d,novas),exigirGravacao?novo=>gravar(chaveDados,novo):undefined)} favoritar={favoritar}
      anotar={(item,texto)=>salvar(d=>({...d,notas:{...d.notas,[item]:texto}}))}
      sair={()=>{location.hash=pagina==="questao"&&soLer?"#/":atual.chave.startsWith("prova-")?"#/provas":"#/treinar"}} reiniciar={ids=>iniciar(ids,atual.modo)}
      acervo={questoes} iniciar={iniciar} minutos={atual.minutos} revisao={atual.revisao} titulo={atual.titulo}/>
    </>;
    return pagina==="questao"||pagina==="treinar"&&numero?<ConferirAvulsa id={selecao[0].id}>{tela}</ConferirAvulsa>:tela;
  }
  if(pagina==="provas"||(pagina==="treinar"&&id==="provas")) return <>{aviso}<Abas atual="provas"/><Provas key={versaoConta} {...{questoes,dados,iniciar}}/></>;
  if(pagina==="minha-pagina") return <>{aviso}<MinhaPagina dados={dados} questoes={questoes} iniciar={iniciar} salvar={salvar}/></>;
  if(pagina==="conquistas") return <>{aviso}<Conquistas dados={dados} questoes={questoes} iniciar={iniciar}/></>;
  if(pagina==="cronograma"&&cronograma!=="livre") return cronograma==="fechado"?<CronogramaFechado/>:<EsperaDaRota rota={rota}/>;
  if(pagina==="cronograma") return <>{aviso}<Cronograma dados={dados} questoes={questoes} iniciar={iniciar}/></>;
  if(abas.includes(pagina)) return <>{aviso}<Desempenho aba={pagina} dados={dados} questoes={questoes} iniciar={iniciar} favoritar={favoritar}/>{pagina==="desempenho" && <Backup dados={dados} mapa={mapa} salvar={salvar}/>}</>;
  const recentes=[...sessoes];
  for(const p of new Set(questoes.map(q=>q.prova))) {
    if(localStorage.getItem(chaveSessao("prova-"+p.id))) recentes.push({chave:"prova-"+p.id,ids:questoes.filter(q=>q.prova===p).map(q=>q.id),inicio:0,modo:"treino",titulo:p.nome});
  }
  const indisponivel=pagina==="sessao" || pagina==="questao" || (!!id && !["historico","provas"].includes(id));
  return <>
    {aviso}
    <SaldoCota tipo="questao"/>
    <Abas atual={id==="historico"?"historico":"montar"}/>
    {indisponivel ? <div className="mesa-vazio">
       <h1>{pagina==="questao"?"Questão não encontrada":"Sessão indisponível neste navegador"}</h1>
       <p>{pagina==="questao"?"A questão "+id+" não está no site. Confira o endereço, procure pelo texto dela ou monte um treino.":"Ela pode ter sido aberta em outro aparelho ou ter saído da lista das 30 mais recentes."}</p>
       <div><a className="mesa-botao" href="#/treinar">Montar uma sessão <ArrowRight size={16} aria-hidden="true"/></a><a className="mesa-link" href="#/treinar/historico">Ver as sessões guardadas</a></div>
     </div> :
     id==="historico" ? <Historico recentes={recentes}/> :
     <Filtros questoes={questoes} dados={dados} iniciar={iniciar} recentes={recentes} diaria={diaria} destino={destino} busca={busca} pedirTextos={pedirTextos}/>}
     <p className="mesa-nota">Provas históricas para estudo. As recomendações podem ter mudado.</p>
  </>;
}

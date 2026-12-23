import {ConferirAvulsa} from "../treino/nacional/Chamada";
const Conquistas=lazy(()=>import("../treino/Conquistas").then(m=>({default:m.Conquistas})));
import {AvisosConquistas} from "../treino/conquistas/AvisosConquistas";
const MinhaPagina=lazy(()=>import("../treino/MinhaPagina").then(m=>({default:m.MinhaPagina})));
const Cronograma=lazy(()=>import("../treino/Cronograma").then(m=>({default:m.Cronograma})));
const Backup=lazy(()=>import("../treino/Backup").then(m=>({default:m.Backup})));
import {lazy,useEffect,useMemo,useState} from "react";
import { ArrowRight, BookOpen, CalendarCheck, Check, Heart, History, ListFilter, RefreshCcw, TriangleAlert } from "lucide-react";
import {carregarBanco} from "../treino/Percentuais";
import {acervo,indicadores} from "../treino/acervo";
import {usarAcesso} from "../treino/niveis";
import {Exemplo} from "../componentes/Exemplo";
import {PortaoConta} from "../componentes/ConviteConta";
import {dadosDeExemplo,gavetaDeExemplo,questoesDeExemplo} from "../treino/modelo/exemplo";
import {aoMudarEdicoes} from "../treino/edicoes";
import {acrescentar,ler,chaveDados,chaveSessoes,chaveSessao,abrirRodada,montarRevisao,vigiarConta,gravar,lerDados,progresso,rodadas,type Rodada} from "../treino/historico";
import {usarDiaAtual} from "../util/usarDiaAtual";
import {escolherQuestaoDoDia} from "../estado/questaoDoDia";
import type {Dados,Modo,Questao} from "../treino/tipos";
const Filtros=lazy(()=>import("../treino/Filtros").then(m=>({default:m.Filtros})));
const Sessao=lazy(()=>import("../treino/Sessao").then(m=>({default:m.Sessao})));
const Desempenho=lazy(()=>import("../treino/Desempenho").then(m=>({default:m.Desempenho})));
import {Provas} from "./Provas";
import "./Treinar.css";

const tipos = {objetiva:"Objetivas", discursiva:"Discursivas", externa:"Outras provas",simulado:"Ped Simulados"};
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

export function Cadernos({questoes}:{questoes:Questao[]}){
  const [tipo, escolher] = useState<keyof typeof tipos>(()=>{
    // A última prova escolhida fica guardada, como no Orto.
    const t=ler<string>("ped:provas:tipo:v1","objetiva");
    return Object.hasOwn(tipos,t)&&questoes.some(q=>q.prova.tipo===t)?t as keyof typeof tipos:"objetiva";
  });
  const todas = [...new Map(questoes.map(q=>[q.prova.id,q.prova])).values()];
  const provas = todas.filter(p=>p.tipo===tipo).sort((a,b)=>b.ano-a.ano||a.nome.localeCompare(b.nome,"pt-BR"));
  return <section className="mesa-pagina">
    <header className="mesa-cabeca">
      <p className="mesa-trilha"><a href="#/treinar">Treinar</a><span aria-hidden="true">/</span><span>Por prova</span></p>
      <h1>Treinar por prova</h1>
      <p>{tipo==="simulado" ? "Questões autorais do Ped Questões, baseadas no que já caiu." : tipo==="externa" ? "Escolha uma prova de residência ou de área de atuação." : tipo==="discursiva" ? "Escreva uma resposta livre para cada caso. Sem correção automática." : "Escolha uma edição do Título de Especialista em Pediatria e responda na ordem do caderno."}</p>
    </header>
    <div className="mesa-segmentos" role="group" aria-label="Tipo de prova">{(Object.keys(tipos) as (keyof typeof tipos)[]).filter(t=>t!=="simulado"||todas.some(p=>p.tipo===t)).map(t=>
      <button key={t} type="button" aria-pressed={tipo===t} onClick={()=>{escolher(t);gravar("ped:provas:tipo:v1",t)}}>{tipos[t]}</button>)}</div>
    <ul className="mesa-grade">{provas.map(p=>{
      const andamento=progresso({chave:"prova-"+p.id} as Rodada), feito=andamento.fim?p.total:Math.min(andamento.pos,p.total);
      const chave=tipo==="simulado" ? "Gabarito do Ped Questões" : tipo==="discursiva" ? "Resposta livre" : !p.corrigidas ? "Sem gabarito oficial" : p.ano===2021 && tipo==="objetiva" ? "Chave provisória, não oficial" : "Gabarito da banca";
      return <li key={p.id}><a className="mesa-caderno" href={"#/treinar/"+p.id}>
        <span className="mesa-caderno__ano" aria-hidden="true">{p.ano}</span>
        <span className="mesa-caderno__texto"><strong>{p.nome}</strong><small>{chave}{tipo==="externa"&&questoes.some(q=>q.prova.id===p.id&&!q.enunciado?.trim())&&" · Tenha a prova em mãos"}</small></span>
        <span className="mesa-barra" aria-hidden="true"><i style={{width:Math.round(100*feito/Math.max(1,p.total))+"%"}}/></span>
        <span className={"mesa-caderno__acao"+(andamento.fim?" mesa-caderno__acao--fim":"")}>{andamento.fim?<><Check size={15} aria-hidden="true"/>Concluída, ver resultado</>:feito?<>Continuar · {Math.round(100*feito/p.total)}%</>:<>Começar</>}<ArrowRight size={15} aria-hidden="true"/></span>
      </a></li>;
    })}</ul>
  </section>;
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
  const [portao,abrirPortao]=useState(false);
  const [pagina,id,numero] = rota;
  const carregar=pagina==="temas"||pagina==="desempenho"?indicadores:acervo;
  const [questoes,listar] = useState<Questao[]>([]);
  const [dados,atualizar] = useState(lerDados);
  const [erro,falhar] = useState(false);
  const [falhaLocal,avisar] = useState(false);
  useEffect(()=>{
    let ativo=true;
    if(carregar===indicadores){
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
  const mapa = useMemo(()=>new Map(questoes.map(q=>[q.id,q])),[questoes]);
  const vigente=vigiarConta();
  const sessoes = useMemo(()=>rodadas(),[chaveSessoes]);
  const hoje = usarDiaAtual();
  const diaria = useMemo(()=>escolherQuestaoDoDia(questoes,hoje),[questoes,hoje]);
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

  const montagem=pagina==="treinar" && (!id || id==="provas" || id==="historico");
  if(erro) return montagem ? <section className="mesa-vazio mesa-vazio--erro" role="alert">
      <TriangleAlert size={28} aria-hidden="true"/>
      <h1>Não deu para carregar as questões agora</h1>
      <p>Pode ter sido a conexão. Suas respostas continuam guardadas neste navegador: é só tentar de novo em instantes.</p>
      <div><button className="mesa-botao" onClick={()=>location.reload()}><RefreshCcw size={16} aria-hidden="true"/> Tentar de novo</button></div>
    </section> : <section><h1>Não foi possível abrir as provas</h1><button className="botao" onClick={()=>location.reload()}>Tentar novamente</button></section>;
  if(!questoes.length) return montagem ? <div className="mesa-espera" role="status" aria-label="Carregando os filtros">
      <span className="mesa-espera__palco"/><span/><span/><span/><span/>
    </div> : <p role="status">Abrindo cadernos…</p>;
  if(visitante && Object.hasOwn(MODELOS,pagina)) return <PaginaModelo pagina={pagina as keyof typeof MODELOS} questoes={questoes}/>;
  function salvar(acao:(d:Dados)=>Dados){
    // Sem conta, nada do estudo é gravado: responder, favoritar e anotar pedem para entrar.
    if(soLer){abrirPortao(true);return false}
    if(!vigente())return false;
    const antes=falhaLocal?dados:lerDados();
    const novo=acao(antes);
    const ok=gravar(chaveDados,novo);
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
    const tela=<>{aviso}
    <Sessao questoes={selecao} dados={dados} chave={atual.chave} modo={atual.modo}
      registrar={novas=>salvar(d=>acrescentar(d,novas))} favoritar={favoritar}
      anotar={(item,texto)=>salvar(d=>({...d,notas:{...d.notas,[item]:texto}}))}
      sair={()=>{location.hash=pagina==="questao"&&soLer?"#/":"#/treinar"}} reiniciar={ids=>iniciar(ids,atual.modo)}
      acervo={questoes} iniciar={iniciar} minutos={atual.minutos} revisao={atual.revisao} titulo={atual.titulo}/>
    </>;
    return pagina==="questao"||pagina==="treinar"&&numero?<ConferirAvulsa id={selecao[0].id}>{tela}</ConferirAvulsa>:tela;
  }
  if(pagina==="provas") return <>{aviso}<Abas atual="provas"/><Provas {...{questoes,dados,iniciar}}/></>;
  if(pagina==="minha-pagina") return <>{aviso}<MinhaPagina dados={dados} questoes={questoes} iniciar={iniciar} salvar={salvar}/></>;
  if(pagina==="conquistas") return <>{aviso}<Conquistas dados={dados} questoes={questoes} iniciar={iniciar}/></>;
  if(pagina==="cronograma") return <>{aviso}<Cronograma dados={dados} questoes={questoes} iniciar={iniciar}/></>;
  if(abas.includes(pagina)) return <>{aviso}<Desempenho aba={pagina} dados={dados} questoes={questoes} iniciar={iniciar} favoritar={favoritar}/>{pagina==="desempenho" && <Backup dados={dados} mapa={mapa} salvar={salvar}/>}</>;
  const recentes=[...sessoes];
  for(const p of new Set(questoes.map(q=>q.prova))) {
    if(localStorage.getItem(chaveSessao("prova-"+p.id))) recentes.push({chave:"prova-"+p.id,ids:questoes.filter(q=>q.prova===p).map(q=>q.id),inicio:0,modo:"treino",titulo:p.nome});
  }
  const indisponivel=pagina==="sessao" || pagina==="questao" || (!!id && !["historico","provas"].includes(id));
  return <>
    {aviso}
    <Abas atual={id==="provas"?"provas":id==="historico"?"historico":"montar"}/>
    {indisponivel ? <div className="mesa-vazio">
       <h1>{pagina==="questao"?"Questão não encontrada":"Sessão indisponível neste navegador"}</h1>
       <p>{pagina==="questao"?"A questão "+id+" não está no site. Confira o endereço, procure pelo texto dela ou monte um treino.":"Ela pode ter sido aberta em outro aparelho ou ter saído da lista das 30 mais recentes."}</p>
       <div><a className="mesa-botao" href="#/treinar">Montar uma sessão <ArrowRight size={16} aria-hidden="true"/></a><a className="mesa-link" href="#/treinar/historico">Ver as sessões guardadas</a></div>
     </div> :
     id==="provas" ? <Cadernos questoes={questoes}/> :
     id==="historico" ? <Historico recentes={recentes}/> :
     <Filtros questoes={questoes} dados={dados} iniciar={iniciar} recentes={recentes} diaria={diaria} destino={destino}/>}
     <p className="mesa-nota">Provas históricas para estudo. As recomendações podem ter mudado.</p>
  </>;
}

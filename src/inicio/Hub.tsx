import {ArrowRight} from "lucide-react";
import {IconeMenu} from "../componentes/portal/IconeMenu";
import {href,investigacao,type IconeMenu as Nome} from "../componentes/portal/rotas";
import {contar,montarFila} from "../flashcards/fila";
import {useProgresso} from "../flashcards/progresso";
import exantemas from "../arte/novidades/exantemas.webp";
import vacinas from "../arte/novidades/vacinas.webp";
import investiga from "../arte/novidades/investiga.webp";
import calculadoras from "../arte/novidades/calculadoras.webp";
import atlas from "../arte/novidades/atlas.webp";
import type {Resumo} from "./dados";
import "./hub.css";

type Peca={destino:string;nome:string;texto:string};
type Icone=Peca&{icone:Nome|number};

/** Ferramentas de consulta: as que têm capa pintada. Ferramenta nova entra aqui (hub.test.ts confere com o menu). */
export const CONSULTAR:(Peca&{capa:string;selo?:string})[]=[
  {destino:"/exantemas",nome:"Manual de exantemas",texto:"Fotos, evolução dia a dia e casos",capa:exantemas},
  {destino:"/vacinas",nome:"Vacinas",texto:"Calendário por idade e caderneta",capa:vacinas},
  ...(investigacao?[{destino:"/investiga",nome:"Investiga",texto:"Do achado à hipótese",capa:investiga}]:[]),
  {destino:"/calculadoras",nome:"Calculadoras",texto:"Escores e contas do plantão",capa:calculadoras,selo:"Em teste"},
  {destino:"/atlas",nome:"Atlas 3D",texto:"Anatomia em três dimensões",capa:atlas},
];
// Número: casa da faixa pintada dos atalhos (src/arte/turma/atalhos.webp).
export const ESTUDAR:Icone[]=[
  {destino:"/treinar",nome:"Treinar",texto:"Monte a sessão",icone:"treinar"},
  {destino:"/provas",nome:"Provas",texto:"Por banca e ano",icone:"menu-13"},
  {destino:"/temas",nome:"Temas que mais caem",texto:"O que o TEP cobra",icone:2},
  {destino:"/resumos",nome:"Resumos",texto:"Leitura por área",icone:"resumos"},
  {destino:"/flashcards",nome:"Flashcards",texto:"Revisão espaçada",icone:"menu-15"},
  {destino:"/revisao",nome:"Revisão",texto:"O que volta hoje",icone:0},
  {destino:"/erros",nome:"Caderno de erros",texto:"O que você errou",icone:1},
  {destino:"/simulado-nacional",nome:"Simulado Nacional",texto:"A prova do mês",icone:"menu-14"},
];
export const ACOMPANHAR:Icone[]=[
  {destino:"/desempenho",nome:"Desempenho",texto:"Acertos por área",icone:"desempenho"},
  {destino:"/cronograma",nome:"Cronograma",texto:"O plano até a prova",icone:"cronograma"},
  {destino:"/conquistas",nome:"Conquistas",texto:"Sequência e emblemas",icone:3},
  {destino:"/favoritas",nome:"Favoritas",texto:"Questões e anotações",icone:4},
  {destino:"/treinar/historico",nome:"Suas sessões",texto:"Continue de onde parou",icone:"menu-3"},
  {destino:"/minha-pagina",nome:"Minha página",texto:"Meta e retomada",icone:"livro"},
];

function Grupo({titulo,itens,avisos,colunas}:{titulo:string;itens:Icone[];avisos:Record<string,[string,number?]>;colunas:number}){
  return <section className="hub-grupo" data-colunas={colunas} aria-label={titulo}>
    <h3>{titulo}</h3>
    <ul>{itens.map(p=>{
      const [texto,n]=avisos[p.destino]??[p.texto];
      return <li key={p.destino}><a href={href(p.destino)}>
        {typeof p.icone==="number"?<span aria-hidden="true" className="ini-brinquedo" style={{backgroundPosition:p.icone*25+"% center"}}/>:<IconeMenu nome={p.icone}/>}
        <strong>{p.nome}</strong><small>{texto}</small>
        {n?<b className="hub-conta" aria-hidden="true">{n>99?"99+":n}</b>:null}
      </a></li>;
    })}</ul>
  </section>;
}

/** O menu grande da página inicial: tudo o que o site tem, à vista, para quem entrou e para quem visita. */
export function Hub({resumo}:{resumo?:Resumo|null}){
  const progresso=useProgresso();
  const avisos:Record<string,[string,number?]>={};
  if(resumo){
    const fila=contar(montarFila(Object.keys(progresso.cartoes),progresso)),cartoes=fila.aprender+fila.revisar;
    const {revisarHoje:r,rot,plano,emblemas}=resumo;
    avisos["/revisao"]=r.length?[r.length.toLocaleString("pt-BR")+" para hoje",r.length]:["Em dia"];
    if(cartoes) avisos["/flashcards"]=[cartoes.toLocaleString("pt-BR")+" para hoje",cartoes];
    if(rot.ate!==null&&rot.ate>0&&plano.dataProva) avisos["/cronograma"]=[rot.ate+(rot.ate===1?" dia":" dias")+" para o TEP"];
    avisos["/conquistas"]=[emblemas.filter(e=>e.ganhou).length+" de "+emblemas.length+" emblemas"];
  }
  return <nav className="ini-nivel hub" aria-labelledby="hub-titulo">
    <header><h2 id="hub-titulo">Tudo do Ped Questões</h2><a className="link-casa" href="#/menu">Todas as páginas <ArrowRight size={16} aria-hidden="true"/></a></header>
    <ul className="hub-capas" aria-label="Consultar">{CONSULTAR.map(p=><li key={p.destino}><a href={href(p.destino)}>
      <span className="hub-capa"><img src={p.capa} alt="" width="612" height="304" loading="lazy" decoding="async"/></span>
      <strong>{p.nome}</strong><small>{p.texto}</small>
      {p.selo&&<b className="hub-selo">{p.selo}</b>}
    </a></li>)}</ul>
    <div className="hub-grupos">
      <Grupo titulo="Estudar" itens={ESTUDAR} avisos={avisos} colunas={4}/>
      <Grupo titulo="Acompanhar" itens={ACOMPANHAR} avisos={avisos} colunas={3}/>
    </div>
  </nav>;
}

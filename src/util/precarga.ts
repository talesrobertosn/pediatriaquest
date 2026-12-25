import {rotaDoLink} from "../rota";
/**
 * Do Orto (src/util/preCarga.ts): o código de cada página desce sob demanda. Dedo, ponteiro ou foco chegando num link
 * interno já começa a baixar a página, e o clique encontra tudo pronto. Com o aparelho parado, adianta só o próximo
 * passo mais provável. Os carregadores são os mesmos do React.lazy em App.tsx: nada desce duas vezes.
 */
export const carregadores={
  inicio:()=>import("../paginas/Inicio").then(m=>({default:m.Inicio})),
  treinar:()=>import("../paginas/Treinar").then(m=>({default:m.Treinar})),
  resumos:()=>import("../biblioteca/Biblioteca").then(m=>({default:m.Biblioteca})),
  flashcards:()=>import("../flashcards/Pagina"),
  planos:()=>import("../paginas/Planos"),
  conta:()=>import("../treino/Login"),
  vacinas:()=>import("../biblioteca/vacinas/Pagina"),
  exantemas:()=>import("../exantemas/Pagina"),
  investiga:()=>import("../investiga/Pagina"),
  nacional:()=>import("../treino/nacional/Nacional"),
  ranking:()=>import("../treino/ranking/Pagina"),
  calculadora:()=>import("../paginas/Calculadora").then(m=>({default:m.Calculadora})),
  calculadoras:()=>import("../paginas/Calculadoras").then(m=>({default:m.Calculadoras})),
};
type Pagina=keyof typeof carregadores;
export const paginasDeEstudo=["provas","treinar","sessao","cronograma","minha-pagina","conquistas","desempenho","favoritas","erros","revisao","temas","questao"];
const telas:Record<string,()=>Promise<unknown>>={
  filtros:()=>import("../treino/Filtros"),
  sessao:()=>import("../treino/Sessao"),
  cronograma:()=>import("../treino/Cronograma"),
  minha:()=>import("../treino/MinhaPagina"),
  conquistas:()=>import("../treino/Conquistas"),
  desempenho:()=>import("../treino/Desempenho"),
};

/** A página que o App mostra para um endereço e, na área de estudo, a tela dentro dela. */
export function alvosDoEndereco(hash:string):{pagina:Pagina;tela?:string}|undefined{
  if(!/^#(\/|$)/.test(hash))return;
  const [primeiro="",segundo]=hash.replace(/^#\/?/,"").split("?")[0].split("/");
  if(!primeiro)return {pagina:"inicio"};
  if(paginasDeEstudo.includes(primeiro)){
    const tela=primeiro==="treinar"?!segundo?"filtros":segundo==="provas"||segundo==="historico"?undefined:"sessao":
      primeiro==="sessao"||primeiro==="questao"?"sessao":primeiro==="minha-pagina"?"minha":
      primeiro==="provas"?undefined:primeiro==="cronograma"||primeiro==="conquistas"?primeiro:"desempenho";
    return {pagina:"treinar",tela};
  }
  if(primeiro==="calculadoras")return {pagina:segundo?"calculadora":"calculadoras"};
  if(primeiro==="simulado-nacional")return {pagina:"nacional"};
  if(primeiro!=="inicio"&&primeiro!=="nacional"&&primeiro!=="calculadora"&&Object.hasOwn(carregadores,primeiro))return {pagina:primeiro as Pagina};
}

const pedidas=new Set<string>();
function pedir(chave:string,carregar:()=>Promise<unknown>){
  if(pedidas.has(chave))return;
  pedidas.add(chave);
  // Se a rede cair aqui, a página tenta de novo ao abrir e trata o erro.
  carregar().catch(()=>pedidas.delete(chave));
}
export function precarregar(hash:string){
  const alvo=alvosDoEndereco(hash);
  if(!alvo)return;
  pedir(alvo.pagina,carregadores[alvo.pagina]);
  if(alvo.tela)pedir("tela:"+alvo.tela,telas[alvo.tela]);
}

function redeCurta(){
  const rede=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
  return !!rede?.saveData||/2g$/.test(rede?.effectiveType??"");
}
// Conta, planos e formulários: ali só se adianta outra página quando a pessoa aponta para ela.
const semPalpite=["conta","planos","contato","admin","simulado-nacional"];
function provaveis(hash:string){
  const primeiro=hash.replace(/^#\/?/,"").split(/[/?]/)[0];
  if(semPalpite.includes(primeiro))return [];
  if(primeiro==="sessao"||primeiro==="questao")return [];
  return primeiro==="treinar"||primeiro==="provas"?["#/sessao/x"]:["#/treinar","#/sessao/x"];
}

export function iniciarPrecarga(){
  const chegou=(e:Event)=>{
    const link=e.target instanceof Element?e.target.closest("a[href]"):null;
    const destino=rotaDoLink(link?.getAttribute("href"));
    if(destino&&destino!==location.hash)precarregar(destino);
  };
  for(const tipo of ["pointerover","touchstart","focusin"])document.addEventListener(tipo,chegou,{capture:true,passive:true});
  if(redeCurta())return;
  const quandoParado=(tarefa:()=>void)=>typeof requestIdleCallback==="function"?requestIdleCallback(tarefa,{timeout:8000}):window.setTimeout(tarefa,3000);
  let timer=0;
  // Só depois que a página aberta chegou: antes disso, adiantar outra tiraria rede da atual.
  function agendar(inicio=Date.now()){
    window.clearTimeout(timer);
    timer=window.setTimeout(()=>{
      if(document.querySelector("#conteudo :is(.et-espera,.et-esqueleto)")&&Date.now()-inicio<20000)return agendar(inicio);
      quandoParado(()=>provaveis(location.hash).forEach(precarregar));
    },2500);
  }
  if(document.readyState==="complete")agendar();else window.addEventListener("load",()=>agendar(),{once:true});
  window.addEventListener("hashchange",()=>agendar());
}

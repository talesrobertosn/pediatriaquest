import {secaoPorId} from "./secoes.ts";
import {milQuestoes} from "./totalQuestoes.ts";

export const dominio="https://pedquestoes.com.br/";
type Livro={id:string;titulo:string;area:string};
type Pagina={titulo:string;descricao:string;caminho?:string;nome?:string};
const marca=" | Ped Questões";
/** As outras formas de escrever o nome, com e sem espaço e acento, para o Google juntar todas ao mesmo site. */
export const outrosNomes=["PedQuestões","Ped Questoes","PedQuestoes","pedquestoes","pedquestoes.com.br"];
/** O Google corta o título perto de 60 letras: o assunto vem primeiro e a marca só entra se couber. */
const tituloDoResumo=(t:string)=>[t+": resumo de pediatria"+marca,t+": resumo de pediatria",t+": resumo"].find(x=>x.length<=62)??t+": resumo";

export function paginasPublicas(livros:Livro[]):Pagina[]{
  return [
    {caminho:"",titulo:"Ped Questões: banco de questões de pediatria para TEP, R4, Revalida e concursos",descricao:"Ped Questões (PedQuestões): banco de questões de pediatria com mais de "+milQuestoes+" mil questões do TEP, R4, R1, Revalida, concursos e simulados. Com cronograma."},
    {caminho:"temas/",titulo:"Temas que mais caem no TEP | Ped Questões",descricao:"Veja quais assuntos apareceram com mais frequência nas provas de Pediatria e escolha o que revisar por área e período."},
    {caminho:"vacinas/",titulo:"Calendário vacinal infantil por idade | Ped Questões",descricao:"Calendário de vacinação da criança por idade para estudo, com PNI, SBP e SBIm lado a lado e a fonte de cada informação."},
    {caminho:"resumos/",titulo:"Resumos de Pediatria para o TEP | Ped Questões",descricao:"Explore a biblioteca por área, encontre um assunto e retome a leitura dos resumos para a prova de título em Pediatria."},
    ...livros.map(l=>({caminho:"resumos/"+l.id+"/",nome:l.titulo,titulo:tituloDoResumo(l.titulo),
      descricao:l.titulo+" em pediatria: resumo para o TEP e a residência, com o que já caiu em prova e as referências. Área: "+l.area+"."}))
  ];
}

const outras=new Map<string,string[]>([
  ["calculadoras/curvas",["Curvas de crescimento","Peso, estatura, IMC e perímetro cefálico nas curvas da OMS."]],
  ["investiga",["Investiga","Raciocínio diagnóstico em pediatria: marque os achados, compare as hipóteses e resolva casos."]],
  ["menu",["Menu","Encontre as páginas do Ped Questões."]],
  ["termos",["Termos de uso","Conheça as regras de uso do site."]],
  ["condicoes-assinatura",["Condições da Assinatura","Veja as regras de compra, renovação, cancelamento e devolução."]],
  ["privacidade",["Privacidade","Veja como cuidamos dos seus dados."]],
  ["emails",["E-mails do site","Escolha quais e-mails do Ped Questões você quer receber."]],
  ["contato",["Contato","Prepare uma mensagem para a equipe."]],
  ["conta",["Minha conta","Acesse sua conta do Ped Questões."]],
  ["conta/criar",["Criar conta","Crie sua conta no Ped Questões, banco de questões de pediatria, e guarde seu progresso."]],
  ["admin",["Administração","Painel da equipe do Ped Questões."]],
  ["planos",["Planos","Conheça os planos do Ped Questões, banco de questões de pediatria."]],
  ["atlas",["Atlas 3D","Explore as estruturas do corpo em três dimensões."]],
  ["sessao",["Sessão de estudo","Continue seu treino de Pediatria."]],
  ["questao",["Questão de Pediatria","Leia a questão e confira as alternativas."]],
  ["provas",["Provas","Escolha TEP, residência, Revalida ou concurso e responda na ordem do caderno."]],
  ["treinar/provas",["Treinar por prova","Escolha uma edição para estudar."]],
  ["treinar/historico",["Suas sessões","Retome ou reveja seus treinos."]],
  ["resumos/caderno",["Meu caderno","Releia os destaques dos seus resumos."]]
]);

export function paginaAtual(rota:string[],livros:Livro[],ferramentas:typeof __FERRAMENTAS_PED__=[]):Pagina{
  const id=rota[0]?.split("?")[0]??"";
  const chave=rota.join("/");
  const publica=paginasPublicas(livros).find(p=>p.caminho===(chave?chave+"/":""));
  if(publica)return publica;
  const outra=outras.get(chave)??outras.get(id);
  const secao=id==="resumos"?undefined:secaoPorId(id);
  const ferramenta=id==="calculadoras"&&rota[1]?ferramentas.find(f=>f.id===rota[1]):undefined;
  return {
    titulo:(ferramenta?.nome??outra?.[0]??secao?.nome??"Página não encontrada")+" | Ped Questões",
    descricao:ferramenta?.descricao??outra?.[1]??secao?.resumo??"Confira o endereço ou volte ao início do Ped Questões."
  };
}

export function dados(p:Pagina,base:string){
  const organizacao={"@type":"Organization","@id":base+"#organizacao",name:"Ped Questões",alternateName:outrosNomes,url:base,logo:{"@type":"ImageObject",url:base+"gigi-q-512.png",width:512,height:512}};
  return {"@context":"https://schema.org","@type":p.caminho?"WebPage":"WebSite",
    // O nome do site na busca do Google sai daqui: o oficial e as outras formas de escrever (como no Orto).
    name:p.caminho?p.titulo:"Ped Questões",...(p.caminho?{}:{alternateName:outrosNomes}),description:p.descricao,url:base+p.caminho,inLanguage:"pt-BR",image:base+"blog/biblioteca-dia.webp",publisher:organizacao,
    ...(p.nome?{breadcrumb:{"@type":"BreadcrumbList",itemListElement:[["Ped Questões",""],["Resumos de Pediatria","resumos/"],[p.nome,p.caminho]].map(([name,c],i)=>({"@type":"ListItem",position:i+1,name,item:base+c}))}}:{})};
}

let ultima=0;
export async function atualizarPagina(rota:string[]){
  const pedido=++ultima;
  const detalhe=!!rota[1];
  const livros=detalhe&&rota[0]==="resumos"&&rota[1]!=="caderno"
    ? await import("./inicio/livros").then(m=>m.livros).catch(()=>[]) : [];
  const ferramentas=detalhe&&rota[0]==="calculadoras"
    ? await import("../nucleo/catalogo").then(m=>m.ferramentas).catch(()=>[]) : [];
  if(pedido!==ultima)return;
  const p=paginaAtual(rota,livros,ferramentas);
  const base=__SITE_PED__;
  const url=base+(p.caminho??"");
  document.title=p.titulo;
  const meta=(nome:string,valor:string)=>document.querySelector<HTMLMetaElement>('meta['+(nome.startsWith("og:")?"property":"name")+'="'+nome+'"]')!.content=valor;
  meta("description",p.descricao);
  meta("og:title",p.titulo);
  meta("og:description",p.descricao);
  meta("og:url",url);
  meta("robots",p.caminho===undefined?"noindex":"index,follow,max-image-preview:large");
  document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href=url;
  document.querySelector('script[type="application/ld+json"]')!.textContent=JSON.stringify(p.caminho===undefined?{}:dados(p,base));

  // O servidor de prévias recebe só o caminho antes do #. Preserve filtros e links antigos.
  if(import.meta.env.PROD){
    const raiz=import.meta.env.BASE_URL;
    const simples=p.caminho!==undefined&&!location.hash.includes("?");
    const alvo=raiz+(p.caminho??"")+location.search+(simples?"":location.hash);
    if(alvo!==location.pathname+location.search+location.hash)history.replaceState(history.state,"",alvo);
  }
}

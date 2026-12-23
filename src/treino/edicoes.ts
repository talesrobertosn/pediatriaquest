import {contaPed,enderecoDaFigura} from "./imagens";
import type {Comentario} from "./comentarios";
import type {FiguraQuestao,Questao} from "./tipos";

/**
 * Edições feitas pelo administrador. O acervo continua estático (public/provas); o que mudou numa questão mora no
 * Supabase e é aplicado por cima ao carregar, como no Orto. A correção vale na hora, sem publicar o site de novo.
 * Só o campo alterado é guardado: o resto da questão continua acompanhando o arquivo. Sem Supabase, nada é pedido.
 */
export type Edicao={
  enunciado?:string; alternativas?:string[]; gabarito?:string|null;
  area?:string; tema?:string; subtema?:string;
  /** null tira a figura que veio com a prova. */
  imagem?:null; figuras?:FiguraQuestao[];
  comentario?:Partial<Comentario>;
};
/** O que o site recebe na abertura: sem o texto do comentário, só o aviso de que ele foi editado. */
type EdicaoPublica=Omit<Edicao,"comentario">&{comentado?:boolean};

const texto=(v:unknown):v is string=>typeof v==="string"&&!!v.trim();
const objeto=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
export const letrasDe=(q:Pick<Questao,"letras"|"alternativas">)=>(q.letras??"ABCDEFGHIJKLMNOPQRSTUVWXYZ").slice(0,q.alternativas?.length??q.letras?.length??0);

type Editavel=Partial<Pick<Questao,"caracteres"|"enunciado"|"alternativas"|"gabarito"|"area"|"tema"|"subtema"|"imagem"|"tamanhoImagem"|"figuras"|"letras"|"comentada">>;
/** A questão com a edição por cima. Campo fora do formato é ignorado: uma edição ruim nunca derruba a questão. */
export function aplicarEdicao<T extends Editavel>(q:T,e:EdicaoPublica|undefined):T{
  if(!objeto(e)) return q;
  const nova:T={...q};
  for(const campo of ["enunciado","area","tema","subtema"] as const) if(texto(e[campo])) nova[campo]=e[campo];
  // O número de alternativas não muda: as respostas já guardadas dependem das letras.
  if(Array.isArray(e.alternativas)&&e.alternativas.length===(q.alternativas?.length??(q.caracteres?q.letras?.length:undefined))&&e.alternativas.every(texto)) nova.alternativas=e.alternativas;
  if(e.gabarito===null||texto(e.gabarito)&&e.gabarito.length===1&&letrasDe(q).includes(e.gabarito)) nova.gabarito=e.gabarito;
  if(e.comentado===true) nova.comentada=true;
  if(e.imagem===null){delete nova.imagem;delete nova.tamanhoImagem}
  if(Array.isArray(e.figuras)) nova.figuras=e.figuras.filter(f=>objeto(f)&&texto(f.arquivo)&&typeof f.legenda==="string"&&enderecoDaFigura(f.arquivo));
  return nova;
}

/** O comentário com a edição por cima. Sem comentário no arquivo, a edição pode trazer um inteiro. */
export function aplicarNoComentario(c:Comentario|null,e:Partial<Comentario>|null|undefined):Comentario|null{
  if(!objeto(e)) return c;
  const novo:Comentario={...c};
  for(const campo of ["alerta","conceito","correta"] as const) if(typeof e[campo]==="string") novo[campo]=e[campo];
  if(objeto(e.incorretas)) novo.incorretas=Object.fromEntries(Object.entries(e.incorretas).filter(([,v])=>texto(v)));
  if(Array.isArray(e.referencias)) novo.referencias=e.referencias.filter(r=>texto(r)||objeto(r)&&texto(r.livro));
  if(typeof e.conferido==="boolean") novo.conferido=e.conferido;
  return novo.conceito||novo.correta?novo:c;
}

/** Quanto o site espera pelas edições antes de seguir só com o arquivo, e quando tenta de novo depois de uma falha. */
const PRAZO=3000, DESCANSO=60000;
async function consultar(funcao:string):Promise<unknown>{
  const conta=contaPed()!;
  const r=await fetch(conta.url+"/rest/v1/rpc/"+funcao,{headers:{apikey:conta.chave},cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(PRAZO)});
  if(!r.ok) throw Error(funcao);
  return r.json();
}

const vazias=new Map<string,EdicaoPublica>();
let pedido:Promise<Map<string,EdicaoPublica>>|undefined;
let comentarios=new Map<string,Promise<Partial<Comentario>|null>>();
let versao=0, falhouEm=0;

export function carregarEdicoes():Promise<Map<string,EdicaoPublica>>{
  if(!contaPed()||Date.now()-falhouEm<DESCANSO) return Promise.resolve(vazias);
  return pedido??=consultar("ped_edicoes").then(d=>new Map(objeto(d)?Object.entries(d) as [string,EdicaoPublica][]:[]))
    // Tabela ainda não criada, servidor fora do ar ou lento: o estudo segue com o arquivo.
    .catch(()=>{pedido=undefined;falhouEm=Date.now();return vazias});
}

/** O comentário editado desta questão, pedido só depois da correção. */
export async function edicaoDoComentario(id:string):Promise<Partial<Comentario>|null>{
  if(!(await carregarEdicoes()).get(id)?.comentado) return null;
  let atual=comentarios.get(id);
  if(!atual){
    atual=consultar("ped_edicao_comentario?item="+encodeURIComponent(id)).then(d=>objeto(d)?d:null)
      .catch(()=>{comentarios.delete(id);return null});
    comentarios.set(id,atual);
  }
  return atual;
}

/** Muda a cada edição salva: quem guarda o acervo em memória sabe que precisa refazer. */
export const versaoDasEdicoes=()=>versao;
const EVENTO="ped:edicoes";
function esquecer(){
  versao++;falhouEm=0;pedido=undefined;comentarios=new Map();
  window.dispatchEvent(new Event(EVENTO));
}
/** Salvou ou desfez uma edição: esta aba e as outras abertas no navegador buscam de novo. */
export function avisarEdicoes(){
  esquecer();
  try{localStorage.setItem(EVENTO,String(Date.now()))}catch{ /* sem armazenamento, só esta aba atualiza */ }
}
export function aoMudarEdicoes(mudar:()=>void){
  const outraAba=(e:StorageEvent)=>{if(e.key===EVENTO) mudar()};
  window.addEventListener(EVENTO,mudar);
  window.addEventListener("storage",outraAba);
  return ()=>{window.removeEventListener(EVENTO,mudar);window.removeEventListener("storage",outraAba)};
}
if(typeof window!=="undefined"&&contaPed()) window.addEventListener("storage",e=>{if(e.key===EVENTO){versao++;falhouEm=0;pedido=undefined;comentarios=new Map()}});

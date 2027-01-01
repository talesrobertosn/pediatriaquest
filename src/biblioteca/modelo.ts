import {medirLeitura} from "../../scripts/resumos/leitura.mjs";
import {separar,type Bloco} from "./leitor/texto";
/**
 * Dados da Biblioteca do Ped. O conteúdo vem de public/biblioteca-tep.json (texto em markdown, sem alteração).
 * O que é do aluno continua nas chaves que o site já usava (nada muda de formato):
 *   ped:livros:favoritos, ped:livros:lidos, ped:livros:ultimo, ped:livros:busca|area|grupo|cor,
 *   ped:leitor:v1:<id> (grifos e notas), ped:leitor:v1:<id>:pos (bloco em que parou), ped:leitor:visual:v2.
 * Chaves novas, só acrescentadas: ped:livros:leituras (progresso por resumo) e ped:livros:vista.
 */
export type Referencia=string|{livro:string;edicao?:string;capitulo?:string;pagina?:string};
/**
 * Os campos opcionais só existem nos resumos do padrão novo (scripts/resumos/publicar.mjs): assuntos do banco,
 * questões explicadas, a seção em que cada uma aparece e as referências de livro.
 */
export type Resumo={versao?:"compacto";aprofundamento?:Resumo;id:string;titulo:string;area:string;texto:string;subtemas?:string[];questoes?:string[];
  ligacoes?:{secao:string;questoes:string[]}[];referencias?:Referencia[];geradoEm?:string;conferido?:boolean};
export const idDeLeitura=({id,versao}:Pick<Resumo,"id"|"versao">)=>versao==="compacto"?id+"-compacto":id;
export type Secao={id:string;titulo:string;nivel:number};
/** `antigo`: resumo curto da primeira leva, ainda não reescrito no padrão novo. Vai para o fim das fileiras. */
export type Livro=Resumo&{quantidadeBlocos:number;antigo:boolean;slug:string;cor:string;volume:number;palavras:number;minutos:number;blocos:Bloco[];secoes:Secao[]};
export type Leitura={bloco:string;fracao:number;progresso:number;em:number;concluidoEm?:number};
export type Estado="novo"|"andamento"|"concluido";

export const AVISO_CLINICO="Material de estudo para o TEP. Não use para orientar atendimento.";

export const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export const slug=(s:string)=>normal(s).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

export const SELO_ANTIGO="versão antiga, em reescrita";
/** Os resumos do padrão novo primeiro; os antigos no fim, na ordem em que estavam. */
export const novosPrimeiro=<T extends {antigo:boolean}>(lista:T[])=>[...lista.filter(l=>!l.antigo),...lista.filter(l=>l.antigo)];
export const textoDaReferencia=(r:Referencia)=>typeof r==="string"?r:[r.livro,r.edicao,r.capitulo,r.pagina&&(/^\s*p/i.test(r.pagina)?r.pagina:"p. "+r.pagina)].filter(Boolean).join(", ");

/** As 15 grandes áreas: cor da capa e o tema correspondente no banco de questões. */
export const AREAS:Record<string,{cor:string;tema:string}>={
  "Adolescência":{cor:"#7A4E8C",tema:"Adolescência"},
  "Cardio":{cor:"#B0453E",tema:"Cardiologia"},
  "Crescimento e nutrição":{cor:"#3E7D4F",tema:"Crescimento e nutrição"},
  "Emergência":{cor:"#BD5429",tema:"Emergências"},
  "Endócrino":{cor:"#8F6815",tema:"Endocrinologia"},
  "Gastro":{cor:"#8A5A3C",tema:"Gastroenterologia"},
  "Hemato-onco":{cor:"#9B3559",tema:"Hemato-oncologia"},
  "Imunizações":{cor:"#1F7F86",tema:"Imunizações"},
  "Infectologia":{cor:"#56793A",tema:"Infectologia"},
  "Nefro":{cor:"#2F6FA3",tema:"Nefrologia"},
  "Neonatologia":{cor:"#A8506E",tema:"Neonatologia"},
  "Neuro":{cor:"#5553A6",tema:"Neurologia"},
  "Respiratório":{cor:"#237890",tema:"Respiratório"},
  "Ética e proteção da criança":{cor:"#4A6274",tema:"Ética e proteção da criança"},
  "Outros temas":{cor:"#6B5B4D",tema:"Outros temas"},
};
// A capa conserva o nome original. O catálogo usa o tema da taxonomia para agrupar.
export const areaDoCatalogo=(area:string)=>AREAS[area]?.tema??area;
export const nomesDaArea=(area:string)=>[...new Set([areaDoCatalogo(area),areaDaCapa(area)])];

export function areasNaEstante(livros:readonly {area:string}[]){
  const presentes=new Set(livros.map(l=>areaDoCatalogo(l.area)));
  return [...new Set([...Object.values(AREAS).map(a=>a.tema),...presentes])].filter(a=>presentes.has(a));
}

export function gruposDaEstante<T extends {area:string;antigo:boolean}>(livros:T[]){
  return areasNaEstante(livros).map(nome=>({nome,itens:novosPrimeiro(livros.filter(l=>areaDoCatalogo(l.area)===nome))}));
}

export const areaDaCapa=(area:string)=>Object.keys(AREAS).find(nome=>AREAS[nome].tema===area)??area;
export const corDaArea=(area:string)=>AREAS[areaDaCapa(area)]?.cor ?? "#6F6080";

export function montar(itens:Resumo[]):Livro[]{
  const ordem=new Map<string,number>();
  return itens.map(r=>{
    const blocos=separar(r.texto);
    const volume=(ordem.get(r.area)??0)+1;ordem.set(r.area,volume);
    const {palavras,minutos}=medirLeitura(r.texto);
    return {...r,quantidadeBlocos:blocos.length,antigo:!Array.isArray(r.referencias),slug:slug(r.area),cor:corDaArea(r.area),volume,palavras,minutos,blocos,
      secoes:blocos.filter(b=>b.nivel).map(b=>({id:b.id,titulo:b.texto.replace(/\*\*|==/g,""),nivel:b.nivel}))};
  });
}


export type FichaLivro=Omit<Livro,"texto"|"blocos"|"aprofundamento">&{
  arquivo:string;
  partesPortal?:string[];
  aprofundamento?:FichaLivro;
  abertura:{partes:number;blocos:number;previa:import("./porta").Previa};
};
export type Indice={livros:FichaLivro[];busca:string;previas:string};

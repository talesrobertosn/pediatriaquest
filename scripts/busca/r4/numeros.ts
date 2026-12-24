/** Conta o acervo de R4 por especialidade, direto do catálogo, dos temas e das provas do repositório. Só leitura. */
import {readFileSync} from "node:fs";
import {programas,programasDe,listaProgramas,type Programa} from "../../../src/treino/programasR4.ts";
import {categoria} from "../../../src/treino/categorias.ts";

type Prova={id:string;nome:string;ano:number;tipo:"externa";total:number;preliminar?:boolean};
type Questao={numero:number;enunciado?:string;gabarito?:string};
type Item={prova:Prova;q:Questao;tema:string;subtema:string;exclusiva:boolean};
const lidos=new Map<string,any>();
const ler=(n:string)=>{if(!lidos.has(n))lidos.set(n,JSON.parse(readFileSync("public/provas/"+n+".json","utf8")));return lidos.get(n)};
const temas:Record<string,{tema:string;subtema:string}>=ler("temas");
export const r4:Prova[]=ler("catalogo").filter((p:Prova)=>categoria(p)==="r4");

/** O que conta como assunto da própria área, na classificação do site. Tema inteiro ("Cardiologia/*") ou subtema. */
export const AREA:Record<Exclude<Programa,"geral">,string[]>={
  alergia:["Respiratório/Asma","Respiratório/Rinite","Gastroenterologia/Alergia alimentar","Gastroenterologia/Esofagite eosinofílica","Emergências/Anafilaxia","Infectologia/Infecções recorrentes e imunodeficiências"],
  cardiologia:["Cardiologia/*"],
  emergencia:["Emergências/*"],
  endocrinologia:["Endocrinologia/*","Crescimento e nutrição/Crescimento e baixa estatura"],
  gastro:["Gastroenterologia/*"],
  hemato:["Hemato-oncologia/*"],
  infectologia:["Infectologia/*"],
  adolescente:["Adolescência/*"],
  intensiva:["Emergências/Choque e sepse","Emergências/Reanimação cardiopulmonar","Emergências/Analgesia e sedação","Emergências/Distúrbios hidroeletrolíticos e acidobásicos"],
  nefrologia:["Nefrologia/*"],
  neonatologia:["Neonatologia/*"],
  neurologia:["Neurologia/*"],
  nutrologia:["Crescimento e nutrição/Obesidade e sobrepeso","Crescimento e nutrição/Vitaminas e raquitismo","Crescimento e nutrição/Aleitamento materno","Crescimento e nutrição/Alimentação complementar","Crescimento e nutrição/Desnutrição","Crescimento e nutrição/Terapia nutricional","Crescimento e nutrição/Escolhas alimentares e nutrientes","Endocrinologia/Dislipidemias"],
  oncologia:["Hemato-oncologia/*"],
  pneumo:["Respiratório/*"],
  reumatologia:["Outros temas/Reumatologia","Cardiologia/Febre reumática","Cardiologia/Kawasaki"],
};
/** O mesmo filtro das páginas públicas (SEM_PAGINA em scripts/busca/index.ts). */
const SEM_PAGINA=/^(Outros|Fora da pediatria|Sem subtema)$/;
const chave=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g,"");
const rank=(l:Item[],f:(i:Item)=>string)=>[...Map.groupBy(l,f)].map(([assunto,x])=>({assunto,questoes:x.length})).sort((a,b)=>b.questoes-a.questoes||a.assunto.localeCompare(b.assunto,"pt-BR"));

export function numerosDe(id:Exclude<Programa,"geral">){
  const provas=r4.filter(p=>programasDe(p.id).includes(id)).sort((a,b)=>a.ano-b.ano||a.nome.localeCompare(b.nome,"pt-BR"));
  const itens:Item[]=provas.flatMap(prova=>{
    const l:Questao[]=ler(prova.id),exclusiva=programasDe(prova.id).length===1;
    if(l.length!==prova.total)throw new Error(`${prova.id}: catálogo diz ${prova.total}, arquivo tem ${l.length}`);
    return l.map(q=>({prova,q,exclusiva,...(temas[prova.id+":"+q.numero]??{tema:"?",subtema:"?"})}));
  });
  const daArea=(i:Item)=>AREA[id].some(k=>k===i.tema+"/"+i.subtema||k===i.tema+"/*");
  const fora=(i:Item)=>i.subtema==="Fora da pediatria";
  const n=(f:(i:Item)=>boolean)=>itens.filter(f).length;
  const excl=provas.filter(p=>programasDe(p.id).length===1),anos=provas.map(p=>p.ano);
  const instituicoes=[...Map.groupBy(provas,p=>p.nome.split(" · ")[0]!)].map(([nome,l])=>({nome,provas:l.length,questoes:l.reduce((s,p)=>s+p.total,0),anos:[...new Set(l.map(p=>p.ano))],
    exclusivas:l.filter(p=>excl.includes(p)).length,anosExclusivas:[...new Set(l.filter(p=>excl.includes(p)).map(p=>p.ano))],anosCompartilhadas:[...new Set(l.filter(p=>!excl.includes(p)).map(p=>p.ano))]})).sort((a,b)=>b.questoes-a.questoes);
  return {nome:programas[id],
    numeros:{questoes:itens.length,provas:provas.length,exclusivas:excl.length,compartilhadas:provas.length-excl.length,anoInicial:Math.min(...anos),anoFinal:Math.max(...anos)},
    separacao:{questoesEmExclusivas:n(i=>i.exclusiva),questoesEmCompartilhadas:n(i=>!i.exclusiva),
      daArea:n(daArea),foraDaPediatria:n(fora),pediatriaGeralEOutrasAreas:n(i=>!daArea(i)&&!fora(i)),daAreaEmExclusivas:n(i=>i.exclusiva&&daArea(i)),daAreaEmCompartilhadas:n(i=>!i.exclusiva&&daArea(i)),foraEmExclusivas:n(i=>i.exclusiva&&fora(i))},
    assuntos:rank(itens.filter(i=>!SEM_PAGINA.test(i.subtema)),i=>i.subtema).slice(0,10),
    assuntosDaArea:rank(itens.filter(i=>daArea(i)&&!SEM_PAGINA.test(i.subtema)),i=>i.subtema),
    grandesTemas:rank(itens,i=>i.tema),
    vezes:(subtema:string,onde:"todas"|"exclusivas"|"compartilhadas"="todas")=>n(i=>i.subtema===subtema&&(onde==="todas"||i.exclusiva===(onde==="exclusivas"))),
    vezesTema:(tema:string)=>n(i=>i.tema===tema),
    instituicoes,
    provas:provas.map(p=>({id:p.id,nome:p.nome,ano:p.ano,questoes:p.total,exclusiva:excl.includes(p),daArea:n(i=>i.prova===p&&daArea(i))})),
    avisos:{repetidas:itens.length-new Set(itens.map(i=>chave(i.q.enunciado??i.prova.id+i.q.numero))).size,semAssunto:n(i=>i.tema==="?"),semClassificacao:n(i=>i.tema==="Sem classificação"),
      semGabarito:n(i=>!i.q.gabarito),provasPreliminares:provas.filter(p=>p.preliminar).map(p=>p.id),provasComMenosDe10:provas.filter(p=>p.total<10).length},
  };
}
export type Numeros=ReturnType<typeof numerosDe>;
export const ids=listaProgramas.filter(x=>x!=="geral") as Exclude<Programa,"geral">[];

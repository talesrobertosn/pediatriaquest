import {ehPrograma,programas,programasDe,type Programa} from "../programasR4";
import {equivalencias} from "../equivalencias";
import {dadosReais,faixa,faixas,type Faixa,type BancoReal} from "../provaReal";
import {registros} from "../historico";
import {idsRevisaoHoje} from "../../estado/planoRevisao";
import {lerPlano} from "../ritmo";
import {dominada} from "../../estado/revisao";
import {ehUmaDas13} from "../temas/areas";
import {temFigura} from "../imagens";
import {categoria,categorias,type Categoria} from "../categorias";
import type {Dados, Modo, Questao} from "../tipos";

export const tipos = {todas:"Todas as provas",objetiva:"TEP • Objetivas", discursiva:"TEP • Discursivas", externa:"Residências e concursos",simulado:"Ped Simulados"};
export const estados = {todas:"Todas", novas:"Não respondidas", erradas:"Errei", certas:"Acertei", favoritas:"Favoritas", revisarHoje:"Revisar hoje",incertas:"Chute ou dúvida",dominadas:"Dominadas",notas:"Com anotações",turmaErra:"O que a turma mais erra"};
export const ordens = {mista:"Embaralhar", recente:"Mais recentes", antiga:"Mais antigas", prova:"Ordem do caderno"};
export type Recorte = {
  tipo: keyof typeof tipos; estado: keyof typeof estados; ordem: keyof typeof ordens;
  provas:string[]; temas:string[]; busca:string; imagem:boolean; chave:boolean;
  limite:number; modo:Modo; real?:Faixa; dificuldade?:"alta"|"media"|"baixa"|"";
  /** Só questões com comentário. Campo opcional: filtros salvos antes dele continuam valendo. */
  comentario?:boolean;
  /** Só nas provas que não são do TEP: R4, R1, Revalida, concursos ou título. Sem valor, entram todas. */
  categoria?:Categoria; programa?:Programa;
  /** Junta os Ped Simulados às objetivas do TEP. */
  simulados?:boolean;
  /** Tempo total do simulado, em minutos. Sem valor, o relógio só conta. */
  minutos?:number;
};
/** A questão é do tipo escolhido (ou é um Ped Simulado, quando ele entra junto das objetivas). */
export function doTipo(q:Questao,f:Pick<Recorte,"tipo"|"simulados"|"categoria"|"programa">){
  if(f.tipo==="todas")return true;
  if(f.tipo==="objetiva"&&f.simulados&&q.prova.tipo==="simulado")return true;
  return q.prova.tipo===f.tipo&&(!f.categoria||categoria(q.prova)===f.categoria)&&
    (!f.programa||programasDe(q.prova.id).includes(f.programa));
}
export const padrao: Recorte = {tipo:"objetiva",estado:"novas",ordem:"mista",provas:[],temas:[],busca:"",imagem:false,chave:false,limite:20,modo:"treino"};
export const normalizar = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export const caminho = (q:Questao) => [q.tema,q.subtema].join("/");
export function indexar(questoes:Questao[], dados:Dados, turma?:ReadonlyMap<string,number>|null,banco?:BancoReal|null) {
  const ultima=registros(dados);
  const grupos=equivalencias(questoes);
  const vistos=new Set<string>();
  for(const [id,grupo] of grupos) if(ultima[id]) vistos.add(grupo);
  const fila=idsRevisaoHoje(ultima,lerPlano());
  const favoritas = new Set(dados.favoritas);
  return questoes.map(q=>{
    const t=ultima[q.id], grupo=grupos.get(q.id);
    const acertoTurma=q.gabarito&&q.prova.tipo!=="discursiva"?turma?.get(q.id):undefined;
    const real=banco&&dadosReais(q,banco);
    return {q,faixaReal:real?faixa(real.acerto):undefined,tema:caminho(q),texto:normalizar([q.prova.nome,...(categoria(q.prova)==="r4"?programasDe(q.prova.id).map(id=>programas[id]):[]),q.id,q.tema,q.subtema,q.area,q.enunciado,...(q.alternativas??[])].join(" ")),
      dificuldade:t?.c===false || t?.confianca==="chute" ? "alta" : t?.c===true ? (t.confianca==="duvida"?"media":"baixa") : "",
      acertoTurma,turmaErra:acertoTurma!==undefined,
      todas:true,grupo,novas:!t&&!(grupo&&vistos.has(grupo)),erradas:t?.c===false,certas:t?.c===true,
      revisarHoje:fila.has(q.id),dominadas:dominada(t),incertas:t?.confianca==="chute"||t?.confianca==="duvida",
      favoritas:favoritas.has(q.id),notas:!!dados.notas[q.id]?.trim(),
      comentada:q.prova.tipo==="simulado"||!!(q.comentada||q.comentario||q.correta||q.conceito||q.porAlternativa)};
  });
}
export type Linha = ReturnType<typeof indexar>[number];
function selecionar(base:Linha[], f:Recorte) {
  const termos=normalizar(f.busca).split(/\s+/).filter(Boolean);
  const provas=new Set(f.provas), temas=new Set(f.temas);
  return base.filter(x=>doTipo(x.q,f) && x[f.estado] && (!f.real||x.faixaReal===f.real) && (!f.dificuldade || x.dificuldade===f.dificuldade) &&
    (!provas.size || provas.has(x.q.prova.id)) && (!temas.size || temas.has(x.tema)) &&
    (!f.chave || x.q.gabarito || x.q.provavel) && (!f.imagem || temFigura(x.q)) && (!f.comentario || x.comentada) && termos.every(t=>x.texto.includes(t)));
}

function unicas(lista:Linha[],por?:(l:Linha)=>string){
  const vistos=new Set<string>();
  return lista.filter(l=>{
    if(!l.grupo)return true;
    const chave=por?JSON.stringify([por(l),l.grupo]):l.grupo;
    if(vistos.has(chave))return false;
    vistos.add(chave);
    return true;
  });
}

export function filtrar(base:Linha[],f:Recorte,por?:(l:Linha)=>string){
  const lista=selecionar(base,f);
  return f.estado==="novas"&&(f.tipo==="externa"||f.tipo==="todas")?unicas(lista,por):lista;
}

export function arvoreAssuntos(base:Linha[]) {
  const mapa=new Map<string,Map<string,number>>();
  for(const {q,tema} of base) {
    if(!mapa.has(q.tema)) mapa.set(q.tema,new Map());
    const filhos=mapa.get(q.tema)!;
    filhos.set(tema,(filhos.get(tema)??0)+1);
  }
  const ordem=(a:string,b:string)=>a.localeCompare(b,"pt-BR");
  return [...mapa].sort(([a],[b])=>ordem(a,b)).map(([nome,ramos])=>({
    nome, filhos:[...ramos.keys()].sort(ordem),
    total:[...ramos.values()].reduce((a,b)=>a+b,0),contagens:ramos
  }));
}

// Fisher-Yates semeado do OrtoQuestões. A mesma semente preserva a prévia.
export function montarSessao(filtradas:Linha[],f:Recorte,semente:number) {
  const lista=[...filtradas];
  if(f.ordem==="mista"){
    let estado=semente>>>0 || 1;
    for(let i=lista.length-1;i>0;i--){
      estado^=estado<<13; estado^=estado>>>17; estado^=estado<<5;
      const j=(estado>>>0)%(i+1);
      [lista[i],lista[j]]=[lista[j],lista[i]];
    }
    // Na sessão ampla, alterna revisão ou erro, inédita e demais respondidas.
    if(f.estado==="todas" && !f.busca.trim()){
      const grupos:Linha[][]=[[],[],[]];
      lista.forEach(l=>grupos[l.revisarHoje?0:l.novas?1:2].push(l));
      lista.length=0;
      for(let i=0;i<Math.max(...grupos.map(g=>g.length));i++)
        for(const g of grupos) if(g[i]) lista.push(g[i]);
    }
    // Na mistura livre, garantir variedade mesmo quando uma banca domina o acervo.
    if(f.tipo==="todas"&&f.estado!=="turmaErra"){
      const origens=new Set<string>();
      const inicio:Linha[]=[],resto:Linha[]=[];
      for(const linha of lista){
        const p=linha.q.prova,origem=categoria(p)??p.tipo;
        (origens.has(origem)?resto:inicio).push(linha);
        origens.add(origem);
      }
      lista.splice(0,lista.length,...inicio,...resto);
    }
  }else{
    const provas=new Map(lista.map(x=>x.q.prova.id).map((id,i)=>[id,i]));
    lista.sort(({q:a},{q:b})=>(f.ordem==="prova" ? (provas.get(a.prova.id)!-provas.get(b.prova.id)!) :
      (a.prova.ano-b.prova.ano)*(f.ordem==="antiga"?1:-1)) ||
      a.prova.id.localeCompare(b.prova.id) || a.numero-b.numero);
  }
  // A ordem escolhida desempata as porcentagens iguais.
  if(f.estado==="turmaErra") lista.sort((a,b)=>a.acertoTurma!-b.acertoTurma!);
  return (f.limite ? lista.slice(0,f.limite) : lista).map(x=>x.q.id);
}
export type Salvo={nome:string;f:Recorte};
export const chaveLocal="ped:treinar:filtros:v1";
export const recorteValido=(f:Recorte|null|undefined):f is Recorte=>!!f && typeof f==="object" &&
      Object.hasOwn(tipos,f.tipo)&&Object.hasOwn(ordens,f.ordem)&&Object.hasOwn(estados,f.estado)&&
      ["treino","simulado"].includes(f.modo) && typeof f.busca==="string" &&
      typeof f.imagem==="boolean" && typeof f.chave==="boolean" &&
      (f.real===undefined||f.tipo==="objetiva"&&Object.hasOwn(faixas,f.real)) &&
      (f.dificuldade===undefined||["","alta","media","baixa"].includes(f.dificuldade)) &&
      (f.comentario===undefined||typeof f.comentario==="boolean") &&
      (f.programa===undefined||f.categoria==="r4"&&ehPrograma(f.programa)) &&
      (f.categoria===undefined||f.tipo==="externa"&&Object.hasOwn(categorias,f.categoria)) &&
      (f.simulados===undefined||typeof f.simulados==="boolean") &&
      (f.minutos===undefined||Number.isInteger(f.minutos)&&f.minutos>=0) &&
      Number.isInteger(f.limite)&&f.limite>=0 && [f.temas,f.provas].every(x=>Array.isArray(x)&&x.every(y=>typeof y==="string"));
export function lerSalvos():Salvo[]{
  try{
    const salvos=JSON.parse(localStorage.getItem(chaveLocal)??"[]");
    return salvos.filter((s:Salvo)=>s && typeof s.nome==="string" && recorteValido(s.f)).slice(0,12);
  }catch{return []}
}

/**
 * Contagem ao vivo do painel. Cada grupo de opções é contado com todos os outros filtros valendo e o
 * próprio grupo solto: assim o número ao lado de uma opção diz quantas questões ela traria se fosse marcada.
 */
export function contar(base:Linha[], f:Recorte) {
  const grupo=base.filter(x=>doTipo(x.q,f));
  const total=filtrar(grupo,f).length;
  const porEstado=Object.fromEntries(Object.keys(estados).map(k=>[k,0])) as Record<keyof typeof estados,number>;
  for(const l of filtrar(grupo,{...f,estado:"todas"})) for(const k of Object.keys(estados) as (keyof typeof estados)[]) if(l[k]) porEstado[k]++;
  if(f.tipo==="externa"||f.tipo==="todas")porEstado.novas=filtrar(grupo,{...f,estado:"novas"}).length;
  const porAssunto=new Map<string,number>(), porArea=new Map<string,number>();
  for(const l of filtrar(grupo,{...f,temas:[]},x=>x.tema)){
    porAssunto.set(l.tema,1+(porAssunto.get(l.tema)??0));
  }
  for(const l of filtrar(grupo,{...f,temas:[]},x=>x.q.tema))porArea.set(l.q.tema,1+(porArea.get(l.q.tema)??0));
  const porProva=new Map<string,number>();
  for(const l of filtrar(grupo,{...f,provas:[]},x=>x.q.prova.id)) porProva.set(l.q.prova.id,1+(porProva.get(l.q.prova.id)??0));
  const porDificuldade={alta:0,media:0,baixa:0};
  for(const l of filtrar(grupo,{...f,dificuldade:""})) if(l.dificuldade) porDificuldade[l.dificuldade as "alta"|"media"|"baixa"]++;
  const comentadas=filtrar(grupo,{...f,comentario:true}).length;
  return {total,comentadas,porEstado,porAssunto,porArea,porProva,porDificuldade};
}
export type Contagem=ReturnType<typeof contar>;

/** A área com mais objetivas no acervo entre as áreas com nome próprio (o que não é área, como "Outros temas", fica de fora). */
export function temaMaisCobrado(base:Linha[]) {
  const n=new Map<string,number>();
  for(const {q} of base) if(q.prova.tipo==="objetiva" && ehUmaDas13(q.tema)) n.set(q.tema,1+(n.get(q.tema)??0));
  return [...n].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"pt-BR"))[0]?.[0];
}

export type Atalho={id:"turmaErra"|"erradas"|"revisar"|"ineditas"|"favoritas"|"simulado"|"prova"; titulo:string; dica:string; n:number; recorte:Recorte};
/** Sessões prontas, com quantas questões cada uma tem agora. Saem das objetivas com gabarito e, no que é da pessoa (erros, revisão e favoritas), também dos Ped Simulados. */
export function atalhos(base:Linha[]):Atalho[] {
  const comum:Recorte={...padrao,tipo:"objetiva",chave:true};
  const tema=temaMaisCobrado(base);
  const caminhos=tema?[...new Set(base.filter(l=>l.q.prova.tipo==="objetiva"&&l.q.tema===tema).map(l=>l.tema))]:[];
  const lista:Omit<Atalho,"n">[]=[
    {id:"erradas",titulo:"Só o que errei",dica:"erradas na última resposta",recorte:{...comum,estado:"erradas",simulados:true,limite:20}},
    {id:"revisar",titulo:"Revisar hoje",dica:"no ponto de revisão",recorte:{...comum,chave:false,estado:"revisarHoje",simulados:true,limite:20}},
    {id:"ineditas",titulo:tema?"Inéditas de "+tema:"Inéditas",dica:tema?"o tema mais cobrado":"nunca respondidas",recorte:{...comum,estado:"novas",temas:caminhos,limite:10}},
    {id:"favoritas",titulo:"Minhas favoritas",dica:"as que você guardou",recorte:{...comum,chave:false,estado:"favoritas",simulados:true,limite:20}},
    {id:"simulado",titulo:"Simulado de 30",dica:"gabarito só no fim",recorte:{...comum,estado:"todas",limite:30,modo:"simulado",minutos:60}},
    {id:"prova",titulo:"Treinar como prova",dica:"100 questões em 4 horas, gabarito só no fim",recorte:{...comum,estado:"todas",limite:100,modo:"simulado",minutos:240}}
  ];
  if(base.some(l=>l.turmaErra&&doTipo(l.q,comum))) lista.splice(2,0,{id:"turmaErra",titulo:estados.turmaErra,
    dica:"menos de 50% acertaram de primeira",recorte:{...comum,estado:"turmaErra"}});
  return lista.map(a=>({...a,n:filtrar(base,a.recorte).length}));
}

/** Sem resultado: as menores mudanças que trazem questões de volta, com quantas cada uma traz. No máximo duas. */
export function recuperar(base:Linha[], f:Recorte) {
  const candidatos:{rotulo:string; parcial:Partial<Recorte>}[]=[
    ...(f.busca.trim()?[{rotulo:"Limpar a busca no texto",parcial:{busca:""}}]:[]),
    ...(f.estado!=="todas"?[{rotulo:"Trocar “"+estados[f.estado]+"” por Todas",parcial:{estado:"todas" as const}}]:[]),
    ...(f.temas.length?[{rotulo:"Tirar os assuntos marcados",parcial:{temas:[]}}]:[]),
    ...(f.provas.length?[{rotulo:"Tirar as edições marcadas",parcial:{provas:[]}}]:[]),
    ...(f.real?[{rotulo:"Tirar a dificuldade na prova real",parcial:{real:undefined}}]:[]),
    ...(f.dificuldade?[{rotulo:"Tirar a dificuldade pessoal",parcial:{dificuldade:"" as const}}]:[]),
    ...(f.comentario?[{rotulo:"Tirar “só com comentário”",parcial:{comentario:false}}]:[]),
    ...(f.imagem?[{rotulo:"Tirar “só com imagem”",parcial:{imagem:false}}]:[]),
    ...(f.chave?[{rotulo:"Incluir questões sem gabarito",parcial:{chave:false}}]:[])
  ];
  const saida:{rotulo:string; parcial:Partial<Recorte>; n:number}[]=[];
  for(const c of candidatos){
    const n=filtrar(base,{...f,...c.parcial}).length;
    if(n>0) saida.push({...c,n});
    if(saida.length===2) break;
  }
  return saida;
}

/** Quantos filtros de "Mais filtros" estão fora do padrão do tipo. */
export function avancados(f:Recorte) {
  return f.provas.length+Number(!!f.dificuldade)+Number(f.imagem)+
    Number(!!f.simulados)+Number(f.chave!==(f.tipo==="objetiva"))+Number(f.ordem!=="mista");
}
/** Tira do recorte o que não existe mais no acervo (assunto renomeado, edição retirada). */
export function semInexistentes(base:Linha[], f:Recorte):Recorte {
  const grupo=base.filter(x=>doTipo(x.q,f));
  const temas=new Set(grupo.map(l=>l.tema)), provas=new Set(grupo.map(l=>l.q.prova.id));
  const limpo={...f,temas:f.temas.filter(t=>temas.has(t)),provas:f.provas.filter(p=>provas.has(p))};
  return limpo.temas.length===f.temas.length&&limpo.provas.length===f.provas.length?f:limpo;
}

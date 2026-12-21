import {registros} from "../historico";
import {idsRevisaoHoje} from "../../estado/planoRevisao";
import {lerPlano} from "../ritmo";
import {dominada} from "../../estado/revisao";
import type {Dados, Modo, Questao} from "../tipos";

export const tipos = {objetiva:"TEP • Objetivas", discursiva:"TEP • Discursivas", externa:"Outras provas"};
export const estados = {todas:"Todas", novas:"Não respondidas", erradas:"Errei", certas:"Acertei", favoritas:"Favoritas", revisarHoje:"Revisar hoje",incertas:"Chute ou dúvida",dominadas:"Dominadas",notas:"Com anotações"};
export const ordens = {mista:"Embaralhar", recente:"Mais recentes", antiga:"Mais antigas", prova:"Ordem do caderno"};
export type Recorte = {
  tipo: keyof typeof tipos; estado: keyof typeof estados; ordem: keyof typeof ordens;
  provas:string[]; temas:string[]; busca:string; imagem:boolean; chave:boolean;
  limite:number; modo:Modo; dificuldade?:"alta"|"media"|"baixa"|"";
};
export const padrao: Recorte = {tipo:"objetiva",estado:"novas",ordem:"mista",provas:[],temas:[],busca:"",imagem:false,chave:false,limite:20,modo:"treino"};
export const normalizar = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export const caminho = (q:Questao) => [q.tema,q.subtema].join("/");
export function indexar(questoes:Questao[], dados:Dados) {
  const ultima=registros(dados);
  const fila=idsRevisaoHoje(ultima,lerPlano());
  const favoritas = new Set(dados.favoritas);
  return questoes.map(q=>{
    const t=ultima[q.id];
    return {q,tema:caminho(q),texto:normalizar([q.prova.nome,q.id,q.tema,q.subtema,q.area,q.enunciado,...(q.alternativas??[])].join(" ")),
      dificuldade:t?.c===false || t?.confianca==="chute" ? "alta" : t?.c===true ? (t.confianca==="duvida"?"media":"baixa") : "",
      todas:true,novas:!t,erradas:t?.c===false,certas:t?.c===true,
      revisarHoje:fila.has(q.id),dominadas:dominada(t),incertas:t?.confianca==="chute"||t?.confianca==="duvida",
      favoritas:favoritas.has(q.id),notas:!!dados.notas[q.id]?.trim()};
  });
}
export type Linha = ReturnType<typeof indexar>[number];
export function filtrar(base:Linha[], f:Recorte) {
  const termos=normalizar(f.busca).split(/\s+/).filter(Boolean);
  const provas=new Set(f.provas), temas=new Set(f.temas);
  return base.filter(x=>x.q.prova.tipo===f.tipo && x[f.estado] && (!f.dificuldade || x.dificuldade===f.dificuldade) &&
    (!provas.size || provas.has(x.q.prova.id)) && (!temas.size || temas.has(x.tema)) &&
    (!f.chave || x.q.gabarito) && (!f.imagem || x.q.imagem) && termos.every(t=>x.texto.includes(t)));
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
  }else{
    const provas=new Map(lista.map(x=>x.q.prova.id).map((id,i)=>[id,i]));
    lista.sort(({q:a},{q:b})=>(f.ordem==="prova" ? (provas.get(a.prova.id)!-provas.get(b.prova.id)!) :
      (a.prova.ano-b.prova.ano)*(f.ordem==="antiga"?1:-1)) ||
      a.prova.id.localeCompare(b.prova.id) || a.numero-b.numero);
  }
  return (f.limite ? lista.slice(0,f.limite) : lista).map(x=>x.q.id);
}
export type Salvo={nome:string;f:Recorte};
export const chaveLocal="ped:treinar:filtros:v1";
export function lerSalvos():Salvo[]{
  try{
    const salvos=JSON.parse(localStorage.getItem(chaveLocal)??"[]");
    return salvos.filter(({nome,f}:Salvo)=>typeof nome==="string" && f &&
      Object.hasOwn(tipos,f.tipo)&&Object.hasOwn(ordens,f.ordem)&&Object.hasOwn(estados,f.estado)&&
      ["treino","simulado"].includes(f.modo) && typeof f.busca==="string" &&
      typeof f.imagem==="boolean" && typeof f.chave==="boolean" &&
      (f.dificuldade===undefined||["","alta","media","baixa"].includes(f.dificuldade)) &&
      Number.isInteger(f.limite)&&f.limite>=0 && [f.temas,f.provas].every(x=>Array.isArray(x)&&x.every(y=>typeof y==="string"))
    ).slice(0,12);
  }catch{return []}
}

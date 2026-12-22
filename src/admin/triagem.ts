import {texto} from "./indicadores";
import type {Registro} from "./questoes/servico";

export const estados={aberto:"Novo",visto:"Visto",resolvido:"Resolvido",descartado:"Descartado"};
export type Relato={id:number;aceita_visto?:boolean;questao:string;tipo:string;texto:string;situacao:keyof typeof estados;criado:string;quem:string|null};
export const pendente=(r:Relato)=>r.situacao==="aberto"||r.situacao==="visto";
export function selecionarRelatos(lista:Relato[],estado:string,tipo:string,busca:string,titulo:(id:string)=>string){
  const termos=texto(busca).split(/\s+/);
  return lista.filter(r=>{
    if(estado==="pendentes"?!pendente(r):estado&&estado!==r.situacao)return false;
    if(tipo&&tipo!==r.tipo)return false;
    const linha=texto([r.questao,titulo(r.questao),r.texto,r.quem].join(" "));
    return termos.every(t=>linha.includes(t));
  });
}

const campos:Record<string,string>={enunciado:"Enunciado",alternativas:"Alternativas",gabarito:"Gabarito",area:"Área",tema:"Tema",subtema:"Subtema",imagem:"Imagem",figuras:"Figuras",comentario:"Comentário"};
export function mudancas(atual:Registro,anterior?:Registro){
  const antes:Record<string,unknown>=anterior?.dados??{},depois:Record<string,unknown>=atual.dados??{};
  return [...new Set([...Object.keys(antes),...Object.keys(depois)])]
    .filter(k=>JSON.stringify(antes[k])!==JSON.stringify(depois[k]))
    .map(k=>({campo:campos[k]??k,antes:antes[k],depois:depois[k]}));
}

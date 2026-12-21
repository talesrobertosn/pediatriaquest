import type { Modo, Questao, Tentativa } from "../tipos";
import type { Grifo } from "./Leitura";

export const confiancas = {seguro:"Tenho certeza", duvida:"Tenho dúvida", chute:"Chutei"};
export type Confianca = keyof typeof confiancas;
export type Item = {
  valor?: string;
  riscos?: string[];
  grifos?: Grifo[];
  revisar?: boolean;
  confianca?: Confianca;
  enviada?: boolean;
  tempo?: number;
};
export type Estado = {
  ordens?:Record<string,string>;
  pos:number;
  fim:boolean;
  itens: Record<string,Item>;
  limite:number;
  decorrido:number;
  inicio:number;
  pausada:boolean;
  assinatura:string;
};

export const formatar = (ms:number) => {
  const s = Math.max(0,Math.floor(ms/1000));
  const partes = [Math.floor(s/60)%60,s%60];
  if (s>=3600) partes.unshift(Math.floor(s/3600));
  return partes.map(p=>String(p).padStart(2,"0")).join(":");
};

export function abrir(chave:string, questoes:Questao[], modo:Modo):Estado {
  const assinatura = modo + ":" + questoes.map(q=>q.id).join("|");
  try {
    const v = JSON.parse(localStorage.getItem(chave) || "null") as Estado | null;
    if (v?.assinatura===assinatura && v.itens && questoes[v.pos]) return v;
  } catch { /* Uma gravação interrompida não deve impedir o acesso ao caderno. */ }
  return {pos:0, fim:false, itens:{}, limite:0, decorrido:0, inicio:Date.now(), pausada:false, assinatura};
}

export function pontuar(q:Questao, resposta?:string) {
  return q.prova.tipo!=="discursiva" && q.gabarito && resposta ? resposta===q.gabarito : null;
}

export function confirmar(q:Questao, item:Item, modo:Modo, data:number):Tentativa {
  const resposta = item.valor!.trim();
  return {
    id:q.id, resposta, certa:pontuar(q,resposta), modo, data, segundos:Math.round((item.tempo ?? 0)/1000),
    ...(item.confianca ? {confianca:item.confianca} : {})
  };
}

export function cronometrar(estado:Estado, q:Questao, agora:number):Estado {
  if (estado.fim || estado.pausada) return estado;
  const restante = estado.limite ? estado.limite - estado.decorrido : Infinity;
  const intervalo = Math.max(0, Math.min(agora - estado.inicio, restante));
  const item = estado.itens[q.id] ?? {};
  return {...estado, inicio:agora, decorrido:estado.decorrido + intervalo,
    itens:{...estado.itens,[q.id]:{...item,tempo:(item.tempo ?? 0)+intervalo}}};
}

export function estadoItem(q:Questao,item:Item|undefined,simulado:boolean,fim:boolean) {
  if (!item?.valor?.trim()) return "Em branco";
  if (!item.enviada && !fim) return simulado ? "Respondida" : "Rascunho";
  const ok = pontuar(q,item.valor);
  return ok===null ? "Sem nota" : ok ? "Acerto" : "Erro";
}

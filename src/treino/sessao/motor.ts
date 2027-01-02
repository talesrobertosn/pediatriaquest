import type { Modo, Questao, Tentativa } from "../tipos";
import type { Grifo } from "./Leitura";

export const confiancas = {seguro:"Tenho certeza", duvida:"Tenho dúvida", chute:"Foi um chute"};
export type Confianca = keyof typeof confiancas;
/** Como no Orto: uma das três está sempre marcada, começa em certeza, e nenhuma resposta do treino vai sem ela. */
export const CONFIANCA_PADRAO:Confianca = "seguro";
/** Na discursiva quem corrige é a própria pessoa, comparando com a resposta esperada. */
export type Avaliacao = "certa"|"parcial"|"errada";
export const SEM_TEXTO = "Sem resposta escrita";
export const motivos = {
  conteudo:["Não sabia o assunto","Antes de rever o comentário, explique o conceito em uma frase."],
  confusao:["Confundi duas hipóteses","Compare as duas hipóteses. Qual pista muda a escolha?"],
  leitura:["Interpretei mal o enunciado","Releia o pedido da questão e grife a palavra que mudou o sentido."],
  criterio:["Esqueci um critério","Tente listar os critérios de memória e confira o que faltou."],
  calculo:["Errei a conta","Refaça a conta anotando as unidades em cada etapa."],
  troca:["Troquei a alternativa","Que evidência fez você mudar de ideia?"],
  tempo:["Faltou tempo","Resolva sem relógio e identifique a etapa mais demorada."],
  imagem:["Não reconheci a imagem","Descreva o que vê antes de olhar as alternativas."]
} as const;
export type Item = {
  motivo?: keyof typeof motivos;
  valor?: string;
  riscos?: string[];
  grifos?: Grifo[];
  revisar?: boolean;
  confianca?: Confianca;
  enviada?: boolean;
  tempo?: number;
  avaliacao?: Avaliacao;
  notasItens?: Record<number,Avaliacao>;
};
export type Estado = {
  ordens?:Record<string,string>;
  pos:number;
  fim:boolean;
  recibo?:Pick<Tentativa,"id"|"data"> & {pendentes?:string[]};
  itens: Record<string,Item>;
  limite:number;
  decorrido:number;
  inicio:number;
  pausada:boolean;
  /** Distingue uma pausa seguida de retomada enquanto a outra aba dormia. */
  pausaEm?:number;
  /** Desempata deslocamentos entre abas, inclusive no mesmo milissegundo. */
  posicaoEm?:number;
  /** Último intervalo visível salvo antes de suspender a página. */
  ocultadaEm?:number;
  assinatura:string;
  /** Quando a sessão começou. Sessões guardadas antes deste campo não o têm. */
  criada?:number;
};

export const formatar = (ms:number) => {
  const s = Math.max(0,Math.floor(ms/1000));
  const partes = [Math.floor(s/60)%60,s%60];
  if (s>=3600) partes.unshift(Math.floor(s/3600));
  return partes.map(p=>String(p).padStart(2,"0")).join(":");
};

export function abrir(chave:string, questoes:Questao[], modo:Modo, minutos=0):Estado {
  const assinatura = modo + ":" + questoes.map(q=>q.id).join("|");
  try {
    const v = JSON.parse(localStorage.getItem(chave) || "null") as Estado | null;
    if (v?.assinatura===assinatura && v.itens && questoes[v.pos]) {
      // Uma classificação antiga ou inválida não deve impedir a retomada da resposta.
      for(const item of Object.values(v.itens)){
        if(item && typeof item==="object" && item.motivo!==undefined &&
          (typeof item.motivo!=="string"||!Object.prototype.hasOwnProperty.call(motivos,item.motivo))) delete item.motivo;
      }
      return v;
    }
  } catch { /* Uma gravação interrompida não deve impedir o acesso ao caderno. */ }
  return {pos:0, fim:false, itens:{}, limite:modo==="simulado"?minutos*60000:0, decorrido:0, inicio:Date.now(), pausada:false, assinatura, criada:Date.now()};
}

export const AVISO_PROVAVEL="Resposta provável, pela bibliografia. A banca não publicou gabarito.";
export const chaveDeCorrecao=(q:Questao)=>q.gabarito||q.provavel;

export function juntarNotas(notas:Record<number,Avaliacao>,total:number):Avaliacao|undefined {
  const lista=Array.from({length:total},(_,i)=>notas[i]);
  if(!total||!lista.every(Boolean)) return undefined;
  return lista.every(n=>n===lista[0])?lista[0]:"parcial";
}

export function pontuar(q:Questao, resposta?:string) {
  const chave=chaveDeCorrecao(q);
  return q.prova.tipo!=="discursiva" && chave && resposta ? resposta===chave : null;
}

export const discursiva = (q:Questao) => q.prova.tipo==="discursiva";
/** Discursiva com a resposta esperada publicada: dá para comparar e se avaliar. */
export const autoavaliavel = (q:Questao) => discursiva(q) && !!q.comentada;
export function certaDoItem(q:Questao, item?:Item):boolean|null {
  if (discursiva(q)) return item?.avaliacao ? item.avaliacao!=="errada" : null;
  return pontuar(q,item?.valor);
}

/** No simulado a confiança não é perguntada, então não é gravada; no treino ela vai sempre. */
export function confirmar(q:Questao, item:Item, modo:Modo, data:number):Tentativa {
  const resposta = item.valor?.trim() || SEM_TEXTO;
  const confianca = item.avaliacao ? item.avaliacao==="parcial" ? "duvida" : "seguro"
    : item.confianca ?? (modo==="treino" ? CONFIANCA_PADRAO : undefined);
  return {
    id:q.id, resposta, certa:certaDoItem(q,item), modo, data, segundos:Math.round((item.tempo ?? 0)/1000),
    ...(confianca ? {confianca} : {})
  };
}

/** A pausa congela o saldo. Na volta da suspensão, use o instante atual, sem esperar o próximo pulso. */
export function duracaoSessao(estado:Estado,agora:number){
  const intervalo=estado.pausada||estado.fim?0:Math.max(0,agora-estado.inicio);
  return estado.decorrido+intervalo;
}

export function prazoEsgotado(estado:Estado,agora:number){
  return !!estado.limite&&duracaoSessao(estado,agora)>=estado.limite;
}

/** O tempo depois do prazo já foi excluído do relógio e não pode ser descontado outra vez. */
export function tempoOculto(estado:Estado,desde:number,agora:number){
  if(estado.pausada||estado.fim)return 0;
  const prazo=estado.limite?estado.inicio+estado.limite-estado.decorrido:Infinity;
  return Math.max(0,Math.min(agora,prazo)-Math.max(desde,estado.inicio));
}

/** `oculto`: quanto tempo a aba ficou escondida desde a última marca. O relógio da sessão corre; o da questão não. */
export function cronometrar(estado:Estado, q:Pick<Questao,"id">, agora:number, oculto=0):Estado {
  if (estado.fim || estado.pausada) return estado;
  const restante = estado.limite ? estado.limite - estado.decorrido : Infinity;
  const intervalo = Math.max(0, Math.min(agora - estado.inicio, restante));
  const item = estado.itens[q.id] ?? {};
  return {...estado, inicio:agora, decorrido:estado.decorrido + intervalo,
    itens:{...estado.itens,[q.id]:{...item,tempo:(item.tempo ?? 0)+Math.max(0,intervalo-oculto)}}};
}

export function estadoItem(q:Questao,item:Item|undefined,simulado:boolean,fim:boolean) {
  if (item?.avaliacao) return item.avaliacao==="errada" ? "Erro" : "Acerto";
  if (!item?.valor?.trim() && !(item?.enviada && discursiva(q))) return "Em branco";
  if (!item.enviada && !fim) return simulado ? "Respondida" : "Rascunho";
  const ok = pontuar(q,item.valor);
  return ok===null ? "Sem nota" : ok ? "Acerto" : "Erro";
}

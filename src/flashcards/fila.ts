import {chaveDoDia,somarDias} from "../util/dia";
import {situacao} from "./agenda";
import type {Progresso} from "./progresso";
import type {ItemIndice} from "./tipos";

/** A fila de hoje, sem React. Os limites diários valem para o dia inteiro, somando todos os baralhos. */
export type Fila = {
  aprender: string[]; revisar: string[]; novos: string[];
  /** O que existe mas ficou para depois por causa do limite do dia. */
  novosAlem: number; revisoesAlem: number;
};
export type Contagem = { novos: number; aprender: number; revisar: number };

/** Passado este tempo, o cartão errado volta antes dos outros. Antes disso, só quando não há mais nada na fila. */
export const VOLTA_DO_ERRO = 10 * 60 * 1000;

export function saldoDoDia(p: Progresso, agora = Date.now()) {
  const hoje = chaveDoDia(agora);
  let novos = 0, revisoes = 0;
  for (const { r } of Object.values(p.cartoes)) {
    if (!r) continue;
    if (chaveDoDia(r.primeiraEm) === hoje) novos++;
    if (r.revisadoEm !== undefined && chaveDoDia(r.revisadoEm) === hoje) revisoes++;
  }
  return { novosFeitos: novos, revisoesFeitas: revisoes, novos: Math.max(0, p.limites.novos - novos), revisoes: Math.max(0, p.limites.revisoes - revisoes) };
}

export function montarFila(ids: string[], p: Progresso, agora = Date.now(), saldo = saldoDoDia(p, agora), adiantar=false): Fila {
  const antecipados=adiantar ? new Set(deAmanha(ids,p,agora)) : null;
  const aprender: string[] = [], revisar: string[] = [], novos: string[] = [];
  for (const id of ids) {
    const f = p.cartoes[id];
    if (f?.suspenso) continue;
    const s = situacao(f?.r, agora);
    if (s === "novo" && !adiantar) novos.push(id);
    else if (s === "aprender") aprender.push(id);
    else if (antecipados ? antecipados.has(id) : s === "revisar") revisar.push(id);
  }
  aprender.sort((a, b) => p.cartoes[a].r!.q - p.cartoes[b].r!.q);
  revisar.sort((a, b) => p.cartoes[a].r!.proximaRevisao! - p.cartoes[b].r!.proximaRevisao!);
  return {
    aprender, revisar: revisar.slice(0, saldo.revisoes), novos: novos.slice(0, saldo.novos),
    novosAlem: Math.max(0, novos.length - saldo.novos), revisoesAlem: Math.max(0, revisar.length - saldo.revisoes),
  };
}
export const contar = (f: Fila): Contagem => ({ novos: f.novos.length, aprender: f.aprender.length, revisar: f.revisar.length });

/** Os atalhos do cronograma dividem a mesma cota. Um cartão compartilhado entra só no primeiro baralho. */
export function sugestoesDoDia(baralhos:ItemIndice[],p:Progresso,agora=Date.now()){
  const origem=new Map<string,ItemIndice>();
  for(const baralho of baralhos){
    for(const id of baralho.ids)if(!origem.has(id))origem.set(id,baralho);
  }
  const fila=montarFila([...origem.keys()],p,agora);
  const grupos=new Map<string,{baralho:ItemIndice;rever:number;novos:number}>();
  function incluir(id:string,tipo:"rever"|"novos"){
    const baralho=origem.get(id)!;
    const grupo=grupos.get(baralho.caminho)??{baralho,rever:0,novos:0};
    grupo[tipo]++;
    grupos.set(baralho.caminho,grupo);
  }
  for(const id of fila.revisar)incluir(id,"rever");
  for(const id of fila.aprender)incluir(id,"rever");
  for(const id of fila.novos)incluir(id,"novos");
  return [...grupos.values()].slice(0,4);
}

/** Revisões vencidas antes das novidades, como no Orto; o que errou volta em dez minutos ou no fim da fila. */
export function proximo(f: Fila, p: Progresso, agora = Date.now()): string | null {
  const errado = f.aprender[0];
  if (errado && p.cartoes[errado].r!.q <= agora - VOLTA_DO_ERRO) return errado;
  return f.revisar[0] ?? f.novos[0] ?? errado ?? null;
}

/** Quando volta o próximo cartão deste grupo (null: nada marcado). */
export function proximaData(ids: string[], p: Progresso, agora = Date.now()): number | null {
  let menor: number | null = null;
  for (const id of ids) {
    const f = p.cartoes[id];
    if (f?.suspenso || !f?.r || situacao(f.r, agora) !== "espera") continue;
    if (menor === null || f.r.proximaRevisao! < menor) menor = f.r.proximaRevisao!;
  }
  return menor;
}

export type Area = { nome: string; caminho: string; baralhos: ItemIndice[] };
export function porArea(baralhos: ItemIndice[]): Area[] {
  const areas = new Map<string, Area>();
  for (const b of baralhos) {
    const a = areas.get(b.area) ?? { nome: b.area, caminho: b.caminho.split("/")[0], baralhos: [] };
    a.baralhos.push(b);
    areas.set(b.area, a);
  }
  const ordem = (a: string, b: string) => a.localeCompare(b, "pt-BR");
  return [...areas.values()].sort((a, b) => ordem(a.nome, b.nome)).map(a => ({ ...a, baralhos: a.baralhos.sort((x, y) => ordem(x.subtema, y.subtema)) }));
}
/** Os baralhos de um endereço: tudo, uma área ("respiratorio") ou um subtema ("respiratorio/asma"), do mais cobrado ao menos. */
export const noRecorte = (baralhos: ItemIndice[], caminho: string) => baralhos
  .filter(b => !caminho || b.caminho === caminho || b.caminho.startsWith(caminho + "/"))
  .sort((a, b) => b.cobrado - a.cobrado || a.caminho.localeCompare(b.caminho));

/** Vencimentos reais, antes do limite. Hoje inclui atrasados e erros ainda em aprendizado. */
export function quinzena(ids:string[],p:Progresso,agora=Date.now()){
  const hoje=chaveDoDia(agora);
  const dias=Array.from({length:14},(_,i)=>({data:somarDias(hoje,i),quantidade:0}));
  const porDia=new Map(dias.map(d=>[d.data,d]));
  for(const id of ids){
    const f=p.cartoes[id];
    if(!f?.r||f.suspenso)continue;
    const s=situacao(f.r,agora);
    if(s==="dominado")continue;
    const dia=s==="espera"?porDia.get(chaveDoDia(f.r.proximaRevisao!)):dias[0];
    if(dia)dia.quantidade++;
  }
  return dias;
}

/** Não antecipar de novo uma resposta dada hoje, mesmo que tenha intervalo de um dia. */
export function deAmanha(ids:string[],p:Progresso,agora=Date.now()){
  const hoje=chaveDoDia(agora), amanha=somarDias(hoje,1);
  return ids.filter(id=>{
    const f=p.cartoes[id],r=f?.r;
    return !f?.suspenso && r && situacao(r,agora)==="espera" && chaveDoDia(r.q)<hoje && chaveDoDia(r.proximaRevisao!)===amanha;
  });
}

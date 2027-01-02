// O que o Cronograma guarda além do plano base: opções, marcas de cada dia, reservas de dias adiantados e as sessões
// abertas pelo próprio cronograma. Uma estrutura só, com versão, em ped:cronograma:v2. O plano base (data, tempo,
// folgas e limites) continua em ped:ritmo:v1, no formato de sempre, porque o resto do site lê essa chave.
// exportarCronograma e importarCronograma juntam os dois num objeto único, pronto para a sincronização da conta.
import {gravarCopia,ReversaoIncompleta} from "../gravarCopia";
import {gavetaDoModelo} from "../modelo/gaveta";
import {gravar,ler} from "../historico";
import {chaveRitmo,dataValida,type Plano} from "../ritmo";
import {validarRitmo,type RitmoSalvo} from "../backupRitmo";

export const chaveEstado="ped:cronograma:v2";
export const chaveAntiga="ped:cronograma:v1";
export const QTD_LEVE_PADRAO=15;
export const quantidadesLeves=[5,10,15,20];

export type Opcoes={
  /** Dias da semana (0 = domingo) de plantão: dia leve, com poucas questões. A folga prevalece. */
  diasLeves:number[];
  qtdLeve:number;
  /** Segundas-feiras ("AAAA-MM-DD") das semanas difíceis: só o dia mínimo. */
  semanasDificeis:string[];
  /** Dia da semana em que o dia abre pelos erros anteriores. A meta não muda. */
  diaErros:number|null;
  /** Outra prova antes do TEP: só um marco no caminho. */
  provaExtra:{nome:string;data:string}|null;
  /** Tema que abre a fila de questões novas. */
  comecarPor:string|null;
  /** Temas já dominados: entram só com o que mais cai; o resto vai para o fim da fila. */
  dominadas:string[];
};
/** A meta de um dia como foi mostrada: total de questões, novas e quanto do crédito de dias anteriores ela descontou. */
export type MetaDia={total:number;novas:number;desconto:number};
export type Marca={leitura?:boolean;mini?:"iniciado"|"concluido";meta?:MetaDia;extra?:number};
/** Questões de um dia futuro que a pessoa começou antes: ficam presas àquele dia. */
export type Reserva={em:number;ids:string[]};
export type TipoSessao="dia"|"curto"|"adiantar"|"extra"|"mini"|"erros"|"tema"|"diagnostico"|"final";
/** Uma sessão aberta pelo cronograma: `dia` é quando abriu e `alvo`, o dia do plano a que as questões pertencem. */
export type SessaoPlano={chave:string;tipo:TipoSessao;dia:string;alvo:string;n:number;inicio:number;ids?:string[]};
export type Estado={
  v:2;inicio?:string;vista?:"semana"|"mes";tour?:boolean;
  opcoes:Opcoes;marcas:Record<string,Marca>;reservas:Record<string,Reserva>;sessoes:SessaoPlano[];
  /** A meta de novas por dia quando o plano foi montado ou ajustado: referência do teto de recuperação. */
  planejada?:{em:string;novas:number};
  diagnostico?:{em:string;ids:string[]};
  atualizadoEm:number;
};

const ehDia=(d:unknown):d is string=>dataValida(d);
const semana=(l:unknown)=>[...new Set(Array.isArray(l)?l.filter((d):d is number=>Number.isInteger(d)&&d>=0&&d<=6):[])].sort();
const inteiro=(n:unknown,min=0,max=100000)=>typeof n==="number"&&Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):min;
const objeto=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const textos=(l:unknown,max=400)=>[...new Set(Array.isArray(l)?l.filter((s):s is string=>typeof s==="string"&&s.length>0&&s.length<=120):[])].slice(0,max);

export function normalizarOpcoes(o?:unknown):Opcoes{
  const v=objeto(o),extra=objeto(v.provaExtra);
  const nome=typeof extra.nome==="string"?extra.nome.replace(/[<>]/g,"").replace(/\s+/g," ").trim().slice(0,30):"";
  return {
    diasLeves:semana(v.diasLeves),
    qtdLeve:quantidadesLeves.includes(v.qtdLeve as number)?v.qtdLeve as number:QTD_LEVE_PADRAO,
    semanasDificeis:textos(v.semanasDificeis,60).filter(ehDia).sort(),
    diaErros:Number.isInteger(v.diaErros)&&(v.diaErros as number)>=0&&(v.diaErros as number)<=6?v.diaErros as number:null,
    provaExtra:nome.length>=2&&ehDia(extra.data)?{nome,data:extra.data}:null,
    comecarPor:typeof v.comecarPor==="string"&&v.comecarPor?v.comecarPor.slice(0,120):null,
    dominadas:textos(v.dominadas,40)
  };
}

const tipos:TipoSessao[]=["dia","curto","adiantar","extra","mini","erros","tema","diagnostico","final"];
/** Aceita qualquer coisa que veio do armazenamento (ou de outro aparelho) e devolve um estado válido, sem inventar dado. */
export function normalizarEstado(bruto:unknown):Estado{
  const v=objeto(bruto);
  const marcas:Record<string,Marca>={};
  for(const [dia,m] of Object.entries(objeto(v.marcas))){
    if(!ehDia(dia)) continue;
    const o=objeto(m),meta=objeto(o.meta),marca:Marca={};
    if(o.leitura===true) marca.leitura=true;
    if(o.mini==="iniciado"||o.mini==="concluido") marca.mini=o.mini;
    if(o.meta) marca.meta={total:inteiro(meta.total),novas:inteiro(meta.novas),desconto:inteiro(meta.desconto)};
    if(typeof o.extra==="number"&&o.extra>0) marca.extra=inteiro(o.extra,0,500);
    if(Object.keys(marca).length) marcas[dia]=marca;
  }
  const reservas:Record<string,Reserva>={};
  for(const [dia,r] of Object.entries(objeto(v.reservas))){
    const o=objeto(r),ids=textos(o.ids);
    if(ehDia(dia)&&ids.length&&typeof o.em==="number"&&Number.isFinite(o.em)) reservas[dia]={em:o.em,ids};
  }
  const sessoes=(Array.isArray(v.sessoes)?v.sessoes:[]).map(objeto).filter(s=>typeof s.chave==="string"&&tipos.includes(s.tipo as TipoSessao)&&ehDia(s.dia))
    .map(s=>({chave:s.chave as string,tipo:s.tipo as TipoSessao,dia:s.dia as string,alvo:ehDia(s.alvo)?s.alvo:s.dia as string,n:inteiro(s.n),
      inicio:typeof s.inicio==="number"?s.inicio:0,...(Array.isArray(s.ids)?{ids:textos(s.ids)}:{})})).slice(0,40);
  const planejada=objeto(v.planejada),diagnostico=objeto(v.diagnostico);
  return {
    v:2,
    ...(ehDia(v.inicio)?{inicio:v.inicio}:{}),
    ...(v.vista==="mes"||v.vista==="semana"?{vista:v.vista}:{}),
    ...(v.tour===true?{tour:true}:{}),
    opcoes:normalizarOpcoes(v.opcoes),marcas,reservas,sessoes,
    ...(ehDia(planejada.em)&&typeof planejada.novas==="number"?{planejada:{em:planejada.em,novas:inteiro(planejada.novas,0,500)}}:{}),
    ...(ehDia(diagnostico.em)?{diagnostico:{em:diagnostico.em,ids:textos(diagnostico.ids,60)}}:{}),
    atualizadoEm:typeof v.atualizadoEm==="number"&&Number.isFinite(v.atualizadoEm)?v.atualizadoEm:0
  };
}

/** Formato anterior (ped:cronograma:v1): {inicio, vista, tour, leitura: "AAAA-MM-DD"}. Nada se perde na passagem. */
export function migrarV1(antigo:unknown):Estado{
  const v=objeto(antigo);
  return normalizarEstado({inicio:v.inicio,vista:v.vista,tour:v.tour,marcas:ehDia(v.leitura)?{[v.leitura]:{leitura:true}}:{}});
}

/** Lê o estado; na primeira vez depois da atualização, converte o formato antigo e grava o novo (o antigo fica onde está). */
export function lerEstado():Estado{
  const novo=ler<unknown>(chaveEstado,null);
  if(novo) return normalizarEstado(novo);
  const antigo=ler<unknown>(chaveAntiga,null);
  if(!antigo) return normalizarEstado(null);
  const migrado=migrarV1(antigo);
  gravar(chaveEstado,migrado);
  return migrado;
}

const JANELA=45;
/** Tira o que já não entra em conta nenhuma: marcas e reservas com mais de 45 dias e sessões além das 40 mais recentes. */
export function podar(e:Estado,hoje:string):Estado{
  const corte=new Date(Date.parse(hoje+"T00:00:00Z")-JANELA*86400000).toISOString().slice(0,10);
  const novos=<T,>(o:Record<string,T>)=>Object.fromEntries(Object.entries(o).filter(([d])=>d>=corte));
  return {...e,marcas:novos(e.marcas),reservas:novos(e.reservas),sessoes:e.sessoes.slice(0,40),
    opcoes:{...e.opcoes,semanasDificeis:e.opcoes.semanasDificeis.filter(d=>d>=corte)}};
}
export function gravarEstado(e:Estado,hoje:string,agora=Date.now(),plano?:Plano){
  const novo=podar({...e,atualizadoEm:Math.max(agora,e.atualizadoEm+1)},hoje);
  if(!plano) return gravar(chaveEstado,novo)?novo:null;
  // O modelo só escreve na memória. No perfil local, desfazer o ritmo se a segunda gravação falhar.
  const lote=new Map<string,unknown>([[chaveRitmo,plano],[chaveEstado,novo]]);
  const modelo=gavetaDoModelo(chaveRitmo);
  if(modelo){
    for(const [k,v] of lote) modelo.set(k,v);
    return novo;
  }
  try{return gravarCopia(lote)?novo:null}
  catch(e){
    if(e instanceof ReversaoIncompleta) return null;
    throw e;
  }
}

/**
 * O cronograma inteiro num objeto só, para a conta levar de um aparelho a outro: o plano base como está salvo, o começo,
 * as opções, as marcas diárias, as reservas e a meta planejada. Ficam de fora a vista do calendário, o aviso de primeira
 * visita e as sessões, que só fazem sentido no aparelho onde nasceram.
 */
export type Exportado={formato:"ped-cronograma";v:2;atualizadoEm:number;plano:RitmoSalvo|null;inicio?:string;
  opcoes:Opcoes;marcas:Record<string,Marca>;reservas:Record<string,Reserva>;planejada?:{em:string;novas:number};diagnostico?:{em:string;ids:string[]}};
export function exportarCronograma():Exportado{
  const e=lerEstado();
  let plano:RitmoSalvo|null=null;
  try{plano=validarRitmo(ler<unknown>(chaveRitmo,null)??undefined)??null}catch{plano=null}
  return {formato:"ped-cronograma",v:2,atualizadoEm:e.atualizadoEm,plano,...(e.inicio?{inicio:e.inicio}:{}),opcoes:e.opcoes,marcas:e.marcas,reservas:e.reservas,
    ...(e.planejada?{planejada:e.planejada}:{}),...(e.diagnostico?{diagnostico:e.diagnostico}:{})};
}
export type ResultadoImportacao="ok"|"antigo"|"invalido"|"falha";
/**
 * Recebe um cronograma exportado. Recusa o que não é do formato e o que é mais antigo (ou igual) ao que já está
 * neste aparelho, a não ser com `forcar`. O que é só do aparelho (vista, aviso visto, sessões) é preservado.
 */
export function importarCronograma(valor:unknown,hoje:string,forcar=false):ResultadoImportacao{
  const v=objeto(valor);
  if(v.formato!=="ped-cronograma"||v.v!==2||typeof v.atualizadoEm!=="number"||!Number.isFinite(v.atualizadoEm)) return "invalido";
  let plano:RitmoSalvo|undefined;
  try{plano=v.plano===null||v.plano===undefined?undefined:validarRitmo(v.plano)}catch{return "invalido"}
  const local=lerEstado();
  if(!forcar && v.atualizadoEm<=local.atualizadoEm) return "antigo";
  const recebido=normalizarEstado(v);
  const unido:Estado=podar({...recebido,...(local.vista?{vista:local.vista}:{}),...(local.tour?{tour:true}:{}),sessoes:local.sessoes,atualizadoEm:v.atualizadoEm},hoje);
  try{
    if(plano) {if(!gravar(chaveRitmo,plano)) return "falha"}
    else localStorage.removeItem(chaveRitmo);
  }catch{return "falha"}
  return gravar(chaveEstado,unido)?"ok":"falha";
}

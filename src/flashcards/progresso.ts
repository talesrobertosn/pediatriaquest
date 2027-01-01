import {useMemo,useSyncExternalStore} from "react";
import {chaveDados,gravar,vigiarConta,contaDoEstudo} from "../treino/historico";
import {responder,type Nota,type Registro} from "./agenda";

/**
 * O progresso dos flashcards. Mora no aparelho, ao lado do treino e com o mesmo dono: a chave acompanha chaveDados
 * (visitante ou conta). A cópia da conta leva este objeto no campo "flashcards" de ped_progresso.dados
 * (src/treino/sincronia.ts e src/treino/Nuvem.tsx).
 * Entre aparelhos, vale a mudança mais recente de cada cartão; a agenda e as marcas têm datas separadas, para marcar
 * um cartão num aparelho não apagar a resposta dada no outro.
 */
export type Ficha = {
  /** Sem registro, o cartão é novo (ou voltou a ser, ao desfazer a primeira resposta). */
  r?: Registro;
  /** Quando a agenda mudou. */
  em: number;
  suspenso?: true; marcado?: true;
  /** Quando as marcas mudaram. */
  marcasEm?: number;
};
export type Limites = { novos: number; revisoes: number; em: number };
export type Progresso = { versao: 1; cartoes: Record<string, Ficha>; limites: Limites };

export const LIMITES_PADRAO: Limites = { novos: 20, revisoes: 200, em: 0 };
export const LIMITE_MAXIMO = 999;
export const vazio = (): Progresso => ({ versao: 1, cartoes: {}, limites: LIMITES_PADRAO });
const temAlgo = (p: Progresso) => p.limites.em > 0 || Object.keys(p.cartoes).length > 0;

const ORIGINAL = "ped:estudo:v1", CHAVE = "ped:flashcards:v1", EVENTO = "ped:flashcards";
export const chaveFlashcards = () => CHAVE + chaveDados.slice(ORIGINAL.length);
/** O hífen é obrigatório: assim nenhum id coincide com nome interno de objeto. */
export const ID_CARTAO = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;

function exigir(ok: unknown): asserts ok { if (!ok) throw Error("Progresso dos flashcards inválido."); }
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const instante = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 8640000000000000;
const contagem = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 1e6;

function validarRegistro(v: unknown): Registro {
  exigir(objeto(v));
  const { c, q, sequencia, confianca, proximaRevisao, tentativas, acertos, erros, primeiraEm, revisadoEm } = v;
  exigir(typeof c === "boolean" && instante(q) && instante(primeiraEm) && (proximaRevisao === null || instante(proximaRevisao)));
  exigir(contagem(sequencia) && contagem(tentativas) && contagem(acertos) && contagem(erros));
  exigir(confianca === "seguro" || confianca === "duvida" || confianca === "chute");
  exigir(revisadoEm === undefined || instante(revisadoEm));
  return { c, q, sequencia, confianca, proximaRevisao, tentativas, acertos, erros, primeiraEm, ...(revisadoEm !== undefined ? { revisadoEm } : {}) };
}
/** Confere e devolve sempre com os campos na mesma ordem: o banco reordena o JSON, e a comparação é por texto. */
export function validar(v: unknown): Progresso {
  exigir(objeto(v) && v.versao === 1 && objeto(v.cartoes) && objeto(v.limites));
  const ids = Object.keys(v.cartoes).sort();
  exigir(ids.length <= 50000);
  const cartoes: Progresso["cartoes"] = {};
  for (const id of ids) {
    const f = v.cartoes[id];
    exigir(id.length <= 120 && ID_CARTAO.test(id) && objeto(f) && instante(f.em) && (f.marcasEm === undefined || instante(f.marcasEm)));
    cartoes[id] = {
      ...(f.r !== undefined ? { r: validarRegistro(f.r) } : {}), em: f.em,
      ...(f.suspenso === true ? { suspenso: true as const } : {}), ...(f.marcado === true ? { marcado: true as const } : {}),
      ...(f.marcasEm !== undefined ? { marcasEm: f.marcasEm } : {}),
    };
  }
  const { novos, revisoes, em } = v.limites;
  exigir(contagem(novos) && contagem(revisoes) && novos <= LIMITE_MAXIMO * 10 && revisoes <= LIMITE_MAXIMO * 10 && instante(em));
  return { versao: 1, cartoes, limites: { novos, revisoes, em } };
}
const texto = (p: Progresso) => JSON.stringify(validar(p));

/** O mais recente; no empate, uma escolha que não depende da ordem, para os dois aparelhos chegarem ao mesmo resultado. */
function maisNovo<T>(a: T, b: T, em: (v: T) => number): T {
  if (em(a) !== em(b)) return em(a) > em(b) ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}
export function unir(a: Progresso, b: Progresso): Progresso {
  const cartoes: Progresso["cartoes"] = { ...a.cartoes };
  for (const [id, f] of Object.entries(b.cartoes)) {
    const outra = cartoes[id];
    if (!outra) { cartoes[id] = f; continue; }
    const agenda = maisNovo({ r: outra.r, em: outra.em }, { r: f.r, em: f.em }, x => x.em);
    const marcas = maisNovo(soMarcas(outra), soMarcas(f), x => x.marcasEm ?? 0);
    cartoes[id] = { ...agenda, ...marcas };
  }
  return validar({ versao: 1, cartoes, limites: maisNovo(a.limites, b.limites, x => x.em) });
}
const soMarcas = ({ suspenso, marcado, marcasEm }: Ficha) => ({ suspenso, marcado, marcasEm });

/**
 * O que a sincronização precisa saber: a união e quais lados mudam. Uma cópia remota que este site não entende devolve
 * null e fica como está, sem travar a sincronização das respostas de questões.
 */
export function compararComConta(remoto: unknown, local = lerProgresso()) {
  try {
    const conta = remoto === undefined ? vazio() : validar(remoto);
    const unido = unir(conta, local);
    return { unido, mudaLocal: texto(unido) !== texto(local), mudaConta: texto(unido) !== texto(conta) };
  } catch { return null; }
}

// ── No aparelho ──
let memoria: { chave: string; bruto: string | null; valor: Progresso } | undefined;
function bruto(): string | null { try { return localStorage.getItem(chaveFlashcards()); } catch { return null; } }
function interpretar(valor: string | null): Progresso {
  if (valor === null) return vazio();
  try { return validar(JSON.parse(valor)); } catch { return vazio(); }
}
export function lerProgresso(): Progresso {
  const chave = chaveFlashcards(), atual = bruto();
  if (memoria?.chave !== chave || memoria.bruto !== atual) memoria = { chave, bruto: atual, valor: interpretar(atual) };
  return memoria.valor;
}
/** `quem`: mudança do aluno, que precisa ir para a conta, ou cópia que acabou de vir dela. */
export function avisarFlashcards(quem: "aluno" | "conta" = "aluno"){
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENTO, { detail: quem }));
}
export function gravarProgresso(p: Progresso, quem: "aluno" | "conta" = "aluno"): boolean {
  if (!gravar(chaveFlashcards(), p)) return false;
  avisarFlashcards(quem);
  return true;
}
export function aoMudarFlashcards(cb: () => void) {
  const ouvir = (e: Event) => { if ((e as CustomEvent).detail === "aluno") cb(); };
  window.addEventListener(EVENTO, ouvir);
  return () => window.removeEventListener(EVENTO, ouvir);
}
/** A cópia manual não pode confundir uma falha de leitura com progresso vazio. */
export function lerParaCopia(){
  const valor=localStorage.getItem(chaveFlashcards());
  return valor===null?vazio():validar(JSON.parse(valor));
}
/** Nada quando o aluno ainda não usou os flashcards. */
export const exportarFlashcards = (p=lerProgresso()) => temAlgo(p) ? p : undefined;
export function unirNoAparelho(recebido: unknown, quem: "aluno" | "conta" = "aluno") {
  try { return gravarProgresso(unir(lerProgresso(), validar(recebido)), quem); } catch { return false; }
}

/** Toda mudança parte do que está gravado agora: outra aba pode ter respondido no meio. */
function mudarFicha(id: string, mudar: (f: Ficha | undefined) => Ficha) {
  const p = lerProgresso();
  return gravarProgresso({ ...p, cartoes: { ...p.cartoes, [id]: mudar(p.cartoes[id]) } });
}
const depois = (anterior: number | undefined, agora: number) => Math.max(agora, (anterior ?? 0) + 1);

export const responderCartao = (id: string, nota: Nota, agora = Date.now()) =>
  mudarFicha(id, f => ({ ...f, r: responder(f?.r, nota, agora), em: depois(f?.em, agora) }));
export const marcarCartao = (id: string, marcas: { suspenso?: boolean; marcado?: boolean }, agora = Date.now()) =>
  mudarFicha(id, f => {
    const { suspenso = !!f?.suspenso, marcado = !!f?.marcado } = marcas;
    return { ...(f?.r ? { r: f.r } : {}), em: f?.em ?? 0, ...(suspenso ? { suspenso } : {}), ...(marcado ? { marcado } : {}), marcasEm: depois(f?.marcasEm, agora) } as Ficha;
  });
/** Desfazer é uma mudança nova com o conteúdo antigo: assim também vence nos outros aparelhos. */
export const desfazerResposta = (id: string, registro: Registro | undefined, agora = Date.now()) =>
  mudarFicha(id, f => { const { r: _, ...resto } = f ?? { em: 0 }; return { ...resto, ...(registro ? { r: registro } : {}), em: depois(f?.em, agora) }; });
export function mudarLimites(novos: number, revisoes: number, agora = Date.now()) {
  const p = lerProgresso();
  const aparar = (n: number) => Math.min(LIMITE_MAXIMO, Math.max(0, Math.round(n) || 0));
  return gravarProgresso({ ...p, limites: { novos: aparar(novos), revisoes: aparar(revisoes), em: depois(p.limites.em, agora) } });
}

function assinar(cb: () => void) {
  window.addEventListener(EVENTO, cb);
  window.addEventListener("storage", cb); // outra aba e troca de conta (selecionarEstudo)
  return () => { window.removeEventListener(EVENTO, cb); window.removeEventListener("storage", cb); };
}
export const useProgresso = () => useSyncExternalStore(assinar, lerProgresso);

/** O que foi estudado sem login neste aparelho e ainda não está na conta aberta. Só entra na conta se a pessoa quiser. */
export function useEstudoSemLogin(progresso: Progresso) {
  return useMemo(() => {
    if (!contaDoEstudo()) return null;
    // O mesmo lugar que o treino usa para quem não entrou (historico.ts): ":visitante" só depois que a chave antiga ganhou dono.
    const chave = CHAVE + (localStorage.getItem("ped:estudo:dono:v1") ? ":visitante" : "");
    if (chave === chaveFlashcards()) return null;
    const guardado = interpretar(localStorage.getItem(chave));
    if (!Object.keys(guardado.cartoes).length || texto(unir(progresso, guardado)) === texto(progresso)) return null;
    const vigente = vigiarConta();
    return { cartoes: Object.keys(guardado.cartoes).length, trazer: () => vigente() && unirNoAparelho(guardado) };
  }, [progresso]);
}

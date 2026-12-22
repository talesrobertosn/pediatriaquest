import type { Questao, Tentativa } from "../tipos";
import type { Estado } from "./motor";
import { temFigura } from "../imagens";

// Mesmo mapa do Orto: CADB significa que o botão A representa a letra C da banca.
const LETRAS = "ABCDE";
/** Gerador determinístico (mulberry32): a mesma semente dá a mesma ordem. */
function gerador(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashTexto(texto: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

function misturar(n: number, semente: number): string {
  const lista = [...LETRAS.slice(0, n)]
  const aleatorio = gerador(semente)
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1))
    ;[lista[i], lista[j]] = [lista[j], lista[i]]
  }
  return lista.join('')
}

/** Letra nova (a que a tela mostra) de uma letra original. */
export function letraExibida(ordem: string | null | undefined, original: string): string {
  if (!ordem) return original
  const i = ordem.indexOf(original)
  return i < 0 ? original : LETRAS[i]
}

/** Letra original (a que é guardada) de uma letra que a tela mostra. */
export function letraGuardada(ordem: string | null | undefined, exibida: string): string {
  if (!ordem) return exibida
  const i = LETRAS.indexOf(exibida)
  return i < 0 || i >= ordem.length ? exibida : ordem[i]
}


const NUMERICA = /^\s*[<>≤≥~+-]?\s*\d[\d.,]*\s*(?:°|º|%|cm|mm|m|kg|g|ml|graus|anos?|meses|m[êe]s|semanas?|dias?|horas?|h|min|x)?\s*\.?\s*$/i;
const CITA = /\b(?:todas|nenhuma|ambas)\s+(?:(?:as|das)\s+)?(?:alternativas|opções|respostas)\b|^\s*(?:apenas|somente)\s+[a-e]\b|\b(?:alternativas?|letras?|opções|opção|respostas?|itens?|item)\s*[:(“"'*]*\s*[a-e]\b|\b[a-e]\s*(?:,|\be\b|\bou\b|\ba\b|\baté\b)\s*[a-e]\b|\([a-e]\)|\b(?:anteriores|acima|precedentes|abaixo)\b|^\s*[a-e]\s*(?:[).:\-]|$)/imu;

function elegivel(q:Questao) {
  const a=q.alternativas;
  if (q.prova.tipo!=="objetiva" || !a || a.length<3 || a.length>5 || !q.gabarito || temFigura(q)) return false;
  const letras=LETRAS.slice(0,a.length);
  if ((q.letras ?? letras)!==letras || q.gabarito.length!==1 || !letras.includes(q.gabarito)) return false;
  if (CITA.test(q.enunciado ?? "") || a.some(t=>!t.trim() || CITA.test(t))) return false;
  if (new Set(a.map(t=>t.trim().toLowerCase())).size!==a.length) return false;
  return true;
}

export function ordemParaRevisao(q:Questao,semente:string,ultima=q.gabarito):string|null {
  if (!elegivel(q)) return null;
  const a=q.alternativas!, certa=q.gabarito!, identidade=LETRAS.slice(0,a.length);
  if (a.every(t=>NUMERICA.test(t))) {
    const invertida=[...identidade].reverse().join("");
    const pos=letraExibida(invertida,certa);
    return pos===certa || pos===ultima ? null : invertida;
  }
  const base=hashTexto(semente+":"+q.id);
  for (let k=0;k<24;k++){
    const ordem=misturar(a.length,base+k*7919);
    if (ordem!==identidade && letraExibida(ordem,certa)!==ultima) return ordem;
  }
  return null;
}

export function validarOrdem(q:Questao,ordem?:string) {
  return typeof ordem==="string" && elegivel(q) && [...ordem].sort().join("")===LETRAS.slice(0,q.alternativas!.length) ? ordem : null;
}

const CHAVE="ped:ultima-posicao:v1:";
export function lembrarPosicao(q:Questao,ordem:string|null,data:number) {
  if (!q.gabarito || !ordem) return;
  try { localStorage.setItem(CHAVE+q.id, JSON.stringify({data,letra:letraExibida(ordem,q.gabarito)})); }
  catch { /* Histórico segue com a letra original. */ }
}

// Congelar por sessão, inclusive as perguntas ainda não exibidas, para que
// respostas em outro treino não alterem a disposição ao retomar este caderno.
export function prepararOrdens(estado:Estado,questoes:Questao[],historico:Tentativa[],chave:string,ativar:boolean):Estado {
  const ordens:Record<string,string>={};
  if (estado.fim) return estado;
  const tentativas=new Map<string,number>();
  if (ativar) for (const t of historico) tentativas.set(t.id,Math.max(t.data,tentativas.get(t.id)??0));
  for(const q of questoes){
    const item=estado.itens[q.id];
    if(item?.enviada || item?.valor || item?.riscos?.length) {
      const anterior=estado.ordens?.[q.id];
      if(anterior) ordens[q.id]=anterior;
      continue;
    }
    const data=tentativas.get(q.id);
    if(!data) continue;
    let ultima=q.gabarito;
    try {
      const salva=JSON.parse(localStorage.getItem(CHAVE+q.id)??"null");
      if(salva?.data===data) ultima=salva.letra;
    } catch { /* Usa a letra da prova. */ }
    const ordem=ordemParaRevisao(q,chave,ultima);
    if(ordem) ordens[q.id]=ordem;
  }
  return {...estado,ordens};
}

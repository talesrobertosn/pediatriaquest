import {temFigura} from "../treino/imagens";
import type { Questao } from "../treino/tipos"
import { chaveDoDia } from "../util/dia"

/** Cabe no cartão e na imagem de 1080×1350 sem letra miúda. */
const LIMITE_CARACTERES = 620

function semente(texto: string): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

function embaralhado<T>(lista: T[], s: number): T[] {
  const copia = [...lista]
  let x = s || 1
  for (let i = copia.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0
    const j = x % (i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}

function cabeNoCartao(q:Questao){
  const enunciado=q.enunciado?.length??q.caracteres?.[0]??0;
  const alternativas=q.alternativas?.join("").length??q.caracteres?.[1];
  return enunciado>0 && alternativas!==undefined && enunciado+alternativas<=LIMITE_CARACTERES;
}

export function escolherQuestaoDoDia(questoes:Questao[], dia=chaveDoDia()) {
  const s = semente("questao-do-dia:"+dia)
  const candidatas = questoes.filter(q=>q.prova.tipo==="objetiva" && q.prova.ano<=2019 &&
    q.gabarito && !temFigura(q) && cabeNoCartao(q))
  const tema = embaralhado([...new Set(candidatas.map(q=>q.tema))],s)[0]
  return embaralhado(candidatas.filter(q=>q.tema===tema),s)[0]
}

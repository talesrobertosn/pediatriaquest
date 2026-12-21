/**
 * Histórico dos marcos arrastáveis (desfazer, refazer, restaurar e cancelar), como redutor puro:
 * testado em planejador/testes/historicoMarcos.test.ts.
 *
 * Cada passo pode levar um anexo (`Anexo`): o que mais mudou junto com os marcos naquele passo
 * (ex.: abrir um plano muda escala, parâmetros e opções). Desfazer esse passo devolve o anexo
 * `antes`; refazer devolve o `depois`; quem usa o hook aplica esses valores junto com os marcos.
 */
export interface Anexo { antes: unknown; depois: unknown }

export interface EstadoMarcos<S> {
  p: S
  passado: S[]
  futuro: S[]
  /** anexos paralelos a `passado` e a `futuro` (null = passo só de marcos) */
  anexosPassado: (Anexo | null)[]
  anexosFuturo: (Anexo | null)[]
  /** estado inteiro de antes do toque em curso: cancelar volta a ele (marcos, desfazer e refazer) */
  antes: Omit<EstadoMarcos<S>, 'antes'> | null
}

export type AcaoMarcos<S> =
  | { tipo: 'pegar' }
  | { tipo: 'mover'; p: S }
  | { tipo: 'soltar' }
  | { tipo: 'cancelar' }
  | { tipo: 'desfazer' }
  | { tipo: 'refazer' }
  | { tipo: 'restaurar'; inicial: S }
  | { tipo: 'definir'; p: S }
  /** abrir um plano salvo: um passo só, com o anexo dos outros valores (dá para desfazer tudo junto) */
  | { tipo: 'substituir'; p: S; anexo?: Anexo }

export const LIMITE_HISTORICO = 50

export function iniciarMarcos<S>(p: S): EstadoMarcos<S> {
  return { p, passado: [], futuro: [], anexosPassado: [], anexosFuturo: [], antes: null }
}

const empilhar = <S>(e: EstadoMarcos<S>, anexo: Anexo | null) => ({
  passado: [...e.passado.slice(-(LIMITE_HISTORICO - 1)), e.p],
  anexosPassado: [...e.anexosPassado.slice(-(LIMITE_HISTORICO - 1)), anexo],
})

export function historicoMarcos<S>(e: EstadoMarcos<S>, a: AcaoMarcos<S>): EstadoMarcos<S> {
  switch (a.tipo) {
    case 'pegar': {
      const { antes: _, ...semAntes } = e
      return { ...e, ...empilhar(e, null), futuro: [], anexosFuturo: [], antes: semAntes }
    }
    case 'mover':
      return { ...e, p: a.p }
    case 'soltar':
      return e.antes ? { ...e, antes: null } : e
    case 'cancelar':
      return e.antes ? { ...e.antes, antes: null } : e
    case 'desfazer':
      if (!e.passado.length) return e
      return {
        p: e.passado[e.passado.length - 1], passado: e.passado.slice(0, -1), anexosPassado: e.anexosPassado.slice(0, -1),
        futuro: [e.p, ...e.futuro], anexosFuturo: [e.anexosPassado[e.anexosPassado.length - 1] ?? null, ...e.anexosFuturo], antes: null,
      }
    case 'refazer':
      if (!e.futuro.length) return e
      return {
        p: e.futuro[0], futuro: e.futuro.slice(1), anexosFuturo: e.anexosFuturo.slice(1),
        passado: [...e.passado, e.p], anexosPassado: [...e.anexosPassado, e.anexosFuturo[0] ?? null], antes: null,
      }
    case 'restaurar':
      return { ...e, ...empilhar(e, null), p: a.inicial, futuro: [], anexosFuturo: [], antes: null }
    case 'definir':
      return { ...e, p: a.p }
    case 'substituir':
      return { ...e, ...empilhar(e, a.anexo ?? null), p: a.p, futuro: [], anexosFuturo: [], antes: null }
  }
}

/** O anexo que desfazer (o último do passado) ou refazer (o primeiro do futuro) vai devolver. */
export const anexoAoDesfazer = <S>(e: EstadoMarcos<S>): unknown => e.passado.length ? e.anexosPassado[e.anexosPassado.length - 1]?.antes : undefined
export const anexoAoRefazer = <S>(e: EstadoMarcos<S>): unknown => e.futuro.length ? e.anexosFuturo[0]?.depois : undefined

/** Uma confirmação faz parte da mesma edição que as coordenadas, inclusive no toque sem movimento. */
type Marcacao<S, K> = { pontos: S; postos: ReadonlySet<K> }

/**
 * Os marcos que diferem entre duas marcações: a posição mudou ou deixou/passou a ser posto. É o que "Voltar ponto"
 * devolve (o último passo do histórico) e o que o aviso nomeia.
 */
export function pontosAlterados<K extends string>(a: Marcacao<Record<K, { x: number; y: number }>, K>, b: Marcacao<Record<K, { x: number; y: number }>, K>): K[] {
  const ids = [...new Set([...Object.keys(a.pontos), ...Object.keys(b.pontos)])] as K[]
  return ids.filter((k) => {
    const p = a.pontos[k], q = b.pontos[k]
    const moveu = !!p !== !!q || (!!p && !!q && (p.x !== q.x || p.y !== q.y))
    return moveu || a.postos.has(k) !== b.postos.has(k)
  })
}

export function historicoComPostos<S, K>(
  e: EstadoMarcos<Marcacao<S, K>>,
  a: AcaoMarcos<S> & { confirmar?: readonly K[]; /** o ponto deixa de ser posto (Remarcar): volta a ser só sugestão */ desconfirmar?: readonly K[] },
): EstadoMarcos<Marcacao<S, K>> {
  const { pontos, postos } = e.p
  let confirmados = a.confirmar?.some((k) => !postos.has(k)) ? new Set([...postos, ...a.confirmar]) : postos
  if (a.desconfirmar?.some((k) => confirmados.has(k))) { const s = new Set(confirmados); a.desconfirmar.forEach((k) => s.delete(k)); confirmados = s }
  switch (a.tipo) {
    case 'pegar':
      return { ...historicoMarcos(e, a), p: { pontos: { ...pontos }, postos: confirmados } }
    case 'restaurar':
      return historicoMarcos(e, { tipo: 'restaurar', inicial: { pontos: a.inicial, postos: new Set(a.confirmar) } })
    case 'mover':
    case 'definir':
    case 'substituir':
      return historicoMarcos(e, { ...a, p: { pontos: a.p, postos: confirmados } })
    case 'soltar': {
      // pegou e soltou sem mexer (nem confirmar): não é um passo; senão "Voltar ponto" pareceria não fazer nada
      const antes = e.antes
      if (antes && mesmaMarcacao(antes.p, e.p)) return { ...antes, antes: null }
      return historicoMarcos(e, a)
    }
    default:
      return historicoMarcos(e, a)
  }
}

function mesmaMarcacao<S, K>(a: Marcacao<S, K>, b: Marcacao<S, K>): boolean {
  if (a.postos.size !== b.postos.size || [...a.postos].some((k) => !b.postos.has(k))) return false
  const pa = a.pontos as Record<string, { x: number; y: number }>, pb = b.pontos as Record<string, { x: number; y: number }>
  const ids = new Set([...Object.keys(pa), ...Object.keys(pb)])
  return [...ids].every((k) => pa[k]?.x === pb[k]?.x && pa[k]?.y === pb[k]?.y)
}

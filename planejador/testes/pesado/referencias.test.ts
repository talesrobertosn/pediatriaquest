/**
 * Auditoria das referências de todos os núcleos novos: cada REFERENCIAS_* existe, tem fonte e revisado false, e
 * nenhuma função compara uma medida com um valor de referência do próprio módulo sem que o JSDoc diga o número.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { referenciasValidas } from './auxiliar'

const MODULOS: Record<string, string> = {
  radioDistal: 'REFERENCIAS_RADIO_DISTAL',
  femurProximal: 'REFERENCIAS_FEMUR_PROXIMAL',
  coloFemur: 'REFERENCIAS_COLO_FEMUR',
  tornozelo: 'REFERENCIAS_TORNOZELO',
  diafise: 'REFERENCIAS_DIAFISE',
  planaltoTibial: 'REFERENCIAS_PLANALTO',
  umeroProximal: 'REFERENCIAS_UMERO_PROXIMAL',
  supracondiliana: 'REFERENCIAS_SUPRACONDILIANA',
  clavicula: 'REFERENCIAS_CLAVICULA',
  olecrano: 'REFERENCIAS_OLECRANO',
  umeroDistal: 'REFERENCIAS_UMERO_DISTAL',
  calcaneo: 'REFERENCIAS_CALCANEO',
  escafoide: 'REFERENCIAS_ESCAFOIDE',
  maoFraturas: 'REFERENCIAS_MAO_FRATURAS',
  deformidade: 'REFERENCIAS_DEFORMIDADE',
  acetabuloPelve: 'REFERENCIAS_ACETABULO_PELVE',
  ombro: 'REFERENCIAS_OMBRO',
  coluna: 'REFERENCIAS_COLUNA',
}

const raiz = resolve(__dirname, '../../../src/planejador/nucleo')

function numerosDaReferencia(x: unknown, acc = new Set<number>()): Set<number> {
  if (typeof x === 'number') acc.add(x)
  else if (Array.isArray(x)) for (const y of x) numerosDaReferencia(y, acc)
  else if (x && typeof x === 'object') for (const y of Object.values(x)) numerosDaReferencia(y, acc)
  return acc
}

/** Comparações de funções exportadas com números de referência do módulo que o JSDoc da função não cita. */
async function comparacoesSemDoc(): Promise<string[]> {
  const saida: string[] = []
  for (const [m, ref] of Object.entries(MODULOS)) {
    const mod = (await import(`../../../src/planejador/nucleo/${m}.ts`)) as Record<string, unknown>
    const nums = numerosDaReferencia(mod[ref])
    for (const trivial of [0, 1, -1, 2, 3, 90, 180]) nums.delete(trivial)
    const src = readFileSync(resolve(raiz, `${m}.ts`), 'utf8')
    const re = /\/\*\*([\s\S]*?)\*\/\s*export function (\w+)/g
    const fns: { doc: string; nome: string; ini: number; comeco: number }[] = []
    let mt: RegExpExecArray | null
    while ((mt = re.exec(src))) fns.push({ doc: mt[1], nome: mt[2], ini: mt.index + mt[0].length, comeco: mt.index })
    fns.forEach((f, i) => {
      const corpo = src.slice(f.ini, i + 1 < fns.length ? fns[i + 1].comeco : src.length)
      const achados = new Set<number>()
      for (const r of [/(?:<=|>=|<|>)\s*(-?\d+(?:\.\d+)?)(?![\d.e\s]*\/)/g, /(?<![\w.])(-?\d+(?:\.\d+)?)\s*(?:<=|>=|<|>)(?!=?>)/g]) {
        let k: RegExpExecArray | null
        while ((k = r.exec(corpo))) if (nums.has(Number(k[1]))) achados.add(Number(k[1]))
      }
      for (const v of achados) {
        if (!f.doc.includes(String(v)) && !f.doc.includes(String(v).replace('.', ','))) saida.push(`${m}.${f.nome}: ${v}`)
      }
      if (corpo.includes(`${ref}.`) || corpo.includes(`${ref}[`)) {
        if (!/fora|faixa|refer/i.test(f.doc)) saida.push(`${m}.${f.nome}: usa ${ref} sem dizer no JSDoc`)
      }
    })
  }
  return saida
}

describe('referências dos núcleos (pesado)', () => {
  for (const [m, ref] of Object.entries(MODULOS)) {
    it(`${m}: ${ref} exportado, com fonte, revisado false e valor dentro da faixa`, async () => {
      const mod = (await import(`../../../src/planejador/nucleo/${m}.ts`)) as Record<string, unknown>
      expect(mod[ref], `${ref} não exportado`).toBeTypeOf('object')
      expect(referenciasValidas(ref, mod[ref] as Record<string, unknown>)).toEqual([])
    })
  }

  it('nenhuma comparação com valor de referência sem o número no JSDoc (fiosNoFoco agora diz 13 mm, 1/3 e limite inclusivo)', async () => {
    expect(await comparacoesSemDoc()).toEqual([])
  })
})

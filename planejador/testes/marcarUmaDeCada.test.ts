import { describe, expect, it } from 'vitest'
import { vec } from '../../src/planejador/nucleo/geometria'
import { alcaMaisProxima } from '../../src/planejador/modulos/ui'
import { ETAPAS_TZ, INICIAL_TZ } from '../../src/planejador/modulos/ModuloTornozelo'
import { marcosDesenhados } from '../../src/planejador/v2/fraturas/coresMarcar'

// o passo Marcar das fraturas: as etapas sem a calibração e sem o Conferir
const etapas = ETAPAS_TZ.slice(1, -1)
const todos = new Set(etapas.flatMap((e) => e.marcos) as string[])
const p = INICIAL_TZ as unknown as Record<string, { x: number; y: number }>
const candidatos = (vis: Set<string>) => Object.fromEntries(Object.entries(p).filter(([k]) => vis.has(k)))

describe('Marcar uma medida de cada vez: só os marcos desenhados entram no toque', () => {
  it('na etapa do plafond, a cúpula do tálus (etapa futura) não é desenhada nem pega', () => {
    const vis = marcosDesenhados(new Set([...todos, 'calA', 'calB']), etapas, 0, new Set(), true)
    expect([...vis].sort()).toEqual(['plafondA', 'plafondB'])
    // toque entre plafondA e domoA, mais perto do domoA: sem o filtro, o domoA seria pego
    const q = vec(p.plafondA.x * 0.3 + p.domoA.x * 0.7, p.plafondA.y * 0.3 + p.domoA.y * 0.7)
    expect(alcaMaisProxima('plafondA', q, p as never)).toBe('domoA')
    expect(alcaMaisProxima('plafondA', q, candidatos(vis) as never)).toBe('plafondA')
  })
  it('na radiografia própria, etapa anterior pulada some; marcada pela pessoa, fica', () => {
    const pulada = marcosDesenhados(todos, etapas, 1, new Set(), true)
    expect(pulada.has('plafondA')).toBe(false)
    const feita = marcosDesenhados(todos, etapas, 1, new Set(['plafondA', 'plafondB']), true)
    expect(feita.has('plafondA') && feita.has('domoA')).toBe(true)
    expect(marcosDesenhados(todos, etapas, 1, new Set(), false).has('plafondA')).toBe(true)
  })
})

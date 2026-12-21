import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { alternarAB, compararPlanoPos, cortinaAtiva, escolherPos, sinteseComparacao, type EstadoComparar } from '../../src/planejador/v2/atq/comparar'
import { avaliar, type Plano } from '../../src/planejador/nucleo/plano'
import { desserializar } from '../../src/planejador/nucleo/historico'

const ler = (n: string): Plano => desserializar(readFileSync(resolve(__dirname, '../public/casos', n), 'utf8')).planos[0]!

describe('Conferir da ATQ: cortina A × B e pós real se excluem', () => {
  const zero: EstadoComparar = { cortinaAB: false, posModo: 'nao' }
  it('ligar o A × B desliga o pós; escolher um modo do pós desliga o A × B', () => {
    const ab = alternarAB({ cortinaAB: false, posModo: 'cortina' })
    expect(ab).toEqual({ cortinaAB: true, posModo: 'nao' })
    for (const m of ['cortina', 'pos', 'lado'] as const) expect(escolherPos(ab, m)).toEqual({ cortinaAB: false, posModo: m })
    expect(escolherPos(ab, 'nao')).toEqual(ab)
    expect(alternarAB(ab)).toEqual({ cortinaAB: false, posModo: 'nao' })
  })
  it('nunca aparecem as duas cortinas (nem o pós rotulado como "Plano B")', () => {
    expect(cortinaAtiva({ cortinaAB: true, posModo: 'cortina' }, true, true)).toBe('pos')
    expect(cortinaAtiva({ cortinaAB: true, posModo: 'pos' }, true, true)).toBeNull()
    expect(cortinaAtiva({ cortinaAB: true, posModo: 'nao' }, true, true)).toBe('ab')
    expect(cortinaAtiva({ cortinaAB: true, posModo: 'nao' }, true, false)).toBeNull()
    expect(cortinaAtiva(escolherPos(alternarAB(zero), 'cortina'), true, true)).toBe('pos')
    expect(cortinaAtiva(alternarAB(escolherPos(zero, 'cortina')), true, true)).toBe('ab')
  })
})

describe('Coxartrose à direita (autor): escala, plano e pós', () => {
  const pre = ler('atq-direita-autor.plano.json'), pos = ler('atq-direita-autor-pos.plano.json')
  const av = avaliar(pre), avPos = avaliar(pos)
  it('pós calibrado pela cúpula de 48 mm; pré pela cabeça esquerda medida nas duas', () => {
    expect(pos.calibracao.mmPorPx).toBeCloseTo(48 / 133.45, 4)
    // a cabeça esquerda tem o mesmo diâmetro nas duas radiografias, cada uma na sua escala
    expect(av.pre.E.raioMm! * 2).toBeCloseTo(avPos.pre.E.raioMm! * 2, 0)
    expect(av.pre.E.raioMm! * 2).toBeGreaterThan(39)
    expect(av.pre.E.raioMm! * 2).toBeLessThan(42)
    // as duas capturas têm ampliações diferentes: o pré não herda a escala do pós
    expect(pre.calibracao.mmPorPx / pos.calibracao.mmPorPx).toBeGreaterThan(1.03)
    expect(pre.calibracao.origem.incertezaRelativa).toBeCloseTo(0.03)
  })
  it('o lado esquerdo, não operado, mede quase igual nas duas radiografias', () => {
    expect(Math.abs(av.pre.E.offsetGlobalMm! - avPos.pre.E.offsetGlobalMm!)).toBeLessThan(2)
    expect(Math.abs(av.pre.E.alturaCentroMm! - avPos.pre.E.alturaCentroMm!)).toBeLessThan(2)
  })
  it('plano A: cúpula 48 mm a 40° no centro esquerdo espelhado, comprimento igualado', () => {
    expect(pre.cupula?.tamanho).toBe('48 mm')
    expect(pre.cupula?.inclinacao).toBe(40)
    expect(av.cupula!.alturaCentroMm!).toBeCloseTo(av.pre.E.alturaCentroMm!, 0)
    expect(av.cupula!.distanciaLagrimaMm!).toBeCloseTo(av.pre.E.offsetAcetabularMm!, 0)
    expect(Math.abs(av.reducao!.discrepanciaResidualMm!)).toBeLessThan(0.5)
    expect(Math.abs(av.reducao!.deltaOffsetGlobalVsContralateralMm!)).toBeLessThan(1)
  })
  it('quadro planejado × realizado e síntese sem juízo', () => {
    const linhas = compararPlanoPos(pre, av, pos, avPos, { cupula: '48 mm', haste: 'cimentada, tamanho 1' })
    expect(linhas.find((l) => l.rot === 'Cúpula')?.plano).toBe('48 mm (molde)')
    expect(linhas.find((l) => l.rot === 'Inclinação da cúpula')?.pos).toBe('45,8°')
    const s = sinteseComparacao(av, avPos, pre, pos)
    expect(s.bate.join(' ')).toMatch(/48 mm/)
    expect([...s.bate, ...s.difere].join(' ')).not.toMatch(/erro do cirurgião|mal posicionad|ruim/)
  })
})

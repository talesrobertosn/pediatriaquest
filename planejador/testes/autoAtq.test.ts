import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { desserializar } from '../../src/planejador/nucleo/historico'
import { avaliar, type Plano } from '../../src/planejador/nucleo/plano'
import { esc, soma, sub, unit } from '../../src/planejador/nucleo/geometria'
import { planejarAtq } from '../../src/planejador/nucleo/autoAtq'

const arq = desserializar(fs.readFileSync('planejador/public/casos/pelve-ap-normal-1.plano.json', 'utf8'))
const base = (): Plano => ({ ...structuredClone(arq.planos[0]), cupula: undefined, haste: undefined })

describe('planejar sozinho: ATQ', () => {
  it('põe cúpula, haste, colo e cabeça com uma linha de porquê para cada escolha', () => {
    const r = planejarAtq(base())
    expect(r.plano.cupula).toBeDefined()
    expect(r.plano.haste).toBeDefined()
    expect(r.escolhas.map((e) => e.rot)).toEqual(expect.arrayContaining(['Cúpula', 'Haste', 'Colo e offset', 'Profundidade', 'Cabeça']))
    expect(r.plano.cupula!.inclinacao).toBe(40)
  })
  it('iguala o comprimento: discrepância final perto de zero', () => {
    const r = planejarAtq(base())
    if (r.discrepanciaFinalMm !== undefined) expect(Math.abs(r.discrepanciaFinalMm)).toBeLessThan(1)
  })
  it('com o trocânter menor operado 8 mm mais alto (encurtado), a haste desce para alongar', () => {
    const p = base(), m = p.marcos[p.lado]
    const d = unit(sub(m.eixoDistal!, m.eixoProximal!)), k = p.calibracao.mmPorPx
    m.trocanterMenor = soma(m.trocanterMenor!, esc(d, -8 / k))
    const pre = avaliar(p).discrepanciaPreMm
    const r = planejarAtq(p)
    expect(pre).toBeDefined()
    expect(Math.abs(r.discrepanciaFinalMm!)).toBeLessThan(1)
    expect(r.deslizeMm).not.toBe(0)
  })
  it('não muda o plano de entrada', () => {
    const p = base(), antes = JSON.stringify(p)
    planejarAtq(p)
    expect(JSON.stringify(p)).toBe(antes)
  })
  it('corte do colo a 2 mm ou menos do trocânter menor: alerta claro', () => {
    const r0 = planejarAtq(base()), corte0 = avaliar(r0.plano).haste!.distanciaCorteTrocanterMm!
    expect(r0.avisos.some((a) => a.includes('corte do colo')) ).toBe(corte0 <= 2)
    // os dois trocânteres menores sobem juntos (a discrepância não muda) até o corte ficar rente
    const p = base(), k = p.calibracao.mmPorPx
    for (const l of ['D', 'E'] as const) {
      const m = p.marcos[l]
      if (!m.trocanterMenor || !p.marcos[p.lado].eixoDistal) continue
      const d = unit(sub(p.marcos[p.lado].eixoDistal!, p.marcos[p.lado].eixoProximal!))
      m.trocanterMenor = soma(m.trocanterMenor, esc(d, -(corte0 - 1) / k))
    }
    const r = planejarAtq(p), corte = avaliar(r.plano).haste!.distanciaCorteTrocanterMm!
    expect(corte).toBeLessThanOrEqual(2)
    expect(r.avisos.find((a) => a.startsWith('Atenção: o corte do colo'))).toBeDefined()
  })
})

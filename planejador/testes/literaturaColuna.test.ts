import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { CFG_R14 } from '../../src/planejador/v2/fraturas/r14'
import { CFG_R19 } from '../../src/planejador/v2/fraturas/r19'
import { alertaCobb } from '../../src/planejador/v2/laudo/criteriosColuna'
import { avaliarLinha } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

const lombar = CFG_R14.coluna
const cervical = CFG_R19['coluna:cervical']
const cobb = CFG_R14['coluna:cobb']
describe('Coluna e incidência do exame', () => {
  it('orienta a seleção das terminais em pé e informa a variação entre leitores', () => {
    expect(cobb.semImagem?.texto).toContain('PA')
    expect(cobb.medidas(cobb.inicial, 1, false, {})[0].nota).toContain('7,2°')
    expect(alertaCobb(10)).toBe(false)
    expect(alertaCobb(10.1)).toBe(true)
    expect(alertaCobb(NaN)).toBe(false)
  })
  it('explica cada ponto anatômico das três vistas', () => {
    for (const c of [lombar, cervical, cobb]) {
      for (const etapa of c.etapas.filter(e => e.marcos.length && !e.marcos.includes('calA'))) {
        expect(etapa.vista).toBe(c === cobb ? 'PA' : 'perfil')
        for (const id of etapa.marcos) expect(FRASES_TUTORIAL['coluna.' + id]).toBeTruthy()
      }
    }
  })
  it('reserva as distâncias cervicais para uma escala válida', () => {
    const m = (mm: number, cal: boolean) => cervical.medidas(cervical.inicial, mm, cal, {}).map(x => x.val)
    const r = m(0.1, true)
    expect(r).not.toContain('—')
    for (const [mm, cal] of [[0.1, false], [0, true], [NaN, true], [Infinity, true]] as const) {
      expect(m(mm, cal)).toEqual([r[0], '—', '—'])
    }
  })
  it.each([[2.9, 'normal'], [3, 'limitrofe'], [5, 'limitrofe'], [5.1, 'alterado']] as const)('distingue o intervalo de %s mm no adulto', (valor, estado) => {
    const p = { ...cervical.inicial, arco: { x: 0, y: 0 }, dente: { x: valor, y: 0 } }
    const m = cervical.medidas(p, 1, true, {})[1]
    expect(m.status).toBe(estado)
    expect(avaliarLinha({ rot: 'Intervalo', val: m.val, un: 'mm' }, LAUDOS.coluna.medidas.atlantodental).status).toBe(estado)
  })
  it.each([[-5, undefined], [0, undefined], [0.1, 'I'], [25, 'I'], [25.1, 'II'], [50, 'II'], [50.1, 'III'], [75, 'III'], [75.1, 'IV'], [100, 'IV'], [100.1, 'V']] as const)('Meyerding com avanço de %s%%', (pct, grau) => {
    const p = { ...lombar.inicial, s1P: { x: 0, y: 0 }, s1A: { x: 100, y: 0 }, l5P: { x: pct, y: -10 } }
    const [m] = lombar.medidas(p, 1, false, {})
    expect(avaliarLinha({ rot: 'Deslizamento', val: m.val, un: '%' }, LAUDOS.coluna.medidas.deslizamento).grau).toBe(grau)
    if (grau) expect(m.nota).toContain('Meyerding ' + grau + ' ')
    else expect(m.nota).toContain('sem avanço')
  })
})

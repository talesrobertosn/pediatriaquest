import { expect, it } from 'vitest'
import { alturaCoronoide } from '../../src/planejador/nucleo/cotovelo'
import { vec } from '../../src/planejador/nucleo/geometria'
import { CFG_R20 } from '../../src/planejador/v2/fraturas/r20'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

it('mede a inclinação do fragmento independentemente da cabeça e não classifica pela largura', () => {
  const cfg = CFG_R20.cotovelo
  const p = { ...cfg.inicial, rA: vec(0, 10), rB: vec(0, 0), cabA: vec(0, 0), cabB: vec(10, 0), fragA: vec(0, 0), fragB: vec(5, 5) }
  const medidas = cfg.medidas(p, 1, true, {})
  expect(medidas.find(m => m.rot === 'Inclinação do fragmento')?.val).toMatch(/^45/)
  expect(medidas.find(m => String(m.rot).startsWith('Largura relativa'))?.atencao).toBeFalsy()
})

it('rejeita o traço do coronoide fora da altura, mesmo invertendo a base', () => {
  for (const x of [-1, 1]) {
    for (const y of [-1, 11]) expect(alturaCoronoide(vec(0, 0), vec(x, 0), vec(0, 10), vec(0, y), 1).pct).toBeNaN()
    expect(alturaCoronoide(vec(0, 0), vec(x, 0), vec(0, 10), vec(0, 5), NaN).pct).toBe(50)
  }
})

it('orienta todos os marcos anatômicos dos três casos', () => {
  for (const cfg of Object.values(CFG_R20).filter(c => c.rota === 'cotovelo')) {
    for (const k of Object.keys(cfg.inicial).filter(k => !k.startsWith('cal'))) expect(FRASES_TUTORIAL['cotovelo.' + k], k).toBeTruthy()
  }
})

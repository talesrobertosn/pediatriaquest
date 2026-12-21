import { describe, expect, it } from 'vitest'
import { novaCinza } from '../../src/planejador/nucleo/motor/cinza'
import { LIMIAR_MEDIA, type MarcoSugerido } from '../../src/planejador/nucleo/motor/contrato'
import { conferirTornozelo } from '../../src/planejador/nucleo/motor/tornozelo'
import { abstencaoMedida, acertoMedido } from '../../src/planejador/v2/motor/acertoMedido'

function exemplo(espelho = false) {
  const im = novaCinza(220, 200)
  // Imagem normalizada com um vão escuro horizontal entre duas superfícies.
  for (let y = 81; y < 90; y++) im.d.fill(-1, y * im.w, (y + 1) * im.w)
  const alvo = { w: im.w, h: im.h, niveis: [{ im, g: im, m: new Uint8Array(im.d.length), f: 1 }] }
  const pontos = {
    plafondA: [60, 80], plafondB: [160, 80], domoA: [62, 90], domoB: [158, 90],
    malLat: [28, 140], malMed: [182, 120], cecA: [150, 96], cecB: [156, 96],
    tfA: [60, 58], tfB: [70, 58], fibMed: [50, 45], tubAnt: [49, 40],
  }
  const marcos: MarcoSugerido[] = Object.entries(pontos).map(([id, [x, y]]) => ({
    id, p: { x: espelho ? im.w - x : x, y }, confianca: 0.9,
  }))
  const ler = (escore = 0.6) => conferirTornozelo(alvo, marcos, escore).filter(m => m.p)
  return { ler, im, marcos }
}

describe('Tornozelo AP no Medir sozinho', () => {
  it.each([false, true])('mantém os espaços manuais e limita todas as sugestões a moderada (espelho %s)', espelho => {
    const { ler, marcos } = exemplo(espelho)
    const r = ler()
    expect(r.map(m => m.id)).toEqual(['plafondA', 'plafondB', 'domoA', 'domoB', 'malLat', 'malMed'])
    expect(r.every(m => m.confianca === LIMIAR_MEDIA)).toBe(true)
    expect(marcos.every(m => m.p && m.confianca === 0.9)).toBe(true)
  })
  it('recusa encaixe fraco, imagem plana e contraste invertido', () => {
    const { ler, im } = exemplo()
    expect(ler(0.3)).toEqual([])
    im.d.fill(0)
    expect(ler()).toEqual([])
    for (let y = 81; y < 90; y++) im.d.fill(1, y * im.w, (y + 1) * im.w)
    expect(ler()).toEqual([])
  })
  it('exige que a ponta esteja distal e do lado certo, sem promover o lado vizinho', () => {
    const { ler, marcos } = exemplo()
    marcos[4].p = { x: 189, y: 140 }
    expect(ler().map(m => m.id)).toEqual(['plafondB', 'domoB', 'malMed'])
    marcos[5].p = { x: 182, y: 70 }
    expect(ler()).toEqual([])
  })
  it('recusa pares incompletos e não recupera uma sugestão rejeitada pelo atlas', () => {
    const { ler, marcos } = exemplo()
    marcos[1].confianca = 0.4
    expect(ler().map(m => m.id)).toEqual(['plafondA', 'domoA', 'malLat', 'malMed'])
    marcos[0].p = null
    expect(ler()).toEqual([])
  })
  it('preserva apenas as pontas se a abertura divergir muito entre as extremidades', () => {
    const { ler, marcos } = exemplo()
    marcos[2].p = { x: 62, y: 84 }
    expect(ler().map(m => m.id)).toEqual(['malLat', 'malMed'])
  })
  it('libera o atlas AP avaliado e informa a cobertura na tela', () => {
    expect(abstencaoMedida('tornozelo')).toBeUndefined()
    expect(abstencaoMedida('tornozelo', 'tornozelo#perfil')).toBeDefined()
    expect(acertoMedido('tornozelo', false, 'perfil')).toBeUndefined()
    expect(acertoMedido('tornozelo', false)?.moderada).toEqual([5, 5])
  })
})

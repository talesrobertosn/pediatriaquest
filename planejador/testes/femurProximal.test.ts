import { describe, expect, it } from 'vitest'
import { novaCinza } from '../../src/planejador/nucleo/motor/cinza'
import { conferirFemurProximal } from '../../src/planejador/nucleo/motor/femurProximal'
import { LIMIAR_MEDIA } from '../../src/planejador/nucleo/motor/contrato'

const sementes = {
  cabecaA: [40,80], cabecaB: [120,80], diafA: [180,200], diafB: [180,260],
  coloA: [145,85], coloB: [105,125], calcar: [130,150], calcarA: [130,150],
  calcarB: [150,175], pontaTroc: [190,60], trocMenor: [120,190],
}
const alvos = Object.keys(sementes).slice(4)
function simular(espelho = false, votos = 3, uniforme = false, conf = 0.8) {
  const im = novaCinza(300,300)
  const xImagem = (x: number) => espelho ? 299-x : x
  const marcos = Object.entries(sementes).map(([id,[x,y]]) => ({
    id, p: { x: xImagem(x), y }, confianca: alvos.includes(id) ? 0.7 : conf,
  }))
  // Degraus de intensidade locais, com a normal de cada borda voltada para o osso.
  for (const id of alvos) {
    const [x,y] = sementes[id as keyof typeof sementes]
    for (let j=-12;j<=12;j++) for (let i=-12;i<=12;i++) {
      const dentro = id === 'pontaTroc' ? j : id === 'trocMenor' || id === 'calcarB' ? i : id === 'coloA' ? j-i : i-j
      if (!uniforme && dentro >= 0) im.d[(y+j)*300+xImagem(x+i)] = 1
    }
  }
  const r = conferirFemurProximal(im, marcos, Object.fromEntries(alvos.map(id => [id,{ n: votos }])))
  expect(r.slice(0,4)).toEqual(marcos.slice(0,4))
  return r.slice(4)
}

describe('Fêmur proximal na pelve AP', () => {
  it.each([false,true])('confirma as corticais, o calcar e os dois trocânteres (espelho %s)', espelho => {
    for (const m of simular(espelho)) {
      const [x,y] = sementes[m.id as keyof typeof sementes]
      expect(m.confianca).toBe(LIMIAR_MEDIA)
      expect(Math.hypot(m.p!.x-(espelho ? 299-x : x), m.p!.y-y)).toBeLessThan(2)
    }
  })
  it('retira sugestões do atlas se faltarem contraste, consenso ou âncoras confiáveis', () => {
    for (const r of [simular(false,3,true), simular(false,2), simular(false,3,false,0.62)]) {
      expect(r.every(m => m.p === null && m.confianca === 0)).toBe(true)
    }
  })
})

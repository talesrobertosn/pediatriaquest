import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { tiltPosteriorPalm } from '../../src/planejador/nucleo/coloFemur'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { RISCO_PALM } from '../../src/planejador/v2/fraturas/EvidenciaColo'
import { avaliarLinha } from '../../src/planejador/v2/laudo/avaliar'
import { criteriosDe } from '../../src/planejador/v2/laudo/criterios'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const perfil = CFG['colo-femur']
const v = (x: number, y: number) => ({ x, y })
const contorno = [v(-25, 0), v(25, 0), v(0, -25)]
const cortes = [35, 40, 45].map(y => ({ anterior: v(18, y), posterior: v(2, y) }))

describe('Literatura do colo do fêmur', () => {
  it('Palm, figura 1. O raio liga a interseção ao centro e o desenho segue o eixo ajustado', () => {
    const t = tiltPosteriorPalm(contorno, cortes)!
    expect(t.tiltGraus).toBeCloseTo(Math.asin(10 / 25) * 180 / Math.PI, 6)
    expect(t.eixoDistal.x).toBeCloseTo(t.pontoMcl.x)
    expect(t.eixoDistal.y).toBeCloseTo(45)
    const perturbados = cortes.map((c, i) => i !== 1 ? c : { anterior: v(21, 40), posterior: v(5, 40) })
    expect(tiltPosteriorPalm(contorno, perturbados)!.eixoDistal.x).toBeCloseTo(11)
  })
  it('não atribui sinal se uma corda estiver invertida ou degenerada', () => {
    for (const anterior of [v(-1, 40), v(2, 40)]) {
      expect(tiltPosteriorPalm(contorno, [cortes[0], { anterior, posterior: v(2, 40) }, cortes[2]])).toBeNull()
    }
  })
  it('pede três cortes com orientação por ponto e evita sugerir direção na axial não confirmada', () => {
    const ids = perfil.etapas.find(e => e.titulo === 'Colo (axial)')!.marcos
    expect(ids).toHaveLength(6)
    for (const k of ids) {
      expect(perfil.inicial[k]).toBeDefined()
      expect(fraseEspecifica('colo-femur', k)).not.toBe('')
    }
    const medir = (ant: number) => perfil.medidas(perfil.inicial, 1, false, { ant })[2]
    expect(medir(0).val).toBe('—')
    expect(medir(1).val).toMatch(/[0-9]/)
    expect(medir(1).rot).toContain('posterior')
    expect(medir(1).atencao).toBeFalsy()
  })
  it.each(['19,9', '20', '35'])('não converte a estimativa de %s graus em decisão ou novo Garden', val => {
    const id = '2.4-tilt-posterior'
    const l = avaliarLinha({ id, rot: 'Inclinação posterior', val, un: '°' }, LAUDOS['colo-do-femur'].medidas[id])
    expect(l.status).toBe('sem-referencia')
    expect(l.frase).not.toMatch(/tratar|Garden/)
    expect(criteriosDe('colo-femur')).toBeNull()
    expect(RISCO_PALM.criterios[0]).toMatchObject({ limite: 20, operador: '>=' })
  })
})

describe('Coerência das referências do colo entre o cartão e o laudo', () => {
  it('só envia o ângulo com sinal ao laudo após confirmação e não o classifica', async () => {
    const { lerCartoes } = await import('../../src/planejador/v2/laudo/Laudo')
    const { lerLinhas } = await import('../../src/planejador/v2/laudo/avaliar')
    const { podeCompararLinha, referenciaLinha } = await import('../../src/planejador/v2/laudo/prontuario')
    const { referenciaMedida } = await import('../../src/planejador/v2/laudo/referencias')
    for (const ant of [0, 1, 0]) {
      const cartao = perfil.medidas(perfil.inicial, 1, false, { ant })[2]
      const linhas = lerLinhas(LAUDOS['colo-do-femur'], lerCartoes([cartao]))
      expect(referenciaMedida('colo-femur', cartao).estado).toBeUndefined()
      if (!ant) {
        expect(cartao.valorExato).toBeUndefined()
        expect(cartao.faixa).toBe('palm-orientacao-pendente')
        expect(linhas).toHaveLength(0)
      } else {
        expect(linhas[0].num).toBe(cartao.valorExato)
        expect(podeCompararLinha('colo-femur', linhas[0])).toBe(false)
        expect(referenciaLinha('colo-femur', linhas[0])).toMatch(/Estimativa.*Palm.*2640/)
      }
    }
  })

  it.each([[29.999, 'I'], [30, 'II'], [50, 'II'], [50.001, 'III']] as const)(
    'Pauwels modificado de %s° preserva o grupo %s mesmo se o valor exibido arredondar', (valorExato, grupo) => {
      const id = '2.3-pauwels'
      const linha = avaliarLinha({ id, rot: 'Pauwels', val: String(Math.round(valorExato)), valorExato, un: '°' }, LAUDOS['colo-do-femur'].medidas[id])
      expect(linha.faixa?.grau).toBe(grupo)
    },
  )
})

import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { vec } from '../../src/planejador/nucleo/geometria'
import { acdPeloArco, normalArticular } from '../../src/planejador/nucleo/umeroProximal'
import { CFG_R10 } from '../../src/planejador/v2/fraturas/diafiseUmero'
import { LiteraturaUmero } from '../../src/planejador/v2/fraturas/LiteraturaUmero'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'
import { avaliarCriterios } from '../../src/planejador/v2/laudo/criterios'
import { CRITERIOS_UMERO_PROXIMAL as fonte } from '../../src/planejador/v2/laudo/criteriosUmero'
import { avaliarLinha } from '../../src/planejador/v2/laudo/avaliar'
import type { DadosLaudo } from '../../src/planejador/v2/laudo/tipos'
import laudo from '../../docs/planejador/conteudo/laudo/umero-proximal.json'

describe('Úmero proximal, arco e perpendicular ao colo', () => {
  const eixo = { prox: vec(0, 0), dist: vec(0, 10) }
  const sup = vec(5, -5), inf = vec(-5, 5)
  it('mantém a normal voltada para o arco quando o centro ajustado atravessa a corda', () => {
    for (const y of [-2, -5, -9]) {
      const arco = [sup, vec(y, y), inf]
      expect(acdPeloArco(eixo, sup, inf, arco)).toBeCloseTo(135)
      expect(acdPeloArco(eixo, inf, sup, arco.reverse())).toBeCloseTo(135)
    }
  })
  it('recusa pontos colineares, arco dos dois lados ou colo sem extensão', () => {
    expect(normalArticular(sup, inf, [sup, vec(0, 0), inf])).toBeNull()
    expect(normalArticular(sup, inf, [sup, vec(1, 1), vec(-2, -2)])).toBeNull()
    expect(acdPeloArco(eixo, sup, sup, [sup, vec(1, 1), inf])).toBeNaN()
  })
  it('mantém quatro medidas no exemplo e suspende o ângulo com traçado inválido', () => {
    const cfg = CFG_R10['umero-proximal']
    const p = cfg.inicial
    const linhas = cfg.medidas(p, 1, true, {})
    expect(linhas).toHaveLength(4)
    expect(linhas[0].val).toMatch(/^\d/)
    const invalidas = cfg.medidas({ ...p, cab2: p.cab1 }, 1, true, {})
    expect(invalidas.map(l => l.val).slice(0, 2)).toEqual(['—', '—'])
    expect(invalidas[3].val).toBe('—')
  })
  it('orienta cada ponto de marcação das duas vistas', () => {
    for (const chave of ['umero-proximal', 'umero-proximal:placa-pos']) {
      const cfg = CFG_R10[chave]
      for (const id of cfg.etapas.slice(1).flatMap(e => e.marcos)) expect(fraseEspecifica(cfg.rota, id), id).toBeTruthy()
    }
  })
})

describe('Critérios e limitações do úmero proximal', () => {
  it('não deduz translação ou desvio do fragmento pelo ângulo e altura', () => {
    expect(avaliarCriterios(fonte, { '2.1-acd': 120, '2.3-altura-cabeca-tuberculo': 14 }).tendencia).toBe('incompleta')
    const fora = (porcentagem: number, mm: number) => avaliarCriterios(fonte, { 'translacao-diafise-pct': porcentagem, 'desvio-tuberculo-mm': mm }).fora
    expect(fora(100, 10)).toHaveLength(0)
    expect(fora(101, 11)).toHaveLength(2)
  })
  it('distingue a recomendação condicional dos critérios pós-operatórios', () => {
    const pre = renderToStaticMarkup(createElement(LiteraturaUmero))
    expect(pre).toContain('certeza muito baixa')
    expect(pre).toContain('0,85')
    const pos = renderToStaticMarkup(createElement(LiteraturaUmero, { pos: true }))
    expect(pos).toContain('outro caso')
    expect(pos).not.toContain('100%')
  })
  it('aplica a desigualdade estrita do artigo de Hertel e não classifica escala de exemplo', () => {
    const id = '2.7-extensao-metafisaria'
    const medir = (val: string, exemplo = false) => avaliarLinha({ id, rot: 'Extensão', val, un: 'mm' }, (laudo as DadosLaudo).medidas[id], exemplo)
    expect(medir('7,9').statusFaixa).toBe('alterado')
    expect(medir('8').statusFaixa).not.toBe('alterado')
    expect(medir('7', true).statusFaixa).toBe('sem-referencia')
  })
})

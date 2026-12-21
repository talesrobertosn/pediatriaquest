import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import dados from '../../docs/planejador/conteudo/laudo/pe-plano-cavo.json'
import { CFG_PE } from '../../src/planejador/v2/fraturas/pe'
import { avaliarLaudo, avaliarLinha, lerLinhas } from '../../src/planejador/v2/laudo/avaliar'
import { fonteDeConfig } from '../../src/planejador/v2/tutorial/fontes'
import { lerCartoes, medidasEmTexto } from '../../src/planejador/v2/laudo/Laudo'
import { SEM_REFERENCIA, referenciaMedida, textoReferencia } from '../../src/planejador/v2/laudo/referencias'
import type { DadosLaudo } from '../../src/planejador/v2/laudo/tipos'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'

const d = dados as DadosLaudo
const ap = CFG_PE['pe:retrope'], perfil = CFG_PE['pe:perfil']
const classificar = (id: string, v: number) => avaliarLinha({ id, rot: id, val: String(v), un: '°' }, d.medidas[id])

describe('Pé plano e cavo com carga', () => {
  it('preserva os dois limites históricos de Meary, sem depender do arredondamento', () => {
    for (const v of [-4, 4]) expect(classificar('meary', v).status).toBe('normal')
    expect(classificar('meary', -4.01).grau).toBe('plano')
    expect(classificar('meary', 4.01).grau).toBe('cavo')
    const ref = textoReferencia('pe:perfil', { id: 'meary', un: '°' })
    expect(ref).toContain('0 ± 4°')
    expect(ref).toMatch(/Stein.*p. 4/)
  })
  it('mantém os limites do Kite nas duas vistas e abandona o corte de 41°', () => {
    for (const v of [35, 50]) expect(classificar('talocalcaneo-perfil', v).status).toBe('normal')
    for (const v of [20, 40]) expect(classificar('kite-ap', v).status).toBe('normal')
    expect(classificar('kite-ap', 40.1).status).toBe('alterado')
  })
  it('mantém a direção da abdução e adução na AP espelhada e no laudo', () => {
    for (const lado of [-1, 1]) for (const desvio of [-1, 1]) {
      const pontos = { ...ap.inicial, talA: { x: 0, y: 20 }, talB: { x: 0, y: 10 }, clB: { x: 10 * lado, y: 10 },
        m1A: { x: 0, y: 8 }, m1B: { x: desvio * lado, y: 0 } }
      const cartoes = ap.medidas(pontos, 1, true, {})
      const linha = lerLinhas(d, lerCartoes(cartoes)).find(l => l.id === 'talo-m1-ap')!
      expect(Math.sign(linha.num!)).toBe(-desvio)
      expect(linha.nota).toContain(desvio > 0 ? 'abdução' : 'adução')
      expect(linha.status).toBe(desvio > 0 ? 'normal' : 'alterado')
    }
    expect(classificar('talo-m1-ap', 0).status).toBe('normal')
    expect(classificar('talo-m1-ap', 0.5).status).toBe('alterado')
  })
  it('separa o ângulo talonavicular da porcentagem descoberta na AP', () => {
    const [, , ang, pct] = ap.medidas(ap.inicial, 1, true, {})
    expect(ang.un).toBe('°')
    expect(pct.un).toBe('%')
    expect(textoReferencia('pe:retrope', ang)).toMatch(/7°.*figura 2/)
    expect(textoReferencia('pe:retrope', pct)).toMatch(/10 a 30%.*figura 3/)
    expect(textoReferencia('pe:retrope', { ...pct, un: '°' })).toBe(SEM_REFERENCIA)
  })
  it('não classifica o arco a partir do apoio estimado entre dois ossos', () => {
    const cartoes = perfil.medidas(perfil.inicial, 1, true, {})
    const linhas = lerCartoes(cartoes)
    expect(textoReferencia('pe:perfil', cartoes[1])).toBe(SEM_REFERENCIA)
    expect(lerLinhas(d, linhas)[1].status).toBe('sem-referencia')
    const c = avaliarLaudo(d, linhas).classificacoes[0]
    expect(c.sugerida).toBeNull()
    expect(c.motivo).toContain('Apoio ósseo')
  })
  it('não inventa diagnósticos por médias, pelo cuboide ou pela igualdade no suplementar de Hibbs', () => {
    for (const [id, v] of [['declinacao-talus', 41], ['costa-bartani', 133], ['hibbs', 30]] as const) {
      expect(classificar(id, v).status).toBe('sem-referencia')
      expect(referenciaMedida('pe:perfil', { id, un: '°', val: String(v) }).estado).toBeUndefined()
      expect(textoReferencia('pe:perfil', { id, un: '°' })).toContain('p. ')
    }
    expect(avaliarLinha({ id: 'altura-cuboide', rot: 'Cuboide', val: '−2', un: 'mm' }, d.medidas['altura-cuboide']).status).toBe('sem-referencia')
  })
  it('leva a fonte de cada unidade para o prontuário e não mostra alturas sem escala', () => {
    const texto = medidasEmTexto('pe:retrope', ap.medidas(ap.inicial, 1, true, {}))
    expect(texto[2]).toMatch(/°.*Polichetti.*figura 2/)
    expect(texto[3]).toMatch(/%.*Polichetti.*figura 3/)
    const cartoes = perfil.medidas(perfil.inicial, 0, true, {})
    expect(cartoes.slice(-2).map(c => c.val)).toEqual(['—', '—'])
    const linhas = medidasEmTexto('pe:perfil', cartoes)
    expect(linhas[1]).toContain(SEM_REFERENCIA)
    expect(linhas.every(linha => linha.includes('referência:'))).toBe(true)
  })
  it('não trava com apoio degenerado e mantém medidas independentes', () => {
    const cartoes = perfil.medidas({ ...perfil.inicial, soloB: perfil.inicial.soloA }, 1, true, {})
    expect(cartoes[0].val).toBe('—')
    expect(cartoes[1].val).toBe('—')
    expect(cartoes[3].val).not.toBe('—')
  })
  it('mantém o pé inteiro visível e orienta os pontos das duas vistas', () => {
    for (const chave of ['pe:perfil', 'pe:plano', 'pe:cavo']) {
      const cfg = CFG_PE[chave]
      const tutorial = fonteDeConfig(chave, cfg, chave)!
      expect(tutorial.pontos.length).toBeGreaterThan(0)
      for (const p of tutorial.pontos) expect(p.regiao).toEqual({ x: 0, y: 0, w: cfg.largura, h: cfg.altura })
    }
    for (const cfg of [perfil, ap]) for (const e of cfg.etapas) {

      for (const k of e.marcos.filter(k => !['calA', 'calB'].includes(k))) expect(fraseEspecifica('pe', k), k).toBeTruthy()
    }
  })
})

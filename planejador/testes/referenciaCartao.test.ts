import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { referenciaDoCartao } from '../../src/planejador/v2/Tela'
import { problemaDaImagem } from '../../src/planejador/v2/motor/MedirSozinho'

describe('referência em todo cartão', () => {
  it('sem faixa nem fonte, escreve que não há fonte cadastrada', () => {
    expect(referenciaDoCartao({}, 'medido na imagem')).toBe('referência: sem fonte cadastrada')
  })
  it('com faixa e fonte, mostra as duas', () => {
    expect(referenciaDoCartao({ ref: 'até 10°', fonte: 'Coughlin' })).toBe('referência: até 10° (Coughlin)')
    expect(referenciaDoCartao({ ref: 'até 10°' })).toContain('sem fonte cadastrada')
  })
  it('uma nota com números sem fonte não dispensa o aviso', () => {
    expect(referenciaDoCartao({}, 'normal (até 10°)')).toBe('referência: sem fonte cadastrada')
  })
})

describe('problemaDaImagem', () => {
  const img = (f: (i: number) => number) => { const w = 50, h = 50, d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const v = f(i); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255 } return { data: d, width: w, height: h } as ImageData }
  it('imagem chapada é pouco contraste', () => expect(problemaDaImagem(img(() => 120))).toMatch(/contraste/))
  it('imagem com variação não acusa nada', () => expect(problemaDaImagem(img((i) => ((i * 37) % 200) + 20))).toBeUndefined())
})

describe('Técnica da medida antes da fonte, revisão FT-01 a FT-07', () => {
  it('não transfere a referência da TAD completa para a AP ou a estimativa de perfil', async () => {
    const { referenciaMedida, SEM_REFERENCIA, textoReferencia } = await import('../../src/planejador/v2/laudo/referencias')
    const m = { ajuda: { id: '2.1-tad' }, val: '31', un: 'mm' }
    expect(textoReferencia('transtrocanterica', { ...m, rot: 'Ponta-ápice (AP)', ref: 'até 25 mm', fonte: 'Rockwood' })).toBe(SEM_REFERENCIA)
    expect(textoReferencia('transtrocanterica', { ...m, rot: 'TAD (AP + perfil)' })).toMatch(/25 mm.*2719/)
    const plano = { ...m, rot: 'TAD estimada', faixa: 'tad-estimada' }
    expect(textoReferencia('transtrocanterica', plano)).toMatch(/Perfil simulado.*2719.*Perfil suposto/)
    expect(referenciaMedida('transtrocanterica', plano).estado).toBeUndefined()
    expect(referenciaMedida('transtrocanterica', { ...m, rot: 'TAD (AP + perfil)', un: 'diâm.' }).estado).toBeUndefined()
  })
  it('não usa a referência perpendicular para o complemento nem o estresse em inversão na mortalha', async () => {
    const { SEM_REFERENCIA, textoReferencia } = await import('../../src/planejador/v2/laudo/referencias')
    expect(textoReferencia('tornozelo', { id: '2.5-angulo-talocrural', rot: 'Talocrural paralelo' })).toBe(SEM_REFERENCIA)
    expect(textoReferencia('tornozelo', { id: '2.9-inclinacao-talar', ref: 'estresse em inversão', fonte: 'Greenspan' })).toBe(SEM_REFERENCIA)
  })
  it('distingue a origem dos dois limites de Böhler, das páginas de Gissane e dos valores do colo', async () => {
    const { textoReferencia } = await import('../../src/planejador/v2/laudo/referencias')
    expect(textoReferencia('calcaneo', { id: '2.1-bohler' })).toMatch(/25 a 40°.*3418.*Greenspan.*707.*20 a 40°/)
    expect(textoReferencia('calcaneo', { id: '2.2-gissane' })).toMatch(/125 a 140°.*712.*707/)
    for (const [chave, id] of [['transtrocanterica', '2.4-ccd'], ['colo-femur', '2.5-ccd']]) {
      expect(textoReferencia(chave, { id })).toMatch(/125°.*2581.*130,9°.*Torquato/)
    }
  })
  it('mantém a inclinação axial como estimativa após a confirmação da orientação', async () => {
    const { lerLinhas } = await import('../../src/planejador/v2/laudo/avaliar')
    const { LAUDOS } = await import('../../src/planejador/v2/laudo/dados')
    const { referenciaLinha } = await import('../../src/planejador/v2/laudo/prontuario')
    const m = { id: '2.4-tilt-posterior', rot: 'Inclinação posterior (axial)', val: '24', un: '°' }
    const [pendente, confirmado] = lerLinhas(LAUDOS['colo-do-femur'], [{ ...m, faixa: 'palm-orientacao-pendente' }, m])
    expect(pendente.status).toBe('sem-referencia')
    expect(referenciaLinha('colo-femur', pendente)).toContain('confirme a orientação')
    expect(confirmado.status).toBe('sem-referencia')
    expect(referenciaLinha('colo-femur', confirmado)).toMatch(/Estimativa.*Palm.*2640/)
  })
})

it('mantém a fonte junto da medida depois de priorizar os cartões', async () => {
  const { Cartoes } = await import('../../src/planejador/v2/Tela')
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const html = renderToStaticMarkup(createElement(Cartoes, { itens: [
    { rot: 'Escala de teste', val: '1', un: 'mm' },
    { rot: 'Medida prioritária', val: '2', un: 'mm', destaque: true, ref: 'faixa de teste', fonte: 'Fonte de teste' },
  ] }))
  const blocos = html.split('Escala de teste')
  expect(blocos[0]).toContain('Medida prioritária')
  expect(blocos[0]).toContain('Fonte de teste')
  expect(blocos[1]).toContain('sem fonte cadastrada')
  expect(blocos[1]).not.toContain('Fonte de teste')
})

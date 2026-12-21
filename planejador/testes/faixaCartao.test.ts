import './laudosDeTeste'
import { referenciaMedida, SEM_REFERENCIA, textoReferencia } from "../../src/planejador/v2/laudo/referencias"
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FaixaCartao, expandirLivros, referenciaCartao } from '../../src/planejador/v2/laudo/FaixaCartao'
import { CFG_QUADRIL_INFANTIL } from '../../src/planejador/v2/fraturas/quadrilInfantil'

const ref = (id: string, val: string, un = '°', exemplo = false) => referenciaCartao({ ajuda: { id }, val, un }, exemplo)

describe('Referências do passo Marcar', () => {
  it('distingue eixo interno e desvio assinado', () => {
    expect(ref('hka-interno', '160,6°')?.estado).toBe('alterado')
    expect(ref('hka-interno', '179°')?.estado).toBe('normal')
    expect(ref('hka-interno', '180°')?.fonte).toContain('852')
    expect(ref('hka-interno', '181°')?.estado).toBe('alterado')
    expect(ref('hka', '−1')?.texto).toContain('reto')
  })
  it('usa o módulo da discrepância prévia e evita julgar distâncias de exemplo', () => {
    expect(ref('atq-discrepancia', '−1,2', 'mm')?.estado).toBe('normal')
    for (const v of ['−10', '10']) expect(ref('atq-discrepancia', v, 'mm')?.estado).toBe('alterado')
    expect(ref('atq-discrepancia', '15', 'mm', true)?.estado).toBeUndefined()
    expect(ref('atq-colo', '115')?.estado).toBeUndefined()
    for (const id of ['atq-cabeca', 'atq-offset']) expect(ref(id, '42', 'mm')?.texto).toContain('sem fonte')
  })
  it('atribui o intervalo do ângulo crítico aos artigos e distingue o corte citado no livro', () => {
    expect(ref('csa', '25,8')?.estado).toBe('alterado')
    expect(ref('csa', '30')?.estado).toBe('normal')
    expect(ref('csa', '35')?.estado).toBe('normal')
    expect(ref('csa', '37')?.estado).toBe('alterado')
    expect(ref('csa', '25,8')?.fonte).toContain('sem fonte nos livros')
  })
  it('distingue o talocrural perpendicular e o espaço tibiofibular calibrado', () => {
    expect(ref('2.5-angulo-talocrural', '83,9')?.estado).toBeUndefined()
    expect(ref('2.5-angulo-talocrural', '6,1')?.estado).toBeUndefined()
    expect(ref('2.3-espaco-tibiofibular', '3,1', 'mm')?.estado).toBe('normal')
    expect(ref('2.3-espaco-tibiofibular', '3,1', 'mm', true)?.estado).toBeUndefined()
    expect(ref('2.3-espaco-tibiofibular', '3,1', '°')?.fonte).toBeUndefined()
  })
  it('informa a faixa de Böhler, o limite divergente e a fonte', () => {
    expect(ref('2.1-bohler', '18,3')?.estado).toBe('alterado')
    expect(ref('2.1-bohler', '22')?.estado).toBe('limitrofe')
    const r = ref('2.1-bohler', '25')!
    expect(r.estado).toBe('normal')
    expect(r.texto).toContain('25 a 40°')
    const html = renderToStaticMarkup(createElement(FaixaCartao, { refMedida: r }))
    expect(html).toContain('Fonte')
    expect(html).toContain('3418')
    expect(html).not.toContain('NaN')
  })
  it('não mistura média por idade com limite superior do índice acetabular', () => {
    const c = CFG_QUADRIL_INFANTIL['quadril-infantil']
    const sem = c.medidas(c.inicial, 1, true, {})[0]
    expect(sem.nota).toContain('Sem média')
    const dois = c.medidas(c.inicial, 1, true, { idadeIA: 3 })[0]
    expect(dois.nota).toContain('2 anos')
    expect(dois.nota).toContain('20,0°')
    for (const valor of ['23', '30']) {
      const ia = ref('indice-acetabular', valor)
      expect(ia?.estado).toBeUndefined()
      expect(ia?.texto).toContain('23,5° aos 6 meses')
      expect(ia?.fonte).toContain('438')
      expect(ia?.aviso).toContain('30° nos primeiros anos')
    }
  })
  it('preserva direção dorsal e a escala da régua', () => {
    expect(ref('2.4-tilt-volar', '18', '° dorsal')?.estado).toBe('alterado')
    expect(ref('2.4-tilt-volar', '18', '° volar')?.estado).toBe('normal')
    expect(ref('hva', '—')).toBeNull()
    expect(ref('hva', '0')?.estado).toBe('normal')
    expect(ref('hva', '80')?.barra?.valor).toBeLessThanOrEqual(100)
    expect(expandirLivros('RW43, RWC14')).toBe('Rockwood e Green, cap. 43, Rockwood e Wilkins, cap. 14')
  })
})

describe('Catálogo compartilhado, ajuda e exportações', () => {
  it('cita a página que traz a faixa e não outra página que só traz a média', () => {
    const s = textoReferencia('radio-distal', { id: '2.1-inclinacao-radial', val: '15', un: '°' })
    expect(s).toContain('12 a 30°')
    expect(s).toContain('1826')
    expect(s).not.toContain('595')
  })
  it('não empresta o sentido de um id ambíguo a outra ferramenta', () => {
    expect(textoReferencia('', { id: 'mpta' })).toBe(SEM_REFERENCIA)
    expect(textoReferencia('joelho', { id: 'mpta' })).toContain('87°')
    expect(textoReferencia('radio-distal', { id: 'mpta' })).toBe(SEM_REFERENCIA)
    expect(textoReferencia('cora', { id: 'mpta' })).toContain('852')
  })
  it('não transforma uma média isolada em faixa diagnóstica', () => {
    expect(referenciaMedida('joelho', { id: 'mpta', val: '86', un: '°' })).toEqual(expect.objectContaining({ texto: '87°' }))
    expect(referenciaMedida('joelho', { id: 'mpta', val: '86', un: '°' }).estado).toBeUndefined()
  })
  it('torna toda lacuna explícita e dispensa a medição para consultar a ajuda', () => {
    for (const id of ['desconhecido', 'toString', '__proto__', 'atq-offset']) {
      expect(textoReferencia('atq', { id })).toBe('referência: sem fonte cadastrada')
    }
    expect(textoReferencia('calcaneo', { id: '2.1-bohler' })).toMatch(/^referência: 25 a 40° .*3418/)
  })
  it('conserva a fonte em escala ilustrativa e suspende o veredito', () => {
    const m = { id: '2.3-espaco-tibiofibular', val: '6', un: 'mm' }
    expect(textoReferencia('tornozelo', m, true)).toMatch(/5 mm.*3314.*Calibre/)
    expect(referenciaMedida('tornozelo', m, true).estado).toBeUndefined()
  })
})

it('não atribui a referência da anatomia ao implante nem a TAD completa ao componente em AP', () => {
  const tad = { id: '2.1-tad', val: '12', un: 'mm' }
  expect(textoReferencia('transtrocanterica', { ...tad, rot: 'Ponta-ápice (AP)' })).toBe(SEM_REFERENCIA)
  expect(textoReferencia('transtrocanterica', { ...tad, rot: 'TAD (AP + perfil)' })).toContain('25')
  expect(textoReferencia('transtrocanterica', { id: '2.4-ccd', rot: 'Parafuso × haste' })).toBe(SEM_REFERENCIA)
  expect(textoReferencia('umero-proximal', { id: '2.3-altura-cabeca-tuberculo', rot: 'Placa × tubérculo maior' })).toBe(SEM_REFERENCIA)
})

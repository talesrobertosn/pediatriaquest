import './laudosDeTeste'
import { MedidasImplante } from '../../src/planejador/v2/atq/MedidasImplante'
import { arranjarEtiquetas, legendaPendente } from '../../src/planejador/v2/laudo/disporEtiquetas'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { comReferencia, linhasReferencia } from '../../src/planejador/v2/linhasReferencia'
import { linhasDoRotulo, rotulosCupula } from '../../src/planejador/v2/laudo/referenciaRotulo'
import { SEM_REFERENCIA, textoReferencia } from '../../src/planejador/v2/laudo/referencias'
import { paginarMedidas, pdfComJpeg } from '../../src/planejador/v2/exportar'
import { escolherCaixa } from '../../src/planejador/ui/desenho'
import { referenciaModulo } from '../../src/planejador/ui/referenciaModulo'
import { EscalaExemploCtx, Etiqueta } from '../../src/planejador/v2/VisorSvg'

describe('a medida não se separa da referência na saída', () => {
  it('respeita o meio grau da cúpula e separa a referência angular do diâmetro nominal', () => {
    const { inclinacao, tamanho } = rotulosCupula('54 mm', 40.5)
    expect(inclinacao.texto).toBe('Inclinação 40,5°')
    expect(linhasDoRotulo(inclinacao.ref).join(' ')).toMatch(/30 a 50°.*Campbell.*271/)
    expect(tamanho.texto).toBe('Cúpula 54 mm')
    expect(linhasDoRotulo(tamanho.ref).join(' ')).toBe(SEM_REFERENCIA)
  })
  it('mantém no painel estreito as três etiquetas do plano ativo com suas fontes', () => {
    const html = renderToStaticMarkup(createElement(MedidasImplante, { nome: 'Plano C', cupula: '48 mm', inclinacao: 40.5, haste: '6' }))
    expect(html).toContain('Medidas do implante · Plano C')
    const linhas = html.split('</p>')
    expect(linhas[0]).toMatch(/Inclinação 40,5°.*Campbell.*271/)
    expect(linhas[1]).toContain('Cúpula 48 mm')
    expect(linhas[2]).toContain('Haste 6')
    for (const linha of linhas.slice(1, 3)) {
      expect(linha).toContain(SEM_REFERENCIA)
      expect(linha).not.toContain('Campbell')
    }
  })
  it('a fonte da gota de lágrima sustenta o valor de referência, sem atribuir a tolerância do modelo ao livro', () => {
    const texto = linhasDoRotulo(['radio-distal', '2.7-gota-de-lagrima']).join(' ')
    expect(texto).toContain('cerca de 70°')
    expect(texto).toContain('520')
    expect(texto).not.toContain('60 a 80')
  })
  it('identifica os milímetros aproximados sem perder a referência na imagem', () => {
    const etiqueta = createElement(Etiqueta, { p: { x: 10, y: 20 }, k: 1, referencia: 'sem', children: ['Haste ', 350, ' mm'] })
    const render = (value: boolean) => renderToStaticMarkup(createElement(EscalaExemploCtx.Provider, { value }, etiqueta))
    expect(render(true)).toContain('≈ Haste 350 mm')
    expect(render(true)).toContain(SEM_REFERENCIA)
    expect(render(false)).not.toContain('≈')
  })
  it('sobre a radiografia fica só o valor; a referência vai na dica, sem tapar a imagem', () => {
    const svg = renderToStaticMarkup(createElement(Etiqueta, { p: { x: 30, y: 80 }, k: 1, referencia: 'sem', children: '32 mm' }))
    expect(svg).not.toContain('<tspan')
    expect(svg).not.toContain('[1]')
    expect(svg).toContain(`<title>${SEM_REFERENCIA}</title>`)
    expect(legendaPendente).toBe('[1] ' + SEM_REFERENCIA)
  })
  it.each([180, 350, 960])('acomoda etiquetas agrupadas sem sobreposição em largura de %i', w => {
    const caixas = Array.from({ length: 14 }, (_, i) => ({ x: w - i, y: 0, w: i ? 61 : 215, h: i === 2 ? 55 : 15 }))
    const pos = arranjarEtiquetas(caixas, { x: 0, y: 0, w, h: 340 }, 5)
    expect(pos.length).toBe(caixas.length)
    for (const [i, a] of pos.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= 340).toBe(true)
      for (const b of pos.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
    }
  })
  it('separa o catálogo PHILOS da posição radiográfica da placa e não generaliza para outro implante', () => {
    const r = (rot: string) => textoReferencia('umero-proximal', { rot, un: 'mm' })
    expect(r('DePuy Synthes · PHILOS Long 3,5')).toMatch(/268 mm.*p. 1/)
    expect(r('Placa × tubérculo maior')).toMatch(/5 mm.*1369/)
    expect(r('Outra placa')).toBe(SEM_REFERENCIA)
  })
  it('o eixo interno usa a mesma referência no joelho, no relatório e no visor', () => {
    const medida = { id: 'hka-interno', rot: 'Eixo do membro', val: '175,2', un: '°' }
    const [linha] = linhasReferencia('joelho', [medida])
    expect(linha).toContain('175,2°')
    expect(linha).toContain('referência:')
    expect(linha).toMatch(/p\. \d/)
    expect(linha).not.toContain(' · ')
    expect(linhasDoRotulo(['joelho', 'hka-interno']).join(' ')).toBe(textoReferencia('joelho', medida))
    expect(referenciaModulo({ chave: 'hto', escala: { tipo: 'estimada', texto: '' } }, 'HKA')).toBe(textoReferencia('joelho', medida))
  })
  it('indica escala de exemplo ao comparar discrepância e não inventa alvo de osteotomia', () => {
    const linha = comReferencia('Discrepância 4,0 mm', 'quadril', { id: 'atq-discrepancia', un: 'mm' }, true)
    expect(linha).toContain('Campbell')
    expect(linha).toMatch(/calibr/i)
    expect(comReferencia('Cunha 8 mm', 'osteotomia')).toContain(SEM_REFERENCIA)
    expect(linhasReferencia('teste', [{ rot: 'A', val: '—' }])).toEqual([])
  })
  it('mantém a fonte nas etiquetas SVG e reserva toda a altura do rótulo na ATQ', () => {
    const svg = renderToStaticMarkup(createElement(Etiqueta, { p: { x: 20, y: 50 }, k: 1, referencia: ['quadril', 'inclinacao-cupula'], children: '40°' }))
    expect(svg).toContain('referência:')
    expect(svg).not.toContain('tspan')
    const caixa = escolherCaixa({ x: 190, y: 296 }, 120, 360, 300, [], 4, undefined, 74)
    expect(caixa.h).toBe(74)
    expect(caixa.y + caixa.h).toBeLessThanOrEqual(296)
  })
  it('preserva a fonte da inclinação radial no relatório e no rótulo', () => {
    const id = '2.1-inclinacao-radial'
    const ref = linhasDoRotulo(['radio-distal', id]).join(' ')
    expect(ref).not.toBe(SEM_REFERENCIA)
    expect(linhasReferencia('radio-distal', [{ rot: 'Inclinação radial', val: '22', un: '°', ajuda: { id } }])[0]).toContain(ref.replace(/ · /g, ', '))
  })
})

describe('relatório com muitas referências', () => {
  it('mantém os blocos na ordem e sem omissão na virada da página', () => {
    const itens = Array.from({ length: 47 }, (_, n) => ['medida ' + n, 'fonte ' + n])
    const paginas = paginarMedidas(itens, 3, 8)
    expect(paginas.length).toBeGreaterThan(1)
    expect(paginas.flat(2)).toEqual(itens)
    expect(paginarMedidas([['a'], ['b']], 3, 8)).toHaveLength(1)
    expect(paginarMedidas([['a', 'b', 'c', 'd']], 1, 2).flat(3)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('cada página tem seu JPEG e todos os objetos podem ser localizados', () => {
    const pdf = Buffer.from(pdfComJpeg(Array(4).fill('data:image/jpeg;base64,/9j/2Q=='), 1240, 1754)).toString('latin1')
    expect(pdf).toContain('/Count 4')
    expect(pdf.match(/\/Subtype \/Image/g)).toHaveLength(4)
    const pos = Number(/startxref\n(\d+)/.exec(pdf)![1])
    const indice = [...pdf.slice(pos).matchAll(/(\d{10}) 00000 n /g)]
    expect(indice).toHaveLength(14)
    indice.forEach(([_, ref], i) => expect(pdf.slice(Number(ref))).toMatch(new RegExp('^' + (i + 1) + ' 0 obj')))
  })
})

describe('a mesma grandeza no desenho, na síntese e na comparação exportada', () => {
  it.each([
    ['transtrocanterica', '2.1-tad', 'Ponta-ápice (AP)', '27', 'mm'],
    ['transtrocanterica', '2.1-tad', 'Ponta-ápice no perfil', '27', 'mm'],
    ['transtrocanterica', '2.4-ccd', 'Parafuso × haste', '115', '°'],
    ['umero-proximal', '2.3-altura-cabeca-tuberculo', 'Placa × tubérculo maior', '-3', 'mm'],
  ])('não avalia %s · %s quando a ajuda descreve outra medida (%s)', async (rota, id, rot, val, un) => {
    const { avaliarLaudo } = await import('../../src/planejador/v2/laudo/avaliar')
    const { LAUDOS } = await import('../../src/planejador/v2/laudo/dados')
    const { referenciaLinha } = await import('../../src/planejador/v2/laudo/prontuario')
    const r = avaliarLaudo(LAUDOS[rota], [{ id, rot, val, un }])
    expect(r.linhas[0].val).toBe(val)
    expect(referenciaLinha(rota, r.linhas[0])).toBe(SEM_REFERENCIA)
    expect(r.linhas[0].status).toBe('sem-referencia')
    expect(r.sintese.status).toBe('sem-referencia')
    expect(r.sintese.porque).toBe('')
  })
  it('continua avaliando a soma AP e perfil mesmo quando há outra linha só da AP', async () => {
    const { avaliarLaudo } = await import('../../src/planejador/v2/laudo/avaliar')
    const { LAUDOS } = await import('../../src/planejador/v2/laudo/dados')
    const m = { id: '2.1-tad', un: 'mm' }
    const r = avaliarLaudo(LAUDOS.transtrocanterica, [
      { ...m, rot: 'Ponta-ápice (AP)', val: '12' }, { ...m, rot: 'TAD (AP + perfil)', val: '32' },
    ])
    expect(r.linhas.find(l => l.rot === 'Ponta-ápice (AP)')?.status).toBe('sem-referencia')
    expect(r.linhas.find(l => l.rot === 'TAD (AP + perfil)')?.status).toBe('alterado')
  })
  it('leva a fonte do ângulo nominal do implante ao SVG e mantém o genérico pendente', async () => {
    const { AnguloMolde } = await import('../../src/planejador/v2/moldes/implantes')
    const props = { v: { x: 100, y: 100 }, u1: { x: 1, y: 0 }, u2: { x: -1, y: 1 }, k: 1 }
    const generico = renderToStaticMarkup(createElement(AnguloMolde, props))
    expect(generico).toContain(SEM_REFERENCIA)
    const dhs = renderToStaticMarkup(createElement(AnguloMolde, { ...props, referencia: ['transtrocanterica', 'dhs-502'] }))
    expect(dhs).toContain('135°')
    expect(dhs).toContain('Traumédica')
    expect(dhs).not.toContain('<tspan')
  })
  it('exporta cada comparação na mesma linha que sua referência ou pendência', async () => {
    const { comReferenciaATQ, comReferenciaTT, exportarComparacao } = await import('../../src/planejador/v2/laudo/referenciaComparacao')
    const linhas = exportarComparacao([
      comReferenciaATQ({ rot: 'Inclinação da cúpula', plano: '42°', pos: '41°' }),
      comReferenciaTT({ rot: 'Ponta–ápice na AP', plano: '10 mm', pos: '12 mm', conferir: true }),
    ])
    expect(linhas[0]).toMatch(/42° → 41°.*30 a 50°.*271/)
    expect(linhas[1]).toContain('10 mm → 12 mm (conferir) · ' + SEM_REFERENCIA)
  })
})

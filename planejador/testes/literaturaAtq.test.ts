import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { avaliar } from '../../src/planejador/nucleo/plano'
import { desserializar } from '../../src/planejador/nucleo/historico'
import { LiteraturaAtq } from '../../src/planejador/v2/atq/LiteraturaAtq'
import { bloqueioComparacao, compararPlanoPos, sinteseComparacao } from '../../src/planejador/v2/atq/comparar'

const ler = (sufixo = '') => desserializar(readFileSync(resolve(__dirname, '../public/casos', 'atq-direita-autor' + sufixo + '.plano.json'), 'utf8')).planos[0]!
const pre = ler(), pos = ler('-pos'), av = avaliar(pre), avPos = avaliar(pos)
const painel = (passo: number, exemplo = false) => renderToStaticMarkup(createElement(LiteraturaAtq, { passo, av, exemplo }))

describe('Literatura da ATQ aplicada ao caso do autor', () => {
  it('separa a orientação por etapa e distingue acerto exato de margem de um tamanho', () => {
    for (const [i, trecho] of ['25 mm', 'tuberosidades isquiáticas', 'espinopélvica', '94% e 80%'].entries()) {
      const html = painel(i)
      expect(html).toContain(trecho)
      expect(html).toContain('https://pubmed.ncbi.nlm.nih.gov/')
      expect(html).toContain('conferir')
    }
    expect(painel(3)).toContain('60% das cúpulas e 44% das hastes')
    expect(painel(3)).toContain('DeLee')
  })

  it('usa o corte do plano e não atribui valor ao corte realizado nem à escala de exemplo', () => {
    const corte = Math.abs(av.haste!.distanciaCorteTrocanterMm!).toFixed(1).replace('.', ',') + ' mm'
    expect(painel(2)).toContain(corte)
    expect(painel(2, true)).not.toContain('pelo eixo femoral')
    const linhas = compararPlanoPos(pre, av, pos, avPos)
    expect(linhas.every(l => l.fonte[0] && l.fonte[1] > 0)).toBe(true)
    expect(linhas.find(l => l.rot.startsWith('Corte'))?.pos).toBe('—')
    expect(linhas.find(l => l.rot === 'Haste')?.incomparavel).toBe(true)
    expect(linhas.find(l => l.rot === 'Anteversão')?.plano).not.toContain('15')
  })

  it('mostra o sentido das diferenças pequenas sem as chamar de erro de medida', () => {
    const p = ler('-pos')
    p.cupula!.inclinacao = pre.cupula!.inclinacao + 1
    const s = sinteseComparacao(av, avaliar(p), pre, p)
    expect(s.difere.join(' ')).toContain('+1,0 °')
    expect(s.bate.join(' ')).not.toMatch(/erro|haste/)
    expect(s.bate.join(' ')).toContain('48 mm')
  })

  it('não mistura referências de discrepância ou do offset acetabular', () => {
    const p = ler('-pos')
    delete p.marcos.D.trocanterMenor
    p.marcos.lagrimaMedialD = p.marcos.lagrimaD
    const a = avaliar(p)
    const linhas = compararPlanoPos(pre, av, p, a)
    expect(linhas.find(l => l.rot === 'Discrepância')?.nota).toContain('centro da cabeça')
    expect(linhas.find(l => l.rot === 'Offset global')?.incomparavel).toBe(true)
    const s = sinteseComparacao(av, a, pre, p)
    expect([...s.bate, ...s.difere].join(' ')).not.toMatch(/discrepância|offset global|distância do centro/)
  })

  it('preserva os artigos sem atribuir corte ou comparação genérica ao catálogo', () => {
    const html = renderToStaticMarkup(createElement(LiteraturaAtq, { passo: 2, av, exemplo: false, catalogo: true }))
    expect(html).toContain('espinopélvica')
    expect(html).not.toContain('Corte planejado em relação')
    const catalogo = { ...pre, catalogoAtq: {} }
    expect(bloqueioComparacao(catalogo, pos)).toContain('catálogo')
    expect(compararPlanoPos(catalogo, av, pos, avPos)).toEqual([])
    expect(sinteseComparacao(av, avPos, pre, { ...pos, catalogoAtq: {} })).toEqual({ bate: [], difere: [] })
  })

  it('exige escala medida em ambas as imagens mesmo com milímetros válidos', () => {
    const provisoria = { ...pos, calibracao: { ...pos.calibracao, metodo: 'magnificacao-presumida' as const } }
    expect(compararPlanoPos(pre, av, provisoria, avPos)).toEqual([])
    const estimada = { ...pre, calibracao: { ...pre.calibracao, descricao: 'Escala estimada' } }
    expect(sinteseComparacao(av, avPos, estimada, pos)).toEqual({ bate: [], difere: [] })
  })

  it('suspende a comparação para lados, unidades e escalas incompatíveis', () => {
    const p = ler('-pos')
    p.lado = 'E'
    expect(bloqueioComparacao(pre, p)).toContain('lado')
    p.lado = 'D'
    p.calibracao.metodo = 'nenhuma'
    expect(compararPlanoPos(pre, av, p, avaliar(p))).toEqual([])
    expect(sinteseComparacao(av, avaliar(p), pre, p)).toEqual({ bate: [], difere: [] })
    const ampliacao: typeof pre = { ...pre, calibracao: { ...pre.calibracao, metodo: 'magnificacao-presumida' } }
    expect(compararPlanoPos(ampliacao, av, pos, avPos)).toEqual([])
    expect(sinteseComparacao(av, avPos, pre, { ...pos, calibracao: ampliacao.calibracao })).toEqual({ bate: [], difere: [] })
    const hipotese = { ...pos, calibracao: { ...pos.calibracao, descricao: 'Hipótese de escala pela última fresa' } }
    expect(sinteseComparacao(av, avPos, pre, hipotese)).toEqual({ bate: [], difere: [] })
    expect(compararPlanoPos(pre, av, hipotese, avPos)).toEqual([])
    expect(bloqueioComparacao(pre, { ...pos, calibracao: { ...pos.calibracao, descricao: 'hipotética' } })).toContain('calibração')
  })
})

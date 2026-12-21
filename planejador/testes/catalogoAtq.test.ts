import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { calibrarPorDistancia } from '../../src/planejador/nucleo/calibracao'
import { avaliar, planoVazio } from '../../src/planejador/nucleo/plano'
import { desfazer, iniciar, refazer, registrar } from '../../src/planejador/nucleo/historico'
import {
  LINHAS, avisosCatalogo, catalogoDo, fonteRegistro, fontes, linhasCatalogo, referencia, resolver, type PlanoComCatalogo,
} from '../../src/planejador/nucleo/implantes/catalogo'
import { alvoCatalogo, catalogoForaDaImagem, moldeCatalogo } from '../../src/planejador/nucleo/implantes/catalogo/molde'
import { LaudoCatalogo, SeletorCatalogo } from '../../src/planejador/v2/atq/CatalogoAtq'

const haste = { empresa: 'Víncula', linha: 'nacionais/vincula-maxima', referencia: '04.30.02.37002' }
const cupula = { empresa: 'Baumer', linha: 'nacionais/baumer-alock', referencia: '355.54' }
function caso(): PlanoComCatalogo {
  return {
    ...planoVazio(),
    calibracao: calibrarPorDistancia({ x: 0, y: 0 }, { x: 40, y: 0 }, 20),
    haste: { origem: { x: 100, y: 100 }, modelo: 'sem genérico', angulo: 0, variante: 'std', colo: 0, cabecaMm: 0, tamanho: '' },
    cupula: { centro: { x: 400, y: 50 }, modelo: 'sem genérico', tamanho: '', inclinacao: 0 },
    catalogoAtq: { haste, cúpula: cupula },
  }
}

describe('Catálogo de fabricantes da ATQ', () => {
  it('cada linha tem página de catálogo ou registro eletrônico e tamanhos identificáveis', () => {
    expect(new Set(LINHAS.map(l => l.id)).size).toBe(LINHAS.length)
    expect(new Set(LINHAS.map(l => l.fabricante)).size).toBeGreaterThanOrEqual(6)
    let total = 0
    for (const l of LINHAS) {
      expect(l.data).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(l.url).toMatch(/^https:\/\//)
      if (!l.pagina) {
        expect(l.baseDados).toBeTruthy()
        for (const t of l.tamanhos) {
          expect(t.codigo).toBeTruthy()
          if (l.anvisa) expect(l.anvisa).toMatch(/^\d{11}$/)
          else {
            expect(t.udi).toMatch(/^\d{14}$/)
            expect(fonteRegistro(l, t)).toContain('identifiers.id:' + t.udi)
          }
        }
      }
      for (const f of fontes(l)) { expect(f.url).toMatch(/^https:\/\//); expect(f.pagina).toBeGreaterThan(0) }
      const ids = l.tamanhos.map(referencia)
      expect(new Set(ids).size, l.nome).toBe(ids.length)
      total += ids.length
      for (const t of l.tamanhos) {
        const escolha = { empresa: l.fabricante, linha: l.id, referencia: referencia(t), colo: t.colos?.[0]?.variacaoMm }
        expect(resolver(l.tipo, escolha)?.tamanho.tamanho).toBe(t.tamanho)
        if (l.tipo === 'haste' && !t.comprimentoMm) expect(avisosCatalogo({ haste: escolha }).join()).toContain('Molde da haste indisponível')
        else if (l.tipo === 'haste') expect(t.comprimentoMm).toBeGreaterThan(0)
        if (l.tipo === 'cúpula') expect(t.diametroExternoMm).toBeGreaterThan(0)
        if (l.tipo === 'cabeça') expect(t.diametroMm).toBeGreaterThan(0)
      }
    }
    expect(total).toBeGreaterThanOrEqual(852)
  })
  it('usa o diâmetro externo do PINNACLE e não inventa comprimento de CORAIL', () => {
    const empresa = 'J&J DePuy Synthes'
    const h = { empresa, linha: 'internacionais/j-j-corail-amt-ks-135-padrao-sem-colar', referencia: '3L92509' }
    const c = { empresa, linha: 'internacionais/j-j-pinnacle-gription-100', referencia: '1217-31-062' }
    const selecao = { haste: h, cúpula: c }
    const desenho = moldeCatalogo({ ...caso(), catalogoAtq: selecao })
    expect(resolver('haste', h)?.tamanho).toMatchObject({ tamanho: '9', anguloColoDiafiseGraus: 135 })
    expect(desenho.arcos[0].raio).toBe(62)
    expect(desenho.segmentos.map(x => x.tipo)).toEqual(['face'])
    const laudo = linhasCatalogo(selecao).join()
    expect(laudo).toContain('UDI 10603295168751')
    expect(laudo).toContain('Comprimento da haste não publicado')
    expect(laudo).not.toContain('undefined')
  })
  it('identifica a M/L Taper por código e exclui os dois códigos do evento FDA 92889', () => {
    const h = { empresa: 'Zimmer Biomet', linha: 'internacionais/zimmer-ml-taper', referencia: '00-7711-011-00' }
    const item = resolver('haste', h)
    expect(item?.tamanho).toMatchObject({ tamanho: '11', udi: '00889024131828' })
    expect(item?.linha.tamanhos).toHaveLength(40)
    expect(item?.tamanho.comprimentoMm).toBeUndefined()
    for (const referencia of ['00-7711-004-40', '00-7711-006-40']) {
      expect(resolver('haste', { ...h, referencia })).toBeUndefined()
    }
  })
  it('ignora dados de procedência incorreta ou códigos injetados', () => {
    expect(resolver('haste', { ...haste, empresa: 'Outra' })).toBeUndefined()
    expect(resolver('haste', { ...haste, referencia: 'não existe' })).toBeUndefined()
    expect(resolver('cúpula', haste)).toBeUndefined()
  })
  it('só desenha dimensões publicadas, respeita escala, lado e alças', () => {
    const p = caso(), d = moldeCatalogo(p)
    expect(d.arcos[0].raio).toBe(54)
    expect(d.segmentos.find(x => x.tipo === 'comprimento')?.b).toEqual({ x: 100, y: 398 })
    expect(d.segmentos.find(x => x.tipo === 'largura')).toBeUndefined()
    expect(d.segmentos.find(x => x.tipo === 'colo')).toBeUndefined()
    expect(d.segmentos.find(x => x.tipo === 'offset')?.b.x).toBe(175)
    expect(moldeCatalogo({ ...p, lado: 'E' }).segmentos.find(x => x.tipo === 'offset')?.b.x).toBe(25)
    expect(alvoCatalogo(p, { x: 100, y: 398 }, 3)).toBe('haste.alca')
    expect(alvoCatalogo(p, { x: 100, y: 270 }, 3)).toBe('haste')
    expect(alvoCatalogo(p, { x: 400, y: 50 }, 3)).toBe('cupula')
  })
  it('aceita a cabeça protética medida e recusa a ampliação presumida do calibrador de ATQ', () => {
    const p = caso()
    expect(moldeCatalogo({ ...p, calibracao: { ...p.calibracao, metodo: 'cabeca-protese' } }).arcos[0].raio).toBe(54)
    expect(moldeCatalogo({ ...p, calibracao: { ...p.calibracao, metodo: 'magnificacao-presumida' } })).toEqual({ segmentos: [], arcos: [] })
  })
  it('oculta o molde sem escala real ou em caso com escala hipotética', () => {
    const p = caso()
    for (const calibracao of [planoVazio().calibracao, ...['escala hipotética', 'Hipótese de escala transferida', 'Escala estimada', 'Última fresa', 'Escala de exemplo'].map(descricao => ({ ...p.calibracao, descricao })), { ...p.calibracao, mmPorPx: NaN }]) {
      expect(moldeCatalogo({ ...p, calibracao })).toEqual({ segmentos: [], arcos: [] })
    }
  })
  it('não simula redução ou cobertura com a geometria genérica e detecta recorte', () => {
    const p = caso()
    expect(avaliar(p).reducao).toBeUndefined()
    expect(avaliar(p).cupula).toBeUndefined()
    expect(catalogoForaDaImagem(p, 430, 400)).toBe(true)
    p.cupula!.centro.y = 80
    expect(catalogoForaDaImagem(p, 500, 400)).toBe(false)
    expect(catalogoForaDaImagem(p, 500, 350)).toBe(true)
  })
  it('a cúpula Trident II usa o diâmetro externo, distinto do tamanho nominal', () => {
    const p = caso()
    p.catalogoAtq = { cúpula: { empresa: 'Stryker', linha: 'internacionais/trident-ii-tritanium-clusterhole', referencia: '702-04-46C' } }
    expect(moldeCatalogo(p).arcos[0].raio).toBe(46.5)
  })
  it('mantém o conflito do offset da Taper e não desenha a haste pendente', () => {
    const t = { ...haste, linha: 'nacionais/vincula-taper-135', referencia: '04.30.96.37510' }
    expect(resolver('haste', t)?.tamanho.offsetMm).toBeUndefined()
    expect(avisosCatalogo({ haste: t }).join()).toContain('37,5')
    const m = { ...haste, linha: 'nacionais/vincula-micro-porous', referencia: '09.30.99.00010' }
    expect(moldeCatalogo({ ...caso(), catalogoAtq: { haste: m } }).segmentos).toEqual([])
  })
  it('não oferece colo zero inexistente e acompanha o offset efetivo da ACTIS', () => {
    const a = { empresa: 'J&J DePuy Synthes', linha: 'internacionais/actis-com-colar-offset-padrao', referencia: '101011005' }
    expect(resolver('haste', a)).toBeUndefined()
    expect(resolver('haste', { ...a, colo: 0 })).toBeUndefined()
    expect(resolver('haste', { ...a, colo: 1.5 })?.tamanho.offsetMm).toBe(34)
    expect(resolver('haste', { ...a, colo: 5 })?.tamanho.offsetMm).toBe(36)
    const sel = {
      haste: { ...a, colo: 5 },
      cabeça: { empresa: 'Víncula', linha: 'nacionais/vincula-forte', referencia: '04.04.09.32003' },
    }
    expect(avisosCatalogo(sel).join()).toContain('variação de colo')
    expect(linhasCatalogo(sel).join()).toContain('Ø 32 mm')
  })
  it('detecta discordância entre cúpula, inserto e cabeça', () => {
    const avisos = avisosCatalogo({
      cúpula: { empresa: 'Víncula', linha: 'nacionais/vincula-md-acetabular', referencia: '04.01.26.54039' },
      inserto: { empresa: 'Víncula', linha: 'nacionais/vincula-md-delta', referencia: '04.13.08.35028' },
      cabeça: { empresa: 'Víncula', linha: 'nacionais/vincula-forte', referencia: '04.04.09.32002' },
    })
    expect(avisos.filter(a => a.includes('incompatíveis'))).toHaveLength(2)
  })
  it('mantém as escolhas no histórico e no JSON e inclui os códigos no laudo', () => {
    const h = registrar(iniciar(planoVazio()), caso())
    expect(catalogoDo(desfazer(h).presente)).toBeUndefined()
    const selecao = catalogoDo(JSON.parse(JSON.stringify(refazer(desfazer(h)).presente)))!
    const laudo = renderToStaticMarkup(createElement(LaudoCatalogo, { selecao }))
    expect(laudo).toContain('Víncula Máxima primária')
    expect(laudo).toContain('355.54')
    expect(linhasCatalogo(selecao).join()).toContain('Empresas diferentes')
    const painel = renderToStaticMarkup(createElement(SeletorCatalogo, { selecao, escala: true, mudar: () => {} }))
    expect(painel).toContain('não publicado')
    expect(painel).toContain('149 mm')
    expect(painel).toContain('#page=6')
  })
})

import { ConsultaSuprimed } from '../../src/planejador/v2/fraturas/ConsultaSuprimed'
import placaL from '../../src/planejador/nucleo/implantes/catalogo/trauma/traumedica-placa-l.json'
import placaT from '../../src/planejador/nucleo/implantes/catalogo/trauma/traumedica-placa-t.json'
import hpf2 from '../../src/planejador/nucleo/implantes/catalogo/trauma/traumedica-hpf2.json'
import titanio from '../../src/planejador/nucleo/implantes/catalogo/trauma/traumedica-hpf2-titanio.json'

describe('Linhas distribuídas pela Suprimed Implantes', () => {
  const empresa = 'Suprimed Implantes'
  it('distingue a distribuidora do fabricante e restringe o filtro às famílias listadas', () => {
    const s = { haste: { ...haste, empresa } }
    expect(resolver('haste', s.haste)?.linha.fabricante).toBe('Víncula')
    expect(resolver('cúpula', { ...cupula, empresa })).toBeUndefined()
    expect(linhasCatalogo(s).join()).toContain('Suprimed Implantes')
    expect(linhasCatalogo(s).join()).toContain('Víncula Máxima')
  })
  it('não trata os tamanhos agrupados do inserto como seu diâmetro externo', () => {
    const inserto = { empresa, linha: 'nacionais/vincula-phenom-poly-ii', referencia: '04.13.28.28052' }
    expect(resolver('inserto', inserto)?.tamanho.grupo).toBe('50/52')
    expect(moldeCatalogo({ ...caso(), catalogoAtq: { inserto } }).arcos).toHaveLength(0)
    expect(avisosCatalogo({ inserto, cúpula: cupula }).join()).toContain('fora do grupo')
  })
  it('mantém os 56 códigos para consulta sem duplicar a escolha do implante', () => {
    const h = renderToStaticMarkup(createElement(ConsultaSuprimed, { tipo: 'haste' }))
    const p = renderToStaticMarkup(createElement(ConsultaSuprimed, { tipo: 'placa' }))
    expect(h + p).not.toContain('<select')
    for (const l of [hpf2, titanio]) {
      expect(h).toContain(l.urlDistribuidora)
      for (const item of [...l.hastes, ...l.parafusos]) expect(h).toContain(item.codigo)
    }
    for (const l of [placaL, placaT]) {
      expect(p).toContain(l.urlDistribuidora)
      for (const item of l.tamanhos) expect(p).toContain(item.codigo)
    }
  })
  it('não infere o material pelos tamanhos do caso 11 × 170 e 85', () => {
    for (const [linha, haste, parafuso] of [[hpf2, '450111170', '450810085'], [titanio, '1040411170', '1040910085']] as const) {
      expect(linha.hastes.find(t => t.diametroMm === 11 && t.comprimentoMm === 170)?.codigo).toBe(haste)
      expect(linha.parafusos.find(t => t.comprimentoMm === 85)?.codigo).toBe(parafuso)
    }
    expect(hpf2.material).not.toBe(titanio.material)
  })
  it('distingue lado, tipo e comprimento nas 28 placas de pequenos fragmentos', () => {
    const placasTibiais = [...placaL.tamanhos, ...placaT.tamanhos]
    expect(new Set(placasTibiais.map(t => t.codigo)).size).toBe(28)
    expect(placasTibiais.find(t => t.codigo === '434403')).toMatchObject({ lado: 'direita', furos: 3, comprimentoMm: 69 })
    expect(placasTibiais.find(t => t.codigo === '434714')).toMatchObject({ lado: 'esquerda', furos: 14, comprimentoMm: 271 })
  })
})

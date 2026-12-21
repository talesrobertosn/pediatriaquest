import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { larguraPadrao, limitarLargura } from '../../src/planejador/v2/Painel'
import { ferramentasDaLista } from '../../src/planejador/v2/catalogo/casos'
import { RADIOGRAFIA } from '../../src/planejador/v2/catalogo/radiografia'
import { decidirRegiao, grupoDaRegiao } from '../../src/planejador/v2/motor/reconhecerRegiao'
import { enterDisponivel } from '../../src/planejador/v2/fraturas/PainelAlvo'
import { moverMira } from '../../src/planejador/v2/fraturas/MiraManual'
import { cfgPropria, CONFIGS_FRATURA, FraturaTela } from '../../src/planejador/v2/fraturas/Fratura'
import { dadosDiscussaoRD, medidasParciaisRD } from '../../src/planejador/v2/fraturas/medidasParciaisRD'

const ferramentas = ferramentasDaLista()
const ferramenta = (rota: string) => ferramentas.find(c => c.rota === rota)!
const cfg = CONFIGS_FRATURA['radio-distal']
const rx = { url: 'blob:local', w: 900, h: 760, nome: 'local.dcm', mmPorPx: 0.2 }

describe('Marcação na radiografia própria', () => {
  it('amplia o painel em notebooks e telas grandes, preservando o ajuste manual', () => {
    expect([1280, 1440, 1920].map(larguraPadrao)).toEqual([461, 518, 580])
    expect(limitarLargura(375, 1280)).toBe(375)
  })

  it('especifica a radiografia de todas as ferramentas de upload', () => {
    for (const { rota } of ferramentas) expect(RADIOGRAFIA[rota], rota).toBeTruthy()
  })

  it('separa a região reconhecida da escolha da ferramenta e da incidência', () => {
    const grupo = grupoDaRegiao(ferramenta('quadril').regiao)
    expect(decidirRegiao([{ grupo, p: 0.29 }]).alta).toBeNull()
    expect(decidirRegiao([{ grupo, p: 0.85 }]).alta).toBe(grupo)
    expect(grupoDaRegiao(ferramenta('colo-femur').regiao)).toBe(grupo)
    expect(RADIOGRAFIA.quadril).not.toEqual(RADIOGRAFIA['colo-femur'])
  })

  it('reserva o Enter para a ação em foco e para diálogos abertos', () => {
    const evento = { key: 'Enter' } as KeyboardEvent
    const querySelector = vi.fn().mockReturnValue(null)
    vi.stubGlobal('document', { querySelector })
    try {
      expect(enterDisponivel(evento)).toBe(true)
      expect(enterDisponivel({ ...evento, defaultPrevented: true } as KeyboardEvent)).toBe(false)
      expect(enterDisponivel({ ...evento, repeat: true } as KeyboardEvent)).toBe(false)
      expect(enterDisponivel({ ...evento, target: { tagName: 'BUTTON' } } as unknown as KeyboardEvent)).toBe(false)
      querySelector.mockReturnValue({})
      expect(enterDisponivel(evento)).toBe(false)
      expect(querySelector).toHaveBeenCalledWith(expect.stringContaining('role="dialog"'))
      expect(querySelector).toHaveBeenCalledWith(expect.stringContaining(':not(.v-pop-punho)'))
    } finally { vi.unstubAllGlobals() }
  })

  it('mantém a mira no campo da imagem, com passo fino e acelerado', () => {
    const p = { x: 1, y: 1 }
    expect(moverMira(p, 'ArrowDown', false, 900, 760)).toEqual({ x: 1, y: 2 })
    expect(moverMira(p, 'ArrowUp', true, 900, 760)).toEqual({ x: 1, y: 0 })
    expect(moverMira({ x: 899, y: 0 }, 'ArrowRight', true, 900, 760).x).toBe(899)
  })

  it.each([['medir', 2], ['planejar', 3]] as const)('bloqueia o avanço antes de declarar a vista no modo %s', (modo, bloqueados) => {
    vi.stubGlobal('localStorage', { getItem: () => modo, setItem: () => undefined })
    let h: string
    try {
      h = renderToStaticMarkup(createElement(FraturaTela, {
        c: cfgPropria(cfg, rx), rota: 'radio-distal', chave: 'radio-distal', propria: true, aoAbrir: async () => {},
      }))
    } finally { vi.unstubAllGlobals() }
    expect(h).toContain('Escolha a incidência')
    expect(h).not.toContain('sugestão, a confirmar')
    expect(h).not.toContain('Posicionar com o teclado')
    expect(h).not.toContain('Usar escala DICOM')
    expect(h.match(/class="v-passo[^"]*"[^>]* disabled/g)).toHaveLength(bloqueados)
  })

  it('distingue a calibração no paciente da estimativa do detector e exige pontos reais', () => {
    expect(cfgPropria(cfg, rx).escalaDicom).toBeUndefined()
    expect(cfgPropria(cfg, { ...rx, dicomCalibradoNoPaciente: true }).escalaDicom).toBe(0.2)
    expect(cfgPropria(cfg, { ...rx, dicomCalibradoNoPaciente: true, mmPorPx: NaN }).escalaDicom).toBeUndefined()
    const itens = cfg.medidas(cfg.inicial, 0.2, true, {})
    const postos = new Set(['eixoA', 'eixoB', 'estiloide', 'cabecaUlna'])
    const articulares = new Set(['eixoA', 'eixoB', 'degA', 'degB'])
    const semEixo = new Set(['estiloide', 'cantoUlnar', 'degA', 'degB'])
    expect(dadosDiscussaoRD(cfg.inicial, 'ap', semEixo, 0.2, 'ap', false, true).medidas.degrauArticularMm).toBeUndefined()
    expect(dadosDiscussaoRD(cfg.inicial, 'ap', articulares, 0.2, 'ap', false, true).medidas.degrauArticularMm).toBeTypeOf('number')
    expect(dadosDiscussaoRD(cfg.inicial, 'ap', articulares, 0.2, 'ap', false).medidas.degrauArticularMm).toBeUndefined()
    expect(medidasParciaisRD(itens, 'ap', postos, 'ap', true).map(m => m.rot)).toEqual(['Altura radial'])
    expect(medidasParciaisRD(itens, 'ap', postos, 'ap')).toEqual([])
    expect(medidasParciaisRD(itens, 'ap', new Set(), 'ap', true)).toEqual([])
  })
})

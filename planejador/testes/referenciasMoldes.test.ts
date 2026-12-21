import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { placasOlecrano } from '../../src/planejador/nucleo/implantes/placasOlecrano'
import { placasTibiais } from '../../src/planejador/nucleo/implantes/placasPlanalto'
import { linhasDoRotulo } from '../../src/planejador/v2/laudo/referenciaRotulo'
import { SEM_REFERENCIA, referenciaMedida, textoReferencia } from '../../src/planejador/v2/laudo/referencias'

describe('Referências de catálogo nos novos moldes', () => {
  it.each([
    ['umero-proximal', 'philos-long', '268 mm', 'p. 1'],
    ['radio-distal', 'aptus-adaptive', '23 × 50 mm', 'p. 45'],
    ['radio-distal', 'aptus-fpl', '25 × 50 mm', 'p. 44'],
    ['tornozelo', 'aptus-fibula', '93 × 23 mm', 'p. 132'],
    ['tornozelo', 'tubular-fibula', '5 a 12 furos', 'p. 1'],
    ['clavicula', 'aptus-clavicula', '84 mm', 'p. 108'],
    ['clavicula', 'aptus-parafuso', '8 a 36 mm', 'p. 105'],
    ['transtrocanterica', 'hpf2', '130°', 'p. 5'],
    ['transtrocanterica', 'hpf2-cefalico', '80 a 130 mm', 'p. 9'],
    ['transtrocanterica', 'hpf2-bloqueio', '30 a 80 mm', 'p. 9'],
    ['transtrocanterica', 'dhs-502', '135°', 'p. 5'],
    ['transtrocanterica', 'dhs-cefalico', '50 a 105 mm', 'p. 8–9'],
  ])('%s · %s apresenta a cota e a página sem classificar a anatomia', (rota, id, cota, pagina) => {
    const texto = linhasDoRotulo([rota, id]).join(' ')
    expect(texto).toContain(cota)
    expect(texto).toContain(pagina)
    expect(referenciaMedida(rota, { faixa: id }).estado).toBeUndefined()
    expect(textoReferencia('outra-rota', { id })).toBe(SEM_REFERENCIA)
  })
  it('identifica cada placa dorsal pelo código tanto no rótulo quanto no cartão', () => {
    for (const p of placasOlecrano) {
      const texto = linhasDoRotulo(['olecrano', p.codigo]).join(' ')
      expect(texto).toContain(p.comprimento + ' mm')
      expect(texto).toContain('p. ' + p.pagina)
      expect(textoReferencia('olecrano', { rot: 'Placa dorsal', nota: p.codigo + ' · conferir' })).toBe(texto)
    }
  })
  it('usa o código da placa tibial e deixa o genérico sem fonte', () => {
    for (const p of placasTibiais) {
      const texto = linhasDoRotulo(['planalto-tibial', 'traulocking-' + p.codigo]).join(' ')
      expect(texto).toContain(p.comprimentoMm + ' mm')
      expect(texto).toContain('p. ' + p.linha.pagina)
    }
    expect(textoReferencia('planalto-tibial', { id: 'traulocking-0' })).toBe(SEM_REFERENCIA)
  })
})

describe('Catálogos e auditoria das medidas', () => {
  it('preserva a placa com a escala de exemplo e indica a origem dos limites da AB-10', () => {
    expect(textoReferencia('radio-distal', { rot: 'Esquerda · largura × comprimento', val: '≈23 × 50', un: 'mm' })).toContain('p. 45')
    expect(linhasDoRotulo(['radio-distal', 'limite-agua-volar']).join(' ')).toContain('Campbell')
    expect(linhasDoRotulo(['radio-distal', 'aptus-volar-parafuso']).join(' ')).toContain('p. 42')
    expect(linhasDoRotulo(['colo-femur', 'montagem-canulados']).join(' ')).toContain('2654')
  })
  it('separa o comprimento da PHILOS da posição no tubérculo e de um implante genérico', () => {
    const padrao = linhasDoRotulo(['umero-proximal', 'philos']).join(' ')
    expect(padrao).toContain('90 ou 114 mm')
    expect(padrao).toContain('L182.660S')
    expect(textoReferencia('umero-proximal', { rot: 'Placa × tubérculo maior', un: 'mm' })).toContain('Rockwood')
    expect(textoReferencia('umero-proximal', { rot: 'Genérico (forma aproximada)', un: 'mm' })).toBe(SEM_REFERENCIA)
  })
  it('explica a geometria de cada medida da ATJ sem aplicar faixas clínicas', async () => {
    const { ORIGENS_ATJ_3D } = await import('../../src/planejador/modulos/referenciasAtj3d')
    for (const origem of Object.values(ORIGENS_ATJ_3D)) {
      const r = referenciaMedida('atj-3d', { ...origem, val: '10' })
      expect(r.texto).toBe(origem.ref)
      expect(r.fonte).toBe(origem.fonte)
      expect(r.estado).toBeUndefined()
      expect(r.barra).toBeUndefined()
    }
    expect(ORIGENS_ATJ_3D.inserto.ref).toContain('malha do inserto')
    expect(ORIGENS_ATJ_3D.resseccao.ref).toContain('plano de corte')
    expect(textoReferencia('atj-3d', { rot: 'Altura do inserto', un: 'mm' })).toBe(SEM_REFERENCIA)
  })
})

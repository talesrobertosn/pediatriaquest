import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { bloquearFaixaDaAjuda, referenciaMedida } from '../../src/planejador/v2/laudo/referencias'
import { aj, precisaConferir, referenciaAjuda, TEXTOS_AJUDA } from '../../src/planejador/v2/textosAjuda'
import { ajudaDoCartao, LIGACOES } from '../../src/planejador/v2/ajudaCartao'

describe('Ajuda das medidas', () => {
  it('usa uma frase curta por definição e instrução nos 14 módulos originais', () => {
    const arquivos = [
      'calcaneo', 'clavicula', 'colo-do-femur', 'diafises-haste', 'escafoide', 'metacarpos-falanges', 'olecrano',
      'planalto-tibial', 'radio-distal', 'supracondiliana-infantil', 'tornozelo', 'transtrocanterica', 'umero-distal', 'umero-proximal',
    ]
    const itens = arquivos.flatMap(a => TEXTOS_AJUDA[a])
    expect(itens.length).toBeGreaterThanOrEqual(146)
    for (const item of itens) {
      for (const frase of [item.oQueE, item.comoMarcar]) {
        expect(frase, item.id).toMatch(/^[^;:.]{1,139}\.$/)
      }
    }
  })

  it('inclui o úmero distal e não confunde identificadores entre regiões', () => {
    expect(aj('umero-distal', '2.1-umero-troclear')?.sigla).toBe('AUT')
    for (const itens of Object.values(TEXTOS_AJUDA)) {
      expect(new Set(itens.map(i => i.id)).size).toBe(itens.length)
    }
    expect(aj('olecrano', '2.1-tad')).toBeUndefined()
  })

  it('resolve cada rótulo adicional na região correta e mantém sua fonte', () => {
    for (const [rota, [arquivo, nomes]] of Object.entries(LIGACOES)) {
      for (const [rotulo, id] of Object.entries(nomes)) {
        const item = ajudaDoCartao(rota, rotulo)
        expect(item?.id, rota + ' ' + rotulo).toBe(id)
        expect(item).toBe(aj(arquivo, id))
      }
    }
    expect(ajudaDoCartao('escafoide', 'Parafuso')).toBeDefined()
    expect(ajudaDoCartao('quadril', 'Parafuso')).toBeUndefined()
    expect(ajudaDoCartao('quadril', 'Discrepância')?.sigla).toBe('LLD')
    expect(ajudaDoCartao('joelho', 'Linha de carga')?.sigla).toBe('WBL')
    expect(ajudaDoCartao('quadril', 'Escala')?.nome).toBe('Calibração')
  })

  it('conserva o aviso até a revisão do texto e da referência', () => {
    const item = aj('transtrocanterica', '2.1-tad')!
    const revisado = { ...item, revisadoPeloTales: true, referencia: { ...item.referencia!, conferir: false } }
    expect(precisaConferir(revisado)).toBe(false)
    expect(precisaConferir({ ...revisado, revisadoPeloTales: false })).toBe(true)
    expect(precisaConferir({ ...revisado, referencia: { ...revisado.referencia, conferir: true } })).toBe(true)
  })
})

it('mostra a referência com a fonte e sinaliza a falta de cadastro', () => {
  expect(referenciaAjuda(null)).toBe('referência: sem fonte cadastrada')
  expect(referenciaAjuda({ texto: 'valor sem fonte' })).toBe('referência: sem fonte cadastrada')
  const r = aj('transtrocanterica', '2.1-tad')!.referencia!
  expect(referenciaAjuda(r)).toContain(r.texto)
  expect(referenciaAjuda(r)).toContain(r.fonte)
})

it('preserva a técnica da literatura em cada instrução resumida', () => {
  expect(aj('colo-do-femur', '2.4-tilt-posterior')?.comoMarcar).toMatch(/perfil cruzado.*5 mm/)
  expect(aj('radio-distal', '2.6-gap-articular')?.oQueE).toContain('perpendicular ao eixo do rádio')
  expect(aj('tornozelo', '2.5-angulo-talocrural')?.oQueE).toContain('perpendicular ao plafond')
  expect(aj('transtrocanterica', '2.1-tad')?.comoMarcar).toContain('eixo do colo')
})

it('não empresta limites do degrau ao afastamento nem da TAD completa à parcial', () => {
  expect(bloquearFaixaDaAjuda('2.6-gap-articular', 'Afastamento articular')).toBe(true)
  expect(bloquearFaixaDaAjuda('2.1-tad', 'Distância ponta-ápice')).toBe(false)
  for (const rot of ['Ponta-ápice na AP', 'TAD estimada']) {
    const ajuda = ajudaDoCartao('transtrocanterica', rot)!
    expect(ajuda.id).toBe('2.1-tad')
    expect(referenciaAjuda(referenciaMedida('transtrocanterica', { ajuda, rot }))).toBe('referência: sem fonte cadastrada')
  }
})

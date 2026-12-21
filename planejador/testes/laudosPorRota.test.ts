import { expect, it } from 'vitest'
import { carregarLaudos, ehPosOp, ferramentaDe, laudoDe, LAUDOS } from '../../src/planejador/v2/laudo/dados'

it('abre só o laudo da rota, incluindo variantes internas e sem depender da ordem de navegação', async () => {
  expect(Object.keys(LAUDOS)).toEqual([])
  expect(ferramentaDe('quadril:pelve-1')).toBe('atq')
  await carregarLaudos('quadril')
  expect(Object.keys(LAUDOS)).toEqual(['atq'])
  expect(laudoDe('quadril:pelve-1')?.ferramenta).toBe('atq')
  expect(ehPosOp('quadril:pos-atq-e')).toBe(true)
  await Promise.all([carregarLaudos('pe'), carregarLaudos('placa')])
  expect(laudoDe('pe')?.ferramenta).toBe('pe-halux')
  expect(laudoDe('pe:cavo')?.ferramenta).toBe('pe-plano-cavo')
  expect(laudoDe('placa:real')?.ferramenta).toBe('planalto-tibial')
  expect(laudoDe('joelho')).toBeNull()
  expect(Object.keys(LAUDOS)).toHaveLength(4)
})

it('o nome de cada arquivo corresponde à ferramenta registrada', async () => {
  const arquivos = import.meta.glob<{ ferramenta: string }>('../../docs/planejador/conteudo/laudo/*.json', { import: 'default' })
  expect(Object.keys(arquivos).length).toBeGreaterThan(0)
  for (const [caminho, abrir] of Object.entries(arquivos)) {
    expect(caminho.split('/').pop()).toBe((await abrir()).ferramenta + '.json')
  }
})

it('não trata uma chave ambígua como única se apenas uma das duas rotas estiver aberta', async () => {
  const { IDS_COMPARTILHADOS, textoReferencia } = await import('../../src/planejador/v2/laudo/referencias')
  const arquivos = import.meta.glob<{ medidas: Record<string, unknown> }>('../../docs/planejador/conteudo/laudo/*.json', { import: 'default' })
  const todos = (await Promise.all(Object.values(arquivos).map(abrir => abrir()))).flatMap(d => Object.keys(d.medidas))
  expect(IDS_COMPARTILHADOS).toEqual(new Set(todos.filter((id, i) => todos.indexOf(id) !== i)))
  await carregarLaudos('joelho')
  const m = { id: 'mldfa', val: '88', un: '°' }
  const antes = textoReferencia('', m)
  await carregarLaudos('cora')
  expect(textoReferencia('', m)).toBe(antes)
})

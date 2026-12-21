import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { CFG_R14 } from '../../src/planejador/v2/fraturas/r14'
import { CRITERIO_CUPULA } from '../../src/planejador/v2/fraturas/EvidenciaPelve'
import { avaliarLinha } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { fraseEspecifica } from '../../src/planejador/v2/tutorial/frases'
import { avaliarCriterios } from '../../src/planejador/v2/laudo/criterios'

const ap = CFG_R14.acetabulo
const ramo = CFG_R14['acetabulo:ramo-pubico']
const linha = (id: string, val: string) => avaliarLinha(
  { id, rot: id, val, un: id === 'arco-teto' ? '°' : 'mm' }, LAUDOS['acetabulo-pelve'].medidas[id],
)

describe('Pelve em AP', () => {
  it('no ramo púbico não existe traço no teto nem classificação do acetábulo', () => {
    expect(ramo.inicial.traco).toBeUndefined()
    expect(ramo.classificacoes?.map(c => c.nome)).toEqual(['Young e Burgess'])
    expect(ramo.medidas(ramo.inicial, 1, false, {}).map(m => m.rot)).toEqual(['Sínfise', 'Desnível vertical', 'Keshishyan', 'Traço do ramo'])
    for (const [a, b] of ramo.linhas) {
      expect(ramo.inicial[a]).toBeDefined()
      expect(ramo.inicial[b]).toBeDefined()
    }
  })
  it('cada ponto de marcação dos dois casos tem instrução e valor inicial', () => {
    for (const c of [ramo, ap]) for (const id of c.etapas.slice(1, -1).flatMap(e => e.marcos)) {
      expect(c.inicial[id], id).toBeDefined()
      expect(fraseEspecifica(c.rota, id), id).toBeTruthy()
    }
  })
  it('o ramo medial da gota varia independentemente do fundo usado como referência do arco', () => {
    const antes = ap.medidas(ap.inicial, 1, true, {})
    const depois = ap.medidas({ ...ap.inicial, gotaMedial: { x: 500, y: 510 } }, 1, true, {})
    expect(antes[1].val).not.toEqual(depois[1].val)
    expect(antes[0]).toEqual(depois[0])
    expect(antes.slice(2)).toEqual(depois.slice(2))
  })
  it.each(['24', '45', '55', '75'])('o laudo de %s° não presume as oblíquas', v => {
    const r = linha('arco-teto', v)
    expect(r.frase).toContain('medial')
    expect(r.frase).not.toMatch(/suficiente|preservado|qualquer incidência/)
  })
  it('não usa a abertura da sínfise para inferir classe, nem milímetros de exemplo como evidência', () => {
    for (const n of ['4', '18', '25', '26']) expect(linha('sinfise', n).frase).not.toMatch(/CAP|APC/)
    const cards = ap.medidas(ap.inicial, 10, false, {})
    expect(cards.find(m => m.rot === 'Sínfise')?.atencao).toBeFalsy()
    expect(cards.find(m => m.rot === 'Keshishyan')?.nota).not.toContain('mm')
    expect(avaliarCriterios(CRITERIO_CUPULA, { sinfise: 50, 'arco-teto': 2 }).tendencia).toBe('incompleta')
  })
})

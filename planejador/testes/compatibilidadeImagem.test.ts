import { describe, expect, it } from 'vitest'
import { conferirEnquadramento, rotasParaComparar } from '../../src/planejador/v2/catalogo/compatibilidade'

const provavel = (rota: string) => ({ rota, confianca: 0.7 })

describe('Conferência da imagem antes de abrir a ferramenta', () => {
  it('avisa sobre o pé na ferramenta de tornozelo, sem confundir o pilão tibial com o pé', () => {
    expect(conferirEnquadramento('tornozelo', 'ap', [provavel('pe')])).toMatchObject({ alternativa: 'pe', texto: expect.stringMatching(/^Parece/) })
    expect(conferirEnquadramento('tornozelo', 'ap', [{ ...provavel('pe-trauma'), caso: 'pilao' }])?.texto).not.toMatch(/^Parece/)
    expect(conferirEnquadramento('tornozelo', 'ap', [provavel('tornozelo')])).toBeUndefined()
  })
  it.each(['joelho', 'osteotomia', 'cora'])('pede a perna inteira e sugere o joelho curto em %s', rota => {
    expect(rotasParaComparar(rota)).toContain('joelho-curto')
    expect(conferirEnquadramento(rota, 'ap', [provavel('joelho-curto')])?.alternativa).toBe('joelho-curto')
    expect(conferirEnquadramento(rota, 'perfil', [])?.alternativa).toBe('joelho-perfil')
    expect(conferirEnquadramento(rota, 'ap', [provavel('cora')])).toBeUndefined()
  })
  it('pergunta sem afirmar a região em leitura fraca, inválida, ausente ou ambígua', () => {
    for (const leituras of [[], [provavel('pe'), provavel('tornozelo')], ...[0.4, 2, NaN].map(confianca => [{ rota: 'pe', confianca }])]) {
      expect(conferirEnquadramento('tornozelo', 'nao-sei', leituras)?.texto).toMatch(/\?/)
    }
    expect(conferirEnquadramento('tornozelo', 'axial', [])?.alternativa).toBeUndefined()
    expect(conferirEnquadramento('quadril', 'ap', [])).toBeUndefined()
  })
})

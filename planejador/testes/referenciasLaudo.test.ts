import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import { avaliarLaudo } from '../../src/planejador/v2/laudo/avaliar'
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { medidasEmTexto } from '../../src/planejador/v2/laudo/Laudo'
import { podeCompararLinha, referenciaLinha, textoProntuario } from '../../src/planejador/v2/laudo/prontuario'
import { comReferenciaATQ, comReferenciaTT } from '../../src/planejador/v2/laudo/referenciaComparacao'
import { referenciaMedida, SEM_REFERENCIA } from '../../src/planejador/v2/laudo/referencias'

describe('Referências no laudo, prontuário e comparação', () => {
  it('distingue o valor do livro da média observada na mortalha sem atribuir veredito', () => {
    const r = avaliarLaudo(LAUDOS.tornozelo, [{ id: '2.5-angulo-talocrural', rot: 'Talocrural', val: '83', un: '°' }])
    expect(r.linhas[0].status).toBe('sem-referencia')
    expect(podeCompararLinha('tornozelo', r.linhas[0])).toBe(false)
    const ref = referenciaLinha('tornozelo', r.linhas[0])
    expect(ref).toMatch(/83° pela perpendicular.*Rockwood.*65-2.*3304.*Rolfe.*104.*78,5°/)
    for (const completo of [false, true]) expect(textoProntuario(r, { data: new Date(), completo })).toContain(ref)
  })
  it.each([false, true])('leva a mesma fonte do cartão ao prontuário (completo %s)', completo => {
    const r = avaliarLaudo(LAUDOS.atq, [
      { id: 'inclinacao-cupula', rot: 'Inclinação da cúpula', val: '55', un: '°' },
      { rot: 'Medida sem definição', val: '17', un: 'mm' },
      { rot: 'Ainda em branco', val: '—' },
    ])
    const t = textoProntuario(r, { data: new Date(), completo })
    expect(referenciaLinha('atq', r.linhas[0])).toMatch(/30 a 50°.*p\. 271/)
    expect(t).toContain(referenciaLinha('atq', r.linhas[0]))
    expect(t).toMatch(/Medida sem definição[^\n]*17 mm[^\n]*referência: sem fonte cadastrada/)
    expect(t).not.toContain('Ainda em branco')
  })
  it('compara a parede lateral com a fonte primária e suspende o corte no padrão 31A3', () => {
    const m = { id: '2.5-lwt', rot: 'Parede lateral', val: '20,5', un: 'mm' }
    for (const [valorExato, status] of [[20.5, 'alterado'], [20.501, 'normal']] as const) {
      const [l] = avaliarLaudo(LAUDOS.transtrocanterica, [{ ...m, valorExato }]).linhas
      expect(podeCompararLinha('transtrocanterica', l)).toBe(true)
      expect(referenciaMedida('transtrocanterica', { ...m, valorExato }).estado).toBe(status)
      expect(referenciaLinha('transtrocanterica', l)).toMatch(/20,5 mm.*Ratanakornphan.*tabela 1/)
    }
    for (const [l] of [
      avaliarLaudo(LAUDOS.transtrocanterica, [m], { escolhas: { 'ao-ota': 'A3' } }).linhas,
      avaliarLaudo(LAUDOS.transtrocanterica, [{ ...m, faixa: 'parede-31a3' }]).linhas,
    ]) {
      expect(podeCompararLinha('transtrocanterica', l)).toBe(false)
      expect(referenciaLinha('transtrocanterica', l)).toContain('não se aplica ao padrão 31A3')
    }
  })
  it('a TAD é a soma das projeções e o offset absoluto não é a diferença', () => {
    const linha = (rot: string) => ({ rot, plano: '20 mm', pos: '30 mm' })
    expect(comReferenciaTT(linha('TAD simulada')).referencia).not.toContain('25 mm')
    expect(comReferenciaTT(linha('TAD (AP + perfil)')).referencia).toMatch(/25 mm.*p\. \d+/)
    expect(comReferenciaTT(linha('Ponta–ápice na AP')).referencia).toBe(SEM_REFERENCIA)
    expect(comReferenciaATQ(linha('Discrepância')).referencia).toBe(SEM_REFERENCIA)
    expect(comReferenciaATQ(linha('Discrepância'), true).referencia).toContain('p. 268')
    expect(comReferenciaATQ(linha('Offset femoral')).referencia).toBe(SEM_REFERENCIA)
    expect(comReferenciaATQ(linha('Discrepância (trocânter menor)')).referencia).toContain('p. 268')
  })
  it('o cartão genérico diferencia o ângulo interno e o desvio do eixo do membro', () => {
    const [interno, semRef] = medidasEmTexto('joelho-eixo', [
      { rot: 'Eixo do membro', faixa: 'hka-interno', val: '179', un: '°' },
      { rot: 'aLDFA', val: '79', un: '°' },
    ])
    expect(interno).toMatch(/179 a 180°.*p\. 852/)
    expect(semRef).toContain(SEM_REFERENCIA)
  })
})

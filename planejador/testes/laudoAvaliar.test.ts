/**
 * Laudo do planejador v2 (P2): avaliação pura das medidas (faixa, limítrofe pelo erro, classificação sugerida,
 * síntese, pós-operatório) e o texto para o prontuário. As telas só entregam os cartões; nada é recalculado.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { ROTAS } from '../../src/planejador/v2/areas'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { avaliarLaudo, avaliarLinha, siglaDe } from '../../src/planejador/v2/laudo/avaliar'
import { carregarLaudos, contextoDe, ehPosOp, laudoDe, LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { lerCartoes } from '../../src/planejador/v2/laudo/Laudo'
import { textoProntuario } from '../../src/planejador/v2/laudo/prontuario'

beforeAll(async () => {
  await Promise.all(Object.keys(ROTAS).map(carregarLaudos))
})

const L = (id: string) => LAUDOS[id]
const data = new Date(2026, 11, 15)

describe('faixas e limítrofe', () => {
  it('HVA 30° é moderado; IMA 15,5° fica perto do corte de 16° pelo erro da medida', () => {
    const d = L('pe-halux')
    const hva = avaliarLinha({ id: 'hva', rot: 'HVA', val: '30', un: '°' }, d.medidas.hva)
    expect(hva.status).toBe('alterado')
    expect(hva.grau).toBe('moderado')
    const ima = avaliarLinha({ id: 'ima', rot: 'IMA', val: '15,5', un: '°' }, d.medidas.ima)
    expect(ima.status).toBe('limitrofe')
    expect(ima.limitrofe?.corte).toBe(16)
    expect(ima.frase).toMatch(/Perto do corte/)
  })
  it('mm com escala de exemplo fica aproximado; sem definição é sem referência', () => {
    const d = L('tornozelo'), id = Object.keys(d.medidas).find((k) => d.medidas[k].unidade === 'mm')!
    expect(avaliarLinha({ id, rot: 'x', val: '2', un: 'mm' }, d.medidas[id], true).aproximado).toBe(true)
    expect(avaliarLinha({ rot: 'Outra', val: '2', un: 'mm' }, undefined).status).toBe('sem-referencia')
  })
  it('o sinal escrito na nota vira número negativo (Meary com ápice plantar)', () => {
    const d = L('pe-plano-cavo')
    const l = avaliarLinha({ id: 'meary', rot: 'Meary', val: '14', un: '°', nota: 'ápice plantar (padrão do plano)' }, d.medidas.meary)
    expect(l.num).toBe(-14)
    expect(l.grau).toBe('plano')
  })
  it('sigla só quando é sigla de verdade', () => {
    expect(siglaDe(L('pe-halux').medidas.hva, 'Hálux valgo (HVA)')).toBe('HVA')
    expect(siglaDe({ ...L('pe-halux').medidas.hva, nome: 'Desvio angular (AP)' }, 'Desvio no AP')).toBe('Desvio no AP')
  })
})

describe('laudo inteiro', () => {
  it('pé: Coughlin moderado sugerido com o critério, síntese e conduta do grau', () => {
    const r = avaliarLaudo(L('pe-halux'), [{ id: 'hva', rot: 'HVA', val: '30,1', un: '°' }, { id: 'ima', rot: 'IMA', val: '15,5', un: '°' }, { id: 'dmaa', rot: 'DMAA', val: '8', un: '°' }])
    const c = r.classificacoes.find((x) => x.def.id === 'coughlin')!
    expect(c.sugerida).toBe('moderado')
    expect(r.sintese.frase).toMatch(/moderado/)
    expect(r.sintese.daRegra).toBe(true)
    expect(r.conduta.some((g) => g.chave === 'moderado' && g.casou)).toBe(true)
  })
  it('a escolha da pessoa vale sobre a sugestão', () => {
    const r = avaliarLaudo(L('pe-halux'), [{ id: 'hva', rot: 'HVA', val: '30', un: '°' }, { id: 'ima', rot: 'IMA', val: '14', un: '°' }], { escolhas: { coughlin: 'grave' } })
    const c = r.classificacoes.find((x) => x.def.id === 'coughlin')!
    expect(c.sugerida).toBe('moderado')
    expect(c.valor).toBe('grave')
  })
  it('medidas que discordam não forçam classe', () => {
    const r = avaliarLaudo(L('pe-plano-cavo'), [{ id: 'meary', rot: 'Meary', val: '14', un: '°' }, { id: 'pitch', rot: 'Pitch', val: '17,2', un: '°' }, { id: 'hibbs', rot: 'Hibbs', val: '24,3', un: '°' }])
    const c = r.classificacoes.find((x) => x.def.id === 'padrao-arco')!
    expect(c.sugerida).toBeNull()
    expect(c.discordante).toBe(true)
  })
  it('bacia da criança: cada lado com a sua frase', () => {
    const r = avaliarLaudo(L('quadril-infantil'), [
      { id: 'reimers', rot: 'Reimers direito', val: '100', un: '%' }, { id: 'reimers', rot: 'Reimers esquerdo', val: '10', un: '%' },
      { id: 'indice-acetabular', rot: 'Índice acetabular direito', val: '38', un: '°' }, { id: 'indice-acetabular', rot: 'Índice acetabular esquerdo', val: '20', un: '°' }])
    expect(r.lados).toEqual(['D', 'E'])
    expect(r.sintese.frase).toMatch(/direito/i)
    expect(r.sintese.frase).toMatch(/Esquerdo:/)
  })
  it('sem regra que case, a conclusão é o resumo das medidas e o prontuário não diz "Compatível com"', () => {
    const r = avaliarLaudo(L('carpo'), [{ id: Object.keys(L('carpo').medidas)[0], rot: 'x', val: '1000', un: '°' }])
    expect(r.sintese.daRegra).toBe(false)
    expect(textoProntuario(r, { data, lado: '', completo: false, pos: false })).not.toMatch(/Compatível com/)
  })
})

describe('pós-operatório', () => {
  it('ATQ: discrepância acima de 1 cm e cúpula vertical, com a conduta descrita', () => {
    const r = avaliarLaudo(L('atq'), [{ id: 'discrepancia', rot: 'Discrepância', val: '+12,0', un: 'mm' }, { id: 'inclinacao-cupula', rot: 'Inclinação da cúpula', val: '55', un: '°' },
      { id: 'offset', rot: 'Diferença de offset', val: '−3,0', un: 'mm' }], { posOp: true })
    expect(r.posOp!.sintese.status).toBe('alterado')
    expect(r.posOp!.sintese.frase).toMatch(/mais longo 12/)
    expect(r.posOp!.sintese.frase).toMatch(/50°/)
    expect(r.posOp!.conduta.some((c) => /revisão/.test(c.texto))).toBe(true)
    expect(r.posOp!.conduta.every((c) => c.fonte?.pagLivro)).toBe(true)
  })
  it('distâncias em diâmetros do parafuso não disparam regra em mm', () => {
    const r = avaliarLaudo(L('transtrocanterica'), [{ id: '2.1-tad', rot: 'TAD', val: '1,5', un: 'diâm.' }], { posOp: true })
    expect(r.posOp!.sintese.frase).toMatch(/diâmetros do parafuso/)
    expect(r.emDiametros).toBe(true)
  })
  it('os casos pós da lista abrem com o bloco de pós-operatório', () => {
    for (const k of ['transtrocanterica:dhs-pos', 'colo-femur:canulados-pos', 'olecrano:banda-pos', 'umero-proximal:placa-pos', 'escafoide:herbert-pos', 'metacarpo:fio-pos', 'supracondiliana:fios-pos', 'quadril:pos-atq-e', 'quadril:real-atq-pos'])
      expect(ehPosOp(k), k).toBe(true)
    expect(ehPosOp('transtrocanterica')).toBe(false)
  })
})

describe('prontuário', () => {
  it('curto: incidência, lado, data, medidas, conclusão e aviso da escala; sem dado do paciente', () => {
    const r = avaliarLaudo(L('pe-halux'), [{ id: 'hva', rot: 'HVA', val: '30', un: '°' }, { id: 'ima', rot: 'IMA', val: '15,5', un: '°' }, { id: 'dmaa', rot: 'DMAA', val: '8', un: '°' }], { escalaExemplo: true })
    const t = textoProntuario(r, { data, lado: 'D', completo: false, pos: false, incidencia: 'AP do pé com carga' })
    expect(t).toMatch(/^RX AP do pé com carga, lado direito \(15\/12\/2026\)\. HVA: 30° · referência: .*abaixo de 15°.*p\. \d+.*IMA: 15,5° · referência: .*abaixo de 9°.*p\. \d+/)
    expect(t).toMatch(/Compatível com hálux valgo moderado/)
    expect(t).toMatch(/Medidas no OrtoQuestões Planejador, a conferir pelo médico\.$/)
    expect(t).not.toMatch(/\.\./)
  })
  it('completo: lista das medidas e o que os livros descrevem com a fonte', () => {
    const r = avaliarLaudo(L('pe-halux'), [{ id: 'hva', rot: 'HVA', val: '30', un: '°' }, { id: 'ima', rot: 'IMA', val: '14', un: '°' }])
    const t = textoProntuario(r, { data, lado: '', completo: true, pos: false })
    expect(t).toMatch(/Medidas:/)
    expect(t).toMatch(/O que os livros descrevem/)
  })
})

describe('telas', () => {
  it('toda tela das fraturas com laudo entrega ao menos uma medida com definição no JSON', () => {
    const sem: string[] = []
    for (const [k, c] of Object.entries(CFG)) {
      const d = laudoDe(k)
      if (!d) continue
      const p = { ...c.inicial, ...(c.implante?.inicial ?? {}) }
      const px = Math.hypot(p.calA.x - p.calB.x, p.calA.y - p.calB.y)
      const o = { ...(c.opcoes ?? {}), ...(c.implante?.opcoes ?? {}) }
      if (k === 'coluna:cobb-terminais') {
        // O estado inicial só pede confirmação. Simule a seleção do par antes de avaliar o laudo.
        const iniciais = c.medidas(p, NaN, false, o)
        expect(o.par).toBe(0)
        expect(c.laudoPendente?.(iniciais)).toBe(true)
        expect(iniciais.some(m => m.un === '°')).toBe(false)
        o.par = 13
      }
      const ms = c.medidas(p, c.escalaParafuso ? 1 / px : 25 / px, false, o)
      const mi = c.implante ? c.implante.medidas(p, 25 / px, o) : []
      const r = avaliarLaudo(d, lerCartoes([...ms, ...mi]), { escalaExemplo: true, posOp: ehPosOp(k), contexto: contextoDe(k) })
      if (k === 'coluna:cobb-terminais') {
        expect(c.laudoPendente?.(ms)).toBe(false)
        expect(r.linhas.find(l => l.def)).toMatchObject({ id: 'cobb', un: '°', num: 0 })
      }
      if (!r.linhas.some((l) => l.def)) sem.push(k)
      expect(r.sintese.frase, k).toBeTruthy()
      expect(textoProntuario(r, { data, lado: '', completo: false, pos: ehPosOp(k) }), k).not.toMatch(/undefined|NaN|\{/)
    }
    expect(sem).toEqual([])
  })
  it('o cartão de outra grandeza com o mesmo id da ajuda fica fora (comprimento × encurtamento)', () => {
    const r = avaliarLaudo(L('metacarpos-falanges'), [{ id: '2.3-encurtamento-metacarpo', rot: 'Comprimento', val: '49,5', un: 'mm' }])
    expect(r.linhas[0].def).toBeUndefined()
  })
})

describe('segurança do laudo e do prontuário curto', () => {
  const radio = [
    { id: '2.4-tilt-volar', rot: 'Inclinação no perfil', val: '9,3', un: '° dorsal' },
    { id: '2.5-degrau-articular', rot: 'Degrau', val: '0,0', un: 'mm' },
    { id: '2.2-altura-radial', rot: 'Altura radial', val: '7,2', un: 'mm' },
  ]
  it.each(['7,2', '19,0'])('leva o valor não primário ao prontuário curto (%s mm)', val => {
    const r = avaliarLaudo(L('radio-distal'), [radio[0], radio[1], { ...radio[2], val }])
    const t = textoProntuario(r, { data, lado: '', completo: false, pos: false })
    expect(t).toContain('Altura radial: ' + val + ' mm')
    expect(t).toMatch(/Inclinação volar \(tilt\): 9,3° dorsal · referência: .*0 a 28°.*p\. \d+/)
  })
  it('sem escala real não classifica mm, inclusive em regra que combina mm e ângulo', () => {
    const r = avaliarLaudo(L('radio-distal'), radio, { escalaExemplo: true })
    expect(r.linhas.find(l => l.un === '° dorsal')?.status).not.toBe('sem-referencia')
    expect(r.linhas.filter(l => l.un === 'mm').every(l => l.status === 'sem-referencia' && !l.faixa)).toBe(true)
    expect(r.classificacoes.find(c => c.def.id === 'instabilidade')?.sugerida).toBeNull()
    expect(r.sintese.frase).not.toMatch(/encurtado|dentro do normal/)
  })
  it('não conclui que o comprimento está equilibrado com escala de exemplo', () => {
    const r = avaliarLaudo(L('atq'), [{ id: 'discrepancia', rot: 'Discrepância', val: '−1,2', un: 'mm' }], { escalaExemplo: true })
    expect(r.sintese.frase).toMatch(/Calibre/)
    expect(r.sintese.porque).not.toContain('normal')
  })
})

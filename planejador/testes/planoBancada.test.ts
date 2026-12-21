import { describe, expect, it } from 'vitest'
import { conferirImagem, difereDoPlano, digestoImagem, lerPlano, novoSal, marcosDoPlano, montarPlano, nomeArquivoPlano, serializarPlano, type EsperadoPlano, type ValoresPlano } from '../../src/planejador/nucleo/planoBancada'

const esp = (o: Partial<EsperadoPlano> = {}): EsperadoPlano => ({
  modulo: 'placa-real', nomeModulo: 'Placa e parafusos', caso: 'schatzker2-real', nomeCaso: 'caso real', lado: null,
  marcos: ['pl', 'pm'], numeros: { largura: [40, 120], margem: [0, 10] }, opcoes: { tipo: ['convencional', 'bloqueada'] },
  imagem: { largura: 900, altura: 1226 }, ...o,
})
const val: ValoresPlano = { marcos: { pl: { x: 712.3456, y: 684 }, pm: { x: 160, y: 652.5 } }, numeros: { largura: 77, margem: 2 }, opcoes: { tipo: 'bloqueada' } }
const texto = (e = esp(), v = val) => serializarPlano(montarPlano(e, v, new Date(2026, 11, 12, 15, 30)))

describe('plano da bancada: ida e volta', () => {
  it('salvar e reabrir devolve os mesmos marcos, números e opções', () => {
    const r = lerPlano(texto(), esp())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(marcosDoPlano(r.plano)).toEqual({ pl: { x: 712.346, y: 684 }, pm: { x: 160, y: 652.5 } })
    expect(r.plano.numeros).toEqual({ largura: 77, margem: 2 }); expect(r.plano.opcoes).toEqual({ tipo: 'bloqueada' })
    expect(r.plano.versao).toBe(1); expect(r.plano.salvoEm).toBe('2026-12-12')
    expect(difereDoPlano(esp(), { ...val, marcos: { pl: { x: 712.346, y: 684 }, pm: { x: 160, y: 652.5 } } }, r.plano)).toBe(false)
    expect(difereDoPlano(esp(), { ...val, numeros: { largura: 80, margem: 2 } }, r.plano)).toBe(true)
  })
  it('sem imagem e sem identificador: só os campos do formato, nome de arquivo sem dados pessoais', () => {
    const p = JSON.parse(texto())
    expect(Object.keys(p).sort()).toEqual(['caso', 'formato', 'lado', 'marcos', 'modulo', 'numeros', 'opcoes', 'salvoEm', 'versao'])
    expect(texto()).not.toMatch(/data:|blob:|base64|\.jpe?g|\.png|paciente|nome/i)
    expect(nomeArquivoPlano(p)).toBe('plano-placa-real-schatzker2-real-2026-12-12.json')
    expect(nomeArquivoPlano({ ...p, lado: 'E' })).toMatch(/-esquerdo-2026-12-12\.json$/)
  })
})

describe('plano da bancada: entrada inválida (nada é aplicado)', () => {
  const ok = JSON.parse(texto())
  const com = (f: (p: Record<string, unknown>) => void) => { const p = structuredClone(ok); f(p); return JSON.stringify(p) }
  const casos: [string, string, RegExp][] = [
    ['JSON ilegível', '{nao é json', /ilegível/],
    ['outro formato', com((p) => { p.formato = 'outra-coisa' }), /não é um plano da bancada/],
    ['campo extra com dado pessoal', com((p) => { p.paciente = 'Fulano' }), /campos que um plano não tem \(paciente\)/],
    ['imagem embutida', com((p) => { p.imagem = 'data:image/png;base64,AAAA' }), /campos que um plano não tem/],
    ['versão mais nova', com((p) => { p.versao = 2 }), /versão mais nova/],
    ['versão inválida', com((p) => { p.versao = '1' }), /Versão do plano inválida/],
    ['marco a mais', com((p) => { (p.marcos as Record<string, unknown>).extra = [1, 2] }), /marcos do arquivo não correspondem/],
    ['marco faltando', com((p) => { delete (p.marcos as Record<string, unknown>).pm }), /marcos do arquivo não correspondem/],
    ['marco não numérico', com((p) => { (p.marcos as Record<string, unknown>).pl = ['a', 2] }), /Marco “pl” inválido/],
    ['marco infinito (null no JSON)', com((p) => { (p.marcos as Record<string, unknown>).pl = [null, 2] }), /Marco “pl” inválido/],
    ['marco muito fora da imagem', com((p) => { (p.marcos as Record<string, unknown>).pl = [99999, 2] }), /fora da radiografia/],
    ['número fora da faixa', com((p) => { (p.numeros as Record<string, unknown>).largura = 5000 }), /fora da faixa aceita/],
    ['número como texto', com((p) => { (p.numeros as Record<string, unknown>).largura = '77' }), /Valor “largura” inválido/],
    ['opção fora da lista', com((p) => { (p.opcoes as Record<string, unknown>).tipo = '<script>' }), /Opção “tipo” inválida/],
    ['data com hora', com((p) => { p.salvoEm = '2026-12-12T15:30:00Z' }), /Data do plano inválida/],
    ['arquivo enorme', 'x'.repeat(70 * 1024), /grande demais/],
  ]
  for (const [nome, t, msg] of casos) it(nome, () => { const r = lerPlano(t, esp()); expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(msg) })
})

describe('plano da bancada: troca de caso, lado e módulo', () => {
  it('plano do caso real não abre no simulado (e vice-versa), sem herdar marcos ou escala', () => {
    const r = lerPlano(texto(), esp({ caso: 'schatzker2-simulado', nomeCaso: 'caso simulado' }))
    expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(/outro caso.*caso simulado/)
  })
  it('plano do membro direito não abre no esquerdo', () => {
    const r = lerPlano(texto(esp({ lado: 'D' })), esp({ lado: 'E' }))
    expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(/membro direito.*membro esquerdo/)
  })
  it('plano de outro módulo não abre', () => {
    const r = lerPlano(texto(), esp({ modulo: 'joelho-perfil' }))
    expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(/outro módulo/)
  })
})

describe('plano da bancada: radiografia aberta do aparelho', () => {
  const local = esp({ modulo: 'fratura-planalto', caso: 'imagem-local-900x1226', imagemLocal: true })
  // duas radiografias de teste distintas, mesmas dimensões (900×1226) e mesmo lado
  const rxA = new TextEncoder().encode('RX-TESTE-A 900x1226 pixels…').buffer
  const rxB = new TextEncoder().encode('RX-TESTE-B 900x1226 pixels…').buffer
  const salvarCom = async (bytes: ArrayBuffer) => {
    const sal = novoSal(); const sha256 = (await digestoImagem(sal, bytes))!
    return serializarPlano(montarPlano(local, val, new Date(2026, 11, 12), { sal, sha256 }))
  }
  it('mesma imagem: reassocia; outra imagem com mesmo tamanho e lado: recusa (nada aplicado em silêncio)', async () => {
    const t = await salvarCom(rxA)
    const r = lerPlano(t, local); expect(r.ok).toBe(true); if (!r.ok) return
    expect(await conferirImagem(r.plano, rxA)).toBe('mesma')
    expect(await conferirImagem(r.plano, rxB)).toBe('outra')
  })
  it('sem verificador ou sem a imagem em memória: não verificável (pontos pendentes de conferência)', async () => {
    const semVer = lerPlano(texto(local), local); expect(semVer.ok).toBe(true); if (!semVer.ok) return
    expect(await conferirImagem(semVer.plano, rxA)).toBe('nao-verificavel')
    const r = lerPlano(await salvarCom(rxA), local); if (!r.ok) throw new Error(r.erro)
    expect(await conferirImagem(r.plano, null)).toBe('nao-verificavel')
  })
  it('o verificador não guarda a imagem nem a liga a outro plano (sal muda a cada plano)', async () => {
    const p1 = JSON.parse(await salvarCom(rxA)), p2 = JSON.parse(await salvarCom(rxA))
    expect(Object.keys(p1.verificador).sort()).toEqual(['sal', 'sha256'])
    expect(p1.verificador.sha256).not.toBe(p2.verificador.sha256)
    expect(JSON.stringify(p1).length).toBeLessThan(1200)
  })
  it('verificador malformado ou em caso do acervo é recusado', async () => {
    const p = JSON.parse(await salvarCom(rxA))
    expect(lerPlano(JSON.stringify({ ...p, verificador: { sal: 'x', sha256: 'y' } }), local).ok).toBe(false)
    expect(lerPlano(JSON.stringify({ ...p, verificador: { ...p.verificador, nome: 'rx.jpg' } }), local).ok).toBe(false)
    const r = lerPlano(JSON.stringify({ ...p, caso: 'schatzker2-real' }), esp({ modulo: 'fratura-planalto' }))
    expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(/caso aberto é do acervo/)
  })
})

describe('plano da bancada: pré-requisitos matemáticos (não clínicos)', () => {
  const curto = esp({ modulo: 'radiografia-curta', marcos: ['femurDiafiseProximal', 'femurDiafiseDistal', 'pl', 'pm'], segmentos: [['femurDiafiseProximal', 'femurDiafiseDistal'], ['pl', 'pm']] })
  const v = (fd: { x: number; y: number }): ValoresPlano => ({ ...val, marcos: { femurDiafiseProximal: { x: 225, y: 8 }, femurDiafiseDistal: fd, pl: { x: 300, y: 600 }, pm: { x: 100, y: 600 } } })
  it('marcos de eixo coincidentes são recusados antes de aplicar', () => {
    const r = lerPlano(texto(curto, v({ x: 225, y: 8 })), curto)
    expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(/“femurDiafiseProximal” e “femurDiafiseDistal” coincidem.*Nada foi aplicado/)
  })
  it('a menos de 1 px também (direção indefinida); a 1 px ou mais é aceito, sem limite clínico', () => {
    expect(lerPlano(texto(curto, v({ x: 225.5, y: 8.5 })), curto).ok).toBe(false)
    expect(lerPlano(texto(curto, v({ x: 226, y: 8 })), curto).ok).toBe(true)
    expect(lerPlano(texto(curto, v({ x: 900, y: 1200 })), curto).ok).toBe(true)
  })
  it('denominador de escala (largura do planalto) com pontos iguais é recusado', () => {
    const r = lerPlano(texto(curto, { ...v({ x: 223, y: 60 }), marcos: { ...v({ x: 223, y: 60 }).marcos, pm: { x: 300, y: 600 } } }), curto)
    expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(/“pl” e “pm” coincidem/)
  })
})

describe('plano da bancada: ensaio do cálculo do módulo', () => {
  it('radiografia curta com todos os marcos no mesmo ponto é recusada (o cálculo real lançaria erro)', async () => {
    const { marcosDeFilmeCurto, avaliarAlinhamento } = await import('../../src/planejador/nucleo/membro')
    const chaves = ['femurDiafiseProximal', 'femurDiafiseDistal', 'tibiaDiafiseProximal', 'tibiaDiafiseDistal', 'joelhoFemur', 'joelhoTibia', 'condiloMedial', 'condiloLateral', 'planaltoMedial', 'planaltoLateral']
    const e = esp({ modulo: 'radiografia-curta', marcos: chaves, numeros: { vca: [0, 15], escala: [0.01, 5] }, opcoes: {}, imagem: { largura: 435, altura: 630 },
      ensaio: (m, n) => avaliarAlinhamento(marcosDeFilmeCurto(m as never, n.vca), n.escala) })
    const iguais = Object.fromEntries(chaves.map((k) => [k, { x: 200, y: 350 }]))
    const r = lerPlano(texto(e, { marcos: iguais, numeros: { vca: 6, escala: 0.36 }, opcoes: {} }), e)
    expect(r.ok).toBe(false); if (!r.ok) expect(r.erro).toMatch(/cálculo do módulo .*Nada foi aplicado/)
  })
  it('ensaio com resultado não finito também recusa; resultado finito aceita', () => {
    const e = esp({ ensaio: () => ({ a: [1, Number.NaN] }) })
    expect(lerPlano(texto(e), e).ok).toBe(false)
    const ok = esp({ ensaio: () => ({ a: [1, 2] }) })
    expect(lerPlano(texto(ok), ok).ok).toBe(true)
  })
})

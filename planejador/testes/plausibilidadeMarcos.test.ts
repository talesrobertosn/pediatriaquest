import { describe, expect, it } from 'vitest'
import { avaliarPlausibilidade, LIMITES_SANIDADE, type PropostaMarcos } from '../../src/planejador/nucleo/plausibilidadeMarcos'
import { aplicarLeitura, CONFIANCA_MINIMA, detectorClassico, filtrarPlausiveis, type ResultadoMarcos } from '../../src/planejador/nucleo/autoMarcos'
import { planoVazio } from '../../src/planejador/nucleo/plano'
import { vec, type Vec } from '../../src/planejador/nucleo/geometria'

/**
 * Bacia AP sintética de 1000 × 800 px (direito do paciente à esquerda da imagem): cabeças de raio 40 px em
 * (300, 380) e (700, 380), canais quase verticais 90 px laterais a elas, começando em y = 520.
 */
const W = 1000, H = 800
const normal = (): PropostaMarcos => ({
  cabeca: { D: { centro: vec(300, 380), raio: 40, confianca: 0.65 }, E: { centro: vec(700, 380), raio: 40, confianca: 0.65 } },
  canal: {
    D: { a: 200 + 0.05 * 520, b: -0.05, proximal: vec(200, 520), distal: vec(185, 780), confianca: 0.9 },
    E: { a: 800 - 0.05 * 520, b: 0.05, proximal: vec(800, 520), distal: vec(815, 780), confianca: 0.9 },
  },
  lagrimas: { D: vec(370, 430), E: vec(630, 430), confianca: 0.4 },
  trocanterMenor: { D: { ponto: vec(230, 520), confianca: 0.4 }, E: { ponto: vec(770, 520), confianca: 0.4 } },
})
const comCabeca = (l: 'D' | 'E', centro: Vec, raio = 40): PropostaMarcos => { const p = normal(); p.cabeca[l] = { centro, raio, confianca: 0.65 }; return p }

describe('plausibilidade dos marcos propostos (regra de sanidade do modelo educacional)', () => {
  it('configuração anatômica normal: tudo aceito, com a confiança original (lágrimas desligadas)', () => {
    const v = avaliarPlausibilidade(normal(), { w: W, h: H }, null)
    for (const k of ['cabecaD', 'cabecaE', 'canalD', 'canalE', 'trocanterD', 'trocanterE'] as const) expect(v[k]?.aceito, k).toBe(true)
    // fase 2: a lágrima automática erra demais e está desligada (sempre "marque à mão")
    expect(LIMITES_SANIDADE.lagrimasAutomaticas).toBe(false)
    expect(v.lagrimas!.aceito).toBe(false)
    expect(v.lagrimas!.motivo).toMatch(/desligadas/)
    expect(v.cabecaD!.confiancaAjustada).toBe(0.65)
    // com escala coerente (0,6 mm/px → raio de 24 mm) continua aceito
    expect(avaliarPlausibilidade(normal(), { w: W, h: H }, 0.6).cabecaD!.aceito).toBe(true)
  })

  it('cabeça sobre o sacro (na linha média): reprovada, e a outra cai junto', () => {
    const v = avaliarPlausibilidade(comCabeca('D', vec(490, 330), 120), { w: W, h: H }, null)
    expect(v.cabecaD!.aceito).toBe(false)
    expect(v.cabecaD!.motivo).toMatch(/linha média/)
    expect(v.cabecaD!.motivo).toMatch(/Marque à mão/)
    expect(v.cabecaD!.confiancaAjustada).toBe(0)
    expect(v.cabecaE!.aceito).toBe(false)
    // lágrimas e trocânteres dependem das cabeças
    expect(v.lagrimas!.aceito).toBe(false)
    expect(v.trocanterD!.aceito).toBe(false)
  })

  it('cabeça no forame obturador (medial demais ao eixo do fêmur): reprovada', () => {
    const v = avaliarPlausibilidade(comCabeca('D', vec(380, 470), 20), { w: W, h: H }, null)
    expect(v.cabecaD!.aceito).toBe(false)
    expect(v.cabecaE!.aceito).toBe(false)
  })

  it('cabeça gigante (do tamanho da pelve): reprovada; sem canais, a largura de referência é a imagem', () => {
    const p = comCabeca('D', vec(260, 380), 200)
    expect(avaliarPlausibilidade(p, { w: W, h: H }, null).cabecaD!.aceito).toBe(false)
    const semCanal = comCabeca('D', vec(200, 380), 160); semCanal.canal = {}
    const v = avaliarPlausibilidade(semCanal, { w: W, h: H }, null)
    expect(v.cabecaD!.aceito).toBe(false)
    expect(v.cabecaD!.motivo).toMatch(/grande demais/)
  })

  it('com escala: raio em mm fora da faixa larga de sanidade é reprovado', () => {
    // 40 px × 1,2 mm/px = 48 mm de raio
    const v = avaliarPlausibilidade(normal(), { w: W, h: H }, 1.2)
    expect(v.cabecaD!.aceito).toBe(false)
    expect(v.cabecaD!.motivo).toMatch(/sem fonte clínica/)
    expect(LIMITES_SANIDADE.raioMm[1]).toBe(35)
  })

  it('D e E do mesmo lado da linha média: reprovadas', () => {
    const v = avaliarPlausibilidade(comCabeca('E', vec(330, 380)), { w: W, h: H }, null)
    expect(v.cabecaE!.aceito).toBe(false)
    expect(v.cabecaD!.aceito).toBe(false)
  })

  it('alturas muito diferentes (uma na asa do ilíaco): reprovadas as duas', () => {
    const v = avaliarPlausibilidade(comCabeca('E', vec(700, 300)), { w: W, h: H }, null)
    expect(v.cabecaE!.aceito).toBe(false)
    expect(v.cabecaE!.motivo).toMatch(/alturas/)
    expect(v.cabecaD!.aceito).toBe(false)
  })

  it('raios muito diferentes entre os lados: reprovadas', () => {
    const v = avaliarPlausibilidade(comCabeca('E', vec(700, 380), 70), { w: W, h: H }, null)
    expect(v.cabecaE!.aceito).toBe(false)
    expect(v.cabecaE!.motivo).toMatch(/Raios/)
  })

  it('eixo do canal deitado (longe da vertical): reprovado', () => {
    const p = normal(); p.canal.D = { a: 0, b: 1.1, proximal: vec(120, 460), distal: vec(166, 505), confianca: 0.58 }
    const v = avaliarPlausibilidade(p, { w: W, h: H }, null)
    expect(v.canalD!.aceito).toBe(false)
    expect(v.canalE!.aceito).toBe(true)
  })

  it('cabeça abaixo do início do canal ou com o eixo passando medial a ela: reprovada', () => {
    expect(avaliarPlausibilidade(comCabeca('D', vec(300, 560)), { w: W, h: H }, null).cabecaD!.aceito).toBe(false)
    expect(avaliarPlausibilidade(comCabeca('D', vec(150, 380)), { w: W, h: H }, null).cabecaD!.aceito).toBe(false)
  })

  it('uma cabeça só (sem par): não entra (sem o par não se separa a cabeça de um círculo no lugar certo)', () => {
    const p = normal(); delete p.cabeca.E
    const v = avaliarPlausibilidade(p, { w: W, h: H }, null)
    expect(v.cabecaD!.aceito).toBe(false)
    expect(v.cabecaD!.motivo).toMatch(/outra cabeça/)
  })

  it('cabeça sem canal aceito do mesmo lado: não entra', () => {
    const p = normal(); delete p.canal.D
    const v = avaliarPlausibilidade(p, { w: W, h: H }, null)
    expect(v.cabecaD!.aceito).toBe(false)
    expect(v.cabecaD!.motivo).toMatch(/eixo do fêmur/)
    expect(v.cabecaE!.aceito).toBe(false)
  })

  it('canal: inclinado mais de 10°, no terço central ou com poucos perfis coerentes é reprovado', () => {
    const torto = normal(); torto.canal.D = { ...torto.canal.D!, b: -0.2 } // 11°
    expect(avaliarPlausibilidade(torto, { w: W, h: H }, null).canalD!.aceito).toBe(false)
    const central = normal(); central.canal.E = { a: 600, b: 0, proximal: vec(600, 520), distal: vec(600, 780), confianca: 0.9 } // sínfise
    expect(avaliarPlausibilidade(central, { w: W, h: H }, null).canalE!.motivo).toMatch(/terço central/)
    const fraco = normal(); fraco.canal.D = { ...fraco.canal.D!, confianca: 0.35 }
    expect(avaliarPlausibilidade(fraco, { w: W, h: H }, null).canalD!.aceito).toBe(false)
  })

  it('com a largura da diáfise: raio e distância ao eixo fora de proporção reprovam a cabeça', () => {
    const p = normal(); p.canal.D = { ...p.canal.D!, larguraDiafise: 40 }; p.canal.E = { ...p.canal.E!, larguraDiafise: 40 }
    expect(avaliarPlausibilidade(p, { w: W, h: H }, null).cabecaD!.aceito).toBe(true) // r 40 = 1 ws; 2,5 ws medial
    const pequena = structuredClone(p); pequena.canal.D!.larguraDiafise = 70 // r = 0,57 ws
    expect(avaliarPlausibilidade(pequena, { w: W, h: H }, null).cabecaD!.motivo).toMatch(/proporção/)
    const forame = structuredClone(p); forame.canal.D!.larguraDiafise = 20 // 5 ws medial (r = 2 ws ainda passa)
    expect(avaliarPlausibilidade(forame, { w: W, h: H }, null).cabecaD!.motivo).toMatch(/medial demais/)
  })

  it('par com alturas que diferem mais de 0,9 raio: as duas caem (cabeça destruída ou luxada contra a boa)', () => {
    const v = avaliarPlausibilidade(comCabeca('E', vec(700, 420)), { w: W, h: H }, null) // 40 px = 1 raio
    expect(v.cabecaD!.aceito).toBe(false)
    expect(v.cabecaE!.motivo).toMatch(/alturas/)
    expect(avaliarPlausibilidade(comCabeca('E', vec(700, 410)), { w: W, h: H }, null).cabecaE!.aceito).toBe(true) // 0,75 raio
  })

  it('trocânter menor: só entre 2,2 e 5,2 raios abaixo da cabeça e medial ao eixo', () => {
    const p = normal(); p.trocanterMenor!.D = { ponto: vec(240, 450), confianca: 0.4 } // 1,75 raio abaixo
    expect(avaliarPlausibilidade(p, { w: W, h: H }, null).trocanterD!.aceito).toBe(false)
    const lateral = normal(); lateral.trocanterMenor!.D = { ponto: vec(190, 520), confianca: 0.4 } // lateral ao eixo
    expect(avaliarPlausibilidade(lateral, { w: W, h: H }, null).trocanterD!.motivo).toMatch(/cortical medial/)
  })
})

describe('filtro ligado na saída do autoMarcos', () => {
  const leitura = (): ResultadoMarcos => ({
    detector: 'teste',
    cabeca: {
      // "cabeça" direita sobre o sacro, como na pelve-1
      D: { valor: { centro: vec(324, 255), raio: 74, borda: [0, 1, 2, 3, 4, 5].map((k) => vec(324 + 74 * Math.cos(k), 255 + 74 * Math.sin(k))) }, confianca: 0.65, detalhe: 'sintética' },
      E: { valor: { centro: vec(478, 270), raio: 32, borda: [0, 1, 2, 3, 4, 5].map((k) => vec(478 + 32 * Math.cos(k), 270 + 32 * Math.sin(k))) }, confianca: 0.65, detalhe: 'sintética' },
    },
    trocanterMenor: {},
    canal: {},
    avisos: [],
    dimensoes: { w: 630, h: 510 },
  })
  it('marco reprovado não entra no plano e aparece no relatório como "marque à mão"', () => {
    const p0 = planoVazio()
    const r = aplicarLeitura(p0, leitura())
    expect(r.plano.marcos.D.bordaCabeca).toEqual([])
    expect(r.plano.marcos.E.bordaCabeca).toEqual([])
    const it = r.itens.find((x) => x.marco.startsWith('Cabeça femoral direita'))!
    expect(it.aplicado).toBe(false)
    expect(it.detalhe).toMatch(/Marque à mão/)
  })
  it('filtrar de novo não repete descartados nem muda o que passou', () => {
    const a = filtrarPlausiveis(leitura(), { w: 630, h: 510 }, null)
    const b = filtrarPlausiveis(a, { w: 630, h: 510 }, null)
    expect(b.descartados!.length).toBe(a.descartados!.length)
  })
  it('sem as duas lágrimas no plano, cúpula e haste não são posicionadas', () => {
    const p0 = planoVazio()
    p0.calibracao = { ...p0.calibracao, metodo: 'esfera', mmPorPx: 0.6, confianca: 'alta' }
    const perfis = Array.from({ length: 10 }, (_, i) => ({ y: 330 + i * 15, e1: 112, e2: 128, centro: 120, largura: 16, contraste: 0.3, c1: 106, c2: 134 }))
    const r = aplicarLeitura(p0, {
      detector: 'teste', avisos: [], trocanterMenor: {},
      cabeca: { D: { valor: { centro: vec(170, 270), raio: 34, borda: [0, 1, 2, 3].map((k) => vec(170 + 34 * Math.cos(k), 270 + 34 * Math.sin(k))) }, confianca: 0.65, detalhe: '' } },
      canal: { D: { valor: { a: 120, b: 0, proximal: vec(120, 330), distal: vec(120, 465), perfis, validos: 10, total: 12, istmo: perfis[5] }, confianca: 0.9, detalhe: '' } },
    })
    expect(r.plano.cupula).toBeUndefined()
    expect(r.plano.haste).toBeUndefined()
    expect(r.avisos.join(' ')).toMatch(/lágrimas/)
  })
})

/**
 * Regressão nas radiografias dos casos (pelve-1, pelve-2 e necrose), só se o @napi-rs/canvas (dependência
 * transitiva) puder decodificar JPEG em Node. Nenhuma cabeça reprovada pode chegar ao plano, e a necrose
 * (onde o detector acerta as duas cabeças) continua aceita.
 */
const canvas = await import('@napi-rs/canvas').catch(() => null)
async function lerCaso(arquivo: string) {
  const { loadImage, createCanvas } = canvas!
  const img = await loadImage(new URL(`../public/casos/${arquivo}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
  const e = Math.min(1, 900 / Math.max(img.width, img.height))
  const w = Math.round(img.width * e), h = Math.round(img.height * e)
  const cv = createCanvas(w, h), ctx = cv.getContext('2d')
  ctx.setTransform(e, 0, 0, e, 0, 0); ctx.drawImage(img, 0, 0)
  const d = ctx.getImageData(0, 0, w, h).data, px = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) px[i] = (0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]) / 255
  return { entrada: { imagem: { w, h, px }, escala: e }, w: img.width, h: img.height }
}

/**
 * Centros e raios das cabeças marcados à mão nas radiografias dos casos (gabarito da avaliação de 14/12/2026,
 * px da imagem original). Nenhuma cabeça aplicada pode ficar a mais de 1 raio deles.
 */
const CABECAS_CASOS: Record<string, { D: [number, number, number]; E: [number, number, number] }> = {
  'pelve-ap-normal-1.jpg': { D: [172, 286, 33], E: [472, 287, 33] },
  'pelve-ap-normal-2.jpg': { D: [172, 187, 32], E: [456, 192, 32] },
  'quadril-real-necrose-pre.jpg': { D: [308, 436, 70], E: [962, 420, 66] },
}

describe.skipIf(!canvas)('regressão do Reconhecer nas radiografias dos casos', () => {
  for (const [arquivo, mmPorPx] of [['pelve-ap-normal-1.jpg', 0.6], ['pelve-ap-normal-2.jpg', null]] as const) {
    it(`${arquivo}: nenhuma cabeça absurda (sacro, asa do ilíaco, forame) é aplicada`, async () => {
      const { entrada } = await lerCaso(arquivo)
      const r = await detectorClassico.detectar(entrada)
      for (const l of ['D', 'E'] as const) {
        const c = r.cabeca[l], [x, y, raio] = CABECAS_CASOS[arquivo][l]
        if (c && c.confianca >= CONFIANCA_MINIMA) expect(Math.hypot(c.valor.centro.x - x, c.valor.centro.y - y), `${arquivo} ${l}`).toBeLessThanOrEqual(raio)
      }
      const p0 = planoVazio()
      if (mmPorPx) p0.calibracao = { ...p0.calibracao, metodo: 'distancia-conhecida', mmPorPx, confianca: 'baixa' }
      const ap = aplicarLeitura(p0, r)
      // lágrimas desligadas: sem elas no plano, cúpula e haste nunca são posicionadas pela leitura
      expect(ap.plano.marcos.lagrimaD).toBeUndefined()
      expect(ap.plano.cupula).toBeUndefined()
      expect(ap.plano.haste).toBeUndefined()
    }, 60000)
  }
  it('pelve-ap-normal-2.jpg: as duas cabeças e os dois canais certos são aceitos', async () => {
    const { entrada } = await lerCaso('pelve-ap-normal-2.jpg')
    const r = await detectorClassico.detectar(entrada)
    expect(r.cabeca.D).toBeDefined()
    expect(r.cabeca.E).toBeDefined()
    expect(r.canal.D).toBeDefined()
    expect(r.canal.E).toBeDefined()
  }, 60000)
  it('pelve-ap-normal-1.jpg: o detector cru ainda propõe a cabeça direita errada, e ela não chega ao plano', async () => {
    const { entrada } = await lerCaso('pelve-ap-normal-1.jpg')
    const r = await detectorClassico.detectar(entrada)
    expect(r.cabeca.D).toBeUndefined()
    expect(r.descartados!.some((x) => x.marco.startsWith('Cabeça femoral') || x.marco.startsWith('Eixo do canal femoral direito'))).toBe(true)
  }, 60000)
  it('quadril-real-necrose-pre.jpg: as duas cabeças certas continuam aceitas', async () => {
    const { entrada } = await lerCaso('quadril-real-necrose-pre.jpg')
    const r = await detectorClassico.detectar(entrada)
    expect(r.cabeca.D).toBeDefined()
    expect(r.cabeca.E).toBeDefined()
    for (const l of ['D', 'E'] as const) {
      const [x, y, raio] = CABECAS_CASOS['quadril-real-necrose-pre.jpg'][l]
      expect(Math.hypot(r.cabeca[l]!.valor.centro.x - x, r.cabeca[l]!.valor.centro.y - y)).toBeLessThanOrEqual(raio)
    }
  }, 60000)
})

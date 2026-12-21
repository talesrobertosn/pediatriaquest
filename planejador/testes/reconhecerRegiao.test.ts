import { readFileSync, readdirSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { avaliarRegiao, classificarRegiao, REGIOES_AJUSTADAS, CLASSES_REGIAO, GRUPOS_REGIAO, LADO_REGIAO, agruparProbabilidades, decidirRegiao, grupoDaRegiao, tensorDeRgba } from '../../src/planejador/v2/motor/reconhecerRegiao'

const probs = (m: Record<string, number>) => CLASSES_REGIAO.map((c) => m[c] ?? 0)

describe('reconhecer a região', () => {
  it('soma as classes de cada grupo', () => {
    const r = agruparProbabilidades(probs({ ANKLE: 0.4, FOOT: 0.35, KNEE: 0.1, CHEST: 0.15 }))
    expect(r[0]).toEqual({ grupo: 'tornozelo-pe', p: expect.closeTo(0.75, 5) })
    expect(r[1].grupo).toBe('joelho')
  })
  it('só sugere com confiança alta; senão se abstém', () => {
    expect(decidirRegiao(agruparProbabilidades(probs({ WRIST: 0.75, HAND: 0.05, KNEE: 0.1 }))).alta).toBe('punho-mao')
    expect(decidirRegiao(agruparProbabilidades(probs({ PELVIS: 0.4, LUMBAR_SPINE: 0.29 }))).alta).toBeNull()
    // "membro inteiro" nunca é sugestão
    expect(decidirRegiao(agruparProbabilidades(probs({ LOWER_EXTREMITY: 0.95 }))).alta).toBeNull()
  })
  it('todo grupo da grade tem região do catálogo e a ordem das classes tem 33 itens', () => {
    expect(CLASSES_REGIAO).toHaveLength(33)
    for (const g of GRUPOS_REGIAO) for (const r of g.regioes) expect(grupoDaRegiao(r)).toBe(g.id)
  })
  it('o tensor tem 3 x 224 x 224 com a normalização da ImageNet', () => {
    const n = LADO_REGIAO * LADO_REGIAO, px = new Uint8ClampedArray(n * 4).fill(255)
    const t = tensorDeRgba(px, LADO_REGIAO, LADO_REGIAO)
    expect(t).toHaveLength(3 * n)
    expect(t[0]).toBeCloseTo((1 - 0.485) / 0.229, 5)
    expect(t[2 * n]).toBeCloseTo((1 - 0.406) / 0.225, 5)
  })
})

describe('classificador ajustado aos grupos do planejador', () => {
  it('combina as duas saídas quando a região especializada é nítida', () => {
    const pelve = classificarRegiao(probs({ PELVIS: 0.4, LUMBAR_SPINE: 0.29, ABDOMEN: 0.31 }), [0.9, 0.02, 0.02, 0.02, 0.02, 0.02])
    expect(decidirRegiao(pelve).alta).toBe('quadril')
    const tornozelo = classificarRegiao(probs({ LOWER_EXTREMITY: 0.85, ANKLE: 0.15 }), [0, 0, 1, 0, 0, 0])
    expect(decidirRegiao(tornozelo).alta).toBe('tornozelo-pe')
  })

  it('mantém a classificação anterior para os grupos ausentes no ajuste e na dúvida', () => {
    for (const p of [probs({ CHEST: 0.8, SHOULDER: 0.2 }), probs({ FEMUR: 0.9 }), probs({ SPINE: 0.9 }), probs({ ANKLE: 0.85, WRIST: 0.15 })]) {
      expect(classificarRegiao(p, [0, 1, 0, 0, 0, 0])).toEqual(agruparProbabilidades(p))
    }
    const p = probs({ PELVIS: 0.55, KNEE: 0.45 })
    expect(classificarRegiao(p, [0.4, 0.6, 0, 0, 0, 0])).toEqual(agruparProbabilidades(p))
  })

  it('não sugere em imagens muito estreitas, inclusive com confiança originalmente alta', () => {
    const p = probs({ WRIST: 0.9, LOWER_EXTREMITY: 0.1 }), ajuste = [0, 0, 0, 1, 0, 0]
    expect(avaliarRegiao(p, ajuste, 28, 224)).toEqual({ alta: null, ranking: agruparProbabilidades(p) })
    expect(avaliarRegiao(p, ajuste, 224, 63).alta).toBeNull()
    expect(avaliarRegiao(p, ajuste, 64, 224).alta).toBe('punho-mao')
  })

  it('separa os arquivos, exames e identificadores do treino das referências', () => {
    const nomes = new Set<string>(), hashes = new Set<string>(), graz = new Set<string>()
    const pasta = resolve(__dirname, '../../docs/planejador')
    const registros = JSON.parse(readFileSync(resolve(pasta, 'regiao-treino.json'), 'utf8'))
    expect(registros).toHaveLength(694)
    for (const { arquivo, sha256, grupo, origem } of registros) {
      expect(REGIOES_AJUSTADAS).toContain(grupo)
      expect(sha256).toMatch(/^[a-f0-9]{64}$/)
      expect(hashes.has(sha256)).toBe(false)
      hashes.add(sha256)
      nomes.add(basename(arquivo).replace('_image.jpg', '.jpg'))
      if (origem === 'GRAZPEDWRI-DX') {
        for (const id of arquivo.split('_').slice(0, 2)) {
          expect(graz.has(id)).toBe(false)
          graz.add(id)
        }
      }
    }
    for (const f of readdirSync(resolve(pasta, 'referencias')).filter(f => f.endsWith('.json'))) {
      for (const { imagem } of JSON.parse(readFileSync(resolve(pasta, 'referencias', f), 'utf8')).registros) {
        expect(hashes.has(imagem.sha256) || hashes.has(imagem.sha256Salva)).toBe(false)
        expect(nomes.has(imagem.arquivo.replace(/^fracatlas-/, ''))).toBe(false)
        if (imagem.arquivo.startsWith('graz-')) {
          for (const id of imagem.arquivo.slice(5).split('_').slice(0, 2)) expect(graz.has(id)).toBe(false)
        }
      }
    }
  })
})

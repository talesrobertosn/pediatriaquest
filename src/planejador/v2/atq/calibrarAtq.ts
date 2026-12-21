/**
 * Passo Calibrar da ATQ: as quatro formas de dar a escala (esfera, régua, cabeça protética de diâmetro conhecido e sem
 * marcador). Só a escolha e a leitura do campo; as contas são do núcleo (nucleo/calibracao.ts). Puro, testado em
 * planejador/testes/atqCalibrar.test.ts.
 */
import {
  calibrada, calibrarPorCabecaProtese, calibrarPorDistancia, calibrarPorEsfera, calibrarSemMarcador, type Calibracao,
} from '../../nucleo/calibracao'
import type { Vec } from '../../nucleo/geometria'

export type MetodoAtq = 'esfera' | 'distancia' | 'cabecaCal' | 'semMarcador'

export interface DefMetodo {
  rot: string
  /** pontos que a pessoa toca na imagem (0 = nenhum: só o valor) */
  minimo: number
  maximo: number
  /** valor que o campo já traz (mm); NaN = a pessoa digita */
  padrao: number
  campo: string
  frase: string
}

/**
 * 25 mm é a esfera de calibração mais usada (e a do caso com esfera); 32 mm, a cabeça protética mais comum hoje;
 * 430 mm, o lado maior do filme de 35 × 43 cm em que a bacia AP costuma sair. Todos editáveis: o valor certo é o
 * do objeto da radiografia.
 */
export const METODOS: Record<MetodoAtq, DefMetodo> = {
  esfera: { rot: 'Esfera', minimo: 3, maximo: 8, padrao: 25, campo: 'Ø esfera', frase: 'Toque na borda da esfera em 3 a 8 pontos. O diâmetro já vem em 25 mm: troque se a sua for outra.' },
  distancia: { rot: 'Régua', minimo: 2, maximo: 2, padrao: NaN, campo: 'Distância', frase: 'Toque nas duas pontas de uma distância conhecida (régua ou objeto) e digite o valor real.' },
  cabecaCal: { rot: 'Cabeça', minimo: 3, maximo: 8, padrao: 32, campo: 'Ø cabeça', frase: 'Prótese no outro quadril (ou no pós): toque na borda da cabeça protética em 3 a 8 pontos e confira o diâmetro dela no registro da cirurgia.' },
  semMarcador: { rot: 'Sem marcador', minimo: 0, maximo: 0, padrao: 430, campo: 'Largura do filme', frase: 'Sem esfera nem régua: a escala sai da largura do filme (imagem inteira, sem recorte) com ampliação presumida de 120%. É só estimativa.' },
}

export const ehMetodoAtq = (x: string): x is MetodoAtq => x in METODOS

/** Número digitado em mm, aceitando vírgula ("25,4") e espaços; vazio ou inválido = NaN. */
export function lerMm(s: string): number {
  const t = s.trim().replace(/\s/g, '').replace(',', '.')
  if (!t || !/^\d*\.?\d+$|^\d+\.$/.test(t)) return NaN
  const v = Number(t)
  return Number.isFinite(v) ? v : NaN
}

/** Por que o Aplicar não vale agora (null = pode aplicar). O texto aparece junto do botão desligado. */
export function porqueNaoAplica(m: MetodoAtq, pts: number, valor: number, o: { detectorMmPx?: number } = {}): string | null {
  const d = METODOS[m]
  if (pts < d.minimo) return d.minimo === 2 ? `Toque nas duas pontas (${pts} de 2).` : `Toque em pelo menos ${d.minimo} pontos na borda (${pts} de ${d.minimo}).`
  if (m === 'semMarcador' && o.detectorMmPx) return null
  if (!(valor > 0)) return m === 'distancia' ? 'Digite a distância real, em mm.' : m === 'semMarcador' ? 'Digite a largura real do filme, em mm.' : 'Digite o diâmetro real, em mm.'
  if (m === 'semMarcador' && valor < 100) return 'Largura do filme pequena demais: use o tamanho do filme inteiro, em mm (ex.: 430).'
  return null
}

/** A calibração de cada forma, pelas contas do núcleo. `larguraPx`: largura da imagem inteira (sem marcador). */
export function calibrarAtq(m: MetodoAtq, pts: Vec[], valor: number, o: { larguraPx: number; detectorMmPx?: number; ampliacao?: number }): Calibracao {
  if (m === 'esfera') return calibrarPorEsfera(pts.slice(0, 8), valor)
  if (m === 'cabecaCal') return calibrarPorCabecaProtese(pts.slice(0, 8), valor)
  if (m === 'distancia') return calibrarPorDistancia(pts[0], pts[1], valor)
  return calibrarSemMarcador({ larguraPx: o.larguraPx, larguraDetectorMm: o.detectorMmPx ? undefined : valor, mmPorPxDetector: o.detectorMmPx, fator: o.ampliacao ?? 1.2 })
}

/** A forma do núcleo que corresponde a cada botão (para o ✓ no botão). */
export function metodoDoBotao(c: Calibracao): MetodoAtq | null {
  if (c.metodo === 'esfera') return 'esfera'
  if (c.metodo === 'cabeca-protese') return 'cabecaCal'
  if (c.metodo === 'distancia-conhecida') return 'distancia'
  if (c.metodo === 'magnificacao-presumida' && c.origem.semMarcador) return 'semMarcador'
  return null
}

/**
 * Ampliação da radiografia no plano do objeto de calibração: pixel do detector ÷ mm do paciente por pixel. Só existe
 * quando o pixel do detector é conhecido (DICOM) ou quando ela foi presumida (sem marcador). NaN quando não se sabe.
 */
export function ampliacaoDa(c: Calibracao, detectorMmPx?: number): number {
  if (!calibrada(c)) return NaN
  if (c.metodo === 'magnificacao-presumida') return Number(c.origem.fator)
  if (c.metodo === 'dicom-detector-com-magnificacao') return Number(c.origem.magnificacaoEstimada)
  return detectorMmPx && detectorMmPx > 0 ? detectorMmPx / c.mmPorPx : NaN
}

/** Escala que veio de um objeto medido na própria radiografia (ou do DICOM calibrado): o selo "Escala medida". */
export function escalaMedida(c: Calibracao): boolean {
  return calibrada(c) && !escalaDeExemplo(c) &&
    (c.metodo === 'esfera' || c.metodo === 'cabeca-protese' || c.metodo === 'distancia-conhecida' || c.metodo === 'dicom-calibrado-no-paciente')
}

// As descrições dos planos antigos trazem “hipotética” e as novas também usam “hipótese”.
export function escalaDeExemplo(cal: Calibracao): boolean {
  return cal.metodo !== 'nenhuma' && /hip[oó]t|fresa|escala (de exemplo|estimada)/i.test(cal.descricao)
}

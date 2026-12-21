import type { Regiao } from '../catalogo/casos'

/** A classificação local ajuda a filtrar o catálogo. A confirmação fica com a pessoa. */
export type GrupoRegiao = 'quadril' | 'joelho' | 'tornozelo-pe' | 'punho-mao' | 'ombro' | 'cotovelo' | 'coluna' | 'membro-inteiro'

export const GRUPOS_REGIAO: { id: GrupoRegiao; nome: string; regioes: Regiao[] }[] = [
  { id: 'quadril', nome: 'Bacia e quadril', regioes: ['pelve-quadril', 'quadril-infantil'] },
  { id: 'joelho', nome: 'Joelho', regioes: ['joelho'] },
  { id: 'tornozelo-pe', nome: 'Tornozelo e pé', regioes: ['tornozelo-pe'] },
  { id: 'punho-mao', nome: 'Punho e mão', regioes: ['punho-mao'] },
  { id: 'ombro', nome: 'Ombro', regioes: ['ombro'] },
  { id: 'cotovelo', nome: 'Cotovelo', regioes: ['cotovelo'] },
  { id: 'coluna', nome: 'Coluna', regioes: ['coluna'] },
  { id: 'membro-inteiro', nome: 'Membro inteiro', regioes: ['perna-eixo'] },
]

export const grupoDaRegiao = (r: Regiao): GrupoRegiao => GRUPOS_REGIAO.find((g) => g.regioes.includes(r))!.id


/**
 * O classificador de região do corpo (emon5122/xray-bodypart-classifier, ConvNeXt-Tiny, Apache-2.0, int8):
 * 33 classes DICOM; aqui elas viram os 8 grupos da grade. Ordem = classes.txt da origem.
 */
export const MODELO_REGIAO = 'regiao-xray-v2.onnx'
export const CLASSES_REGIAO = ['ABDOMEN', 'ANKLE', 'ARM', 'CERVICAL_SPINE', 'CHEST', 'DORSAL_SPINE', 'ELBOW', 'EXTREMITY', 'FEMUR', 'FINGER', 'FOOT', 'FOREARM', 'HAND', 'HEAD', 'HEEL', 'HIP', 'KNEE', 'KUB', 'LEG', 'LOWER_EXTREMITY', 'LUMBAR_SPINE', 'NASOPHARYNX', 'NECK', 'PELVIS', 'PNS', 'SHOULDER', 'SI_JOINT', 'SKULL', 'SPINE', 'TEMPORAL_BONE', 'TIBIA', 'UPPER_EXTREMITY', 'WRIST'] as const
const GRUPO_DA_CLASSE: Record<string, GrupoRegiao> = {
  PELVIS: 'quadril', HIP: 'quadril', SI_JOINT: 'quadril', KUB: 'quadril', KNEE: 'joelho', ANKLE: 'tornozelo-pe', FOOT: 'tornozelo-pe', HEEL: 'tornozelo-pe',
  WRIST: 'punho-mao', HAND: 'punho-mao', FINGER: 'punho-mao', FOREARM: 'punho-mao', UPPER_EXTREMITY: 'punho-mao', SHOULDER: 'ombro', ARM: 'ombro', ELBOW: 'cotovelo',
  CERVICAL_SPINE: 'coluna', DORSAL_SPINE: 'coluna', LUMBAR_SPINE: 'coluna', SPINE: 'coluna', NECK: 'coluna',
  LEG: 'membro-inteiro', TIBIA: 'membro-inteiro', FEMUR: 'membro-inteiro', LOWER_EXTREMITY: 'membro-inteiro', EXTREMITY: 'membro-inteiro',
}

/** Entrada da rede: a imagem inteira cabe num quadrado de 224 px (fundo preto, sem cortar as bordas), NCHW, normalização ImageNet. */
export const LADO_REGIAO = 224
export function tensorDeRgba(rgba: ArrayLike<number>, w: number, h: number): Float32Array {
  const n = LADO_REGIAO * LADO_REGIAO, out = new Float32Array(3 * n), M = [0.485, 0.456, 0.406], S = [0.229, 0.224, 0.225]
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[c * n + i] = ((rgba[i * 4 + c] / 255) - M[c]) / S[c]
  void w; void h
  return out
}

export interface LeituraRegiao { grupo: GrupoRegiao; p: number }
/** Soma as probabilidades das classes de cada grupo, da maior para a menor. */
export function agruparProbabilidades(probs: ArrayLike<number>): LeituraRegiao[] {
  const soma = new Map<GrupoRegiao, number>()
  CLASSES_REGIAO.forEach((c, i) => { const g = GRUPO_DA_CLASSE[c]; if (g) soma.set(g, (soma.get(g) ?? 0) + (probs[i] ?? 0)) })
  return [...soma].map(([grupo, p]) => ({ grupo, p })).sort((a, b) => b.p - a.p)
}

/** Mesma ordem da saída adicional do ONNX, definida em treinar_regiao.py. */
export const REGIOES_AJUSTADAS: GrupoRegiao[] = ['quadril', 'joelho', 'tornozelo-pe', 'punho-mao', 'ombro', 'cotovelo']

/** A cabeça especializada desconhece coluna, membro inteiro e imagens fora do catálogo.
 * Mantemos o resultado original nesses casos. LOWER_EXTREMITY também inclui tornozelos,
 * por isso só essa classe ambígua pode ceder espaço à cabeça especializada. */
export function classificarRegiao(probs: ArrayLike<number>, regioes: ArrayLike<number>): LeituraRegiao[] {
  const original = agruparProbabilidades(probs)
  const fora = 1 - original.reduce((n, x) => n + x.p, 0)
  const membro = original.find(x => x.grupo === 'membro-inteiro')!.p
  const explicito = membro - probs[CLASSES_REGIAO.indexOf('LOWER_EXTREMITY')]
  if (decidirRegiao(original).alta || original[0].grupo === 'coluna' || fora >= original[0].p ||
      (original[0].grupo === 'membro-inteiro' && explicito >= membro / 2) ||
      regioes.length !== REGIOES_AJUSTADAS.length || Math.max(...Array.from(regioes)) < 0.65) return original
  return original.map(({ grupo, p }) => {
    const indice = REGIOES_AJUSTADAS.indexOf(grupo)
    return { grupo, p: 0.35 * p + 0.65 * (indice < 0 ? 0 : regioes[indice]) }
  }).sort((a, b) => b.p - a.p)
}

/**
 * Só há sugestão com confiança ALTA: grupo com p >= 0.7, 0.3 à frente do segundo, e que não seja "membro inteiro"
 * (a rede chama de membro um tornozelo com a perna junto; nesse caso a pessoa escolhe). Senão: abstenção.
 */
export const P_ALTA = 0.7, MARGEM_ALTA = 0.3
export function decidirRegiao(ranking: LeituraRegiao[]): { alta: GrupoRegiao | null; ranking: LeituraRegiao[] } {
  const [a, b] = ranking
  const alta = a && a.p >= P_ALTA && a.p - (b?.p ?? 0) >= MARGEM_ALTA && a.grupo !== 'membro-inteiro' ? a.grupo : null
  return { alta, ranking }
}

/** O mapa final do ConvNeXt tem passo de 32 px. Com menos de duas células no
 * eixo curto, a cabeça ajustada perde o contexto da imagem. Preservar a ordem
 * original para avaliação e pedir confirmação manual, sem sugestão automática. */
export function avaliarRegiao(probs: ArrayLike<number>, regioes: ArrayLike<number>, largura: number, altura: number) {
  if (Math.min(largura, altura) < 2 * 32) return { alta: null, ranking: agruparProbabilidades(probs) }
  return decidirRegiao(classificarRegiao(probs, regioes))
}

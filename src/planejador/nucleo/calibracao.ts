import { ajustarCirculo, dist, type Vec } from './geometria'

/**
 * Motor de calibração. Produz um único número (mm do paciente por pixel da
 * imagem), sempre acompanhado do método e de um nível de confiança.
 *
 * Princípio: PixelSpacing/ImagerPixelSpacing de um DICOM de radiografia
 * projetiva mede o DETECTOR, não o paciente. O objeto (quadril) está entre a
 * fonte e o detector e sai ampliado (~115–125% na pelve). Por isso o
 * espaçamento do detector, sozinho, NUNCA é tratado como calibração clínica.
 */

export type MetodoCalibracao =
  | 'esfera'
  | 'cabeca-protese'
  | 'distancia-conhecida'
  | 'dicom-detector-com-magnificacao'
  | 'dicom-calibrado-no-paciente'
  | 'magnificacao-presumida'
  | 'nenhuma'

export type Confianca = 'alta' | 'moderada' | 'baixa' | 'nenhuma'

export interface Calibracao {
  metodo: MetodoCalibracao
  mmPorPx: number
  confianca: Confianca
  /** Texto curto que vai ao relatório */
  descricao: string
  /** Dados brutos para refazer o cálculo (auditoria) */
  origem: Record<string, unknown>
  avisos: string[]
}

export const SEM_CALIBRACAO: Calibracao = {
  metodo: 'nenhuma',
  mmPorPx: 1,
  confianca: 'nenhuma',
  descricao: 'Imagem não calibrada: medidas em pixels, sem valor dimensional.',
  origem: {},
  avisos: ['Sem calibração: uso apenas educacional, nenhuma medida em mm é confiável.'],
}

/** Esfera radiopaca de diâmetro conhecido; pontos marcados na borda em px. */
export function calibrarPorEsfera(bordaPx: Vec[], diametroRealMm: number): Calibracao {
  if (!(diametroRealMm > 0)) throw new Error('Diâmetro da esfera inválido')
  const c = ajustarCirculo(bordaPx)
  const mmPorPx = diametroRealMm / (2 * c.raio)
  const avisos: string[] = []
  const rmsRel = c.rms / c.raio
  if (bordaPx.length < 6) avisos.push('Poucos pontos na borda da esfera; marque ao menos 6 para estimar o erro.')
  if (rmsRel > 0.03) avisos.push(`A borda marcada não é bem circular (resíduo ${(rmsRel * 100).toFixed(1)}% do raio).`)
  if (c.raio < 20) avisos.push('Esfera com menos de 40 px de diâmetro: erro de 1 px já passa de 2,5%.')
  avisos.push(
    'A esfera só calibra o plano em que está. Se ela não estiver na altura do centro da cabeça femoral (distância ao filme), o erro de magnificação persiste.',
  )
  // erro relativo estimado: incerteza do raio ~ rms/sqrt(n) + meio pixel de quantização
  const incerteza = (c.rms / Math.sqrt(bordaPx.length) + 0.5) / c.raio
  return {
    metodo: 'esfera',
    mmPorPx,
    confianca: incerteza < 0.01 && rmsRel <= 0.03 ? 'alta' : incerteza < 0.025 ? 'moderada' : 'baixa',
    descricao: `Esfera de ${diametroRealMm} mm (raio ajustado ${c.raio.toFixed(2)} px, incerteza ≈ ${(incerteza * 100).toFixed(1)}%).`,
    origem: { pontos: bordaPx, diametroRealMm, raioPx: c.raio, centroPx: c.centro, rmsPx: c.rms, incertezaRelativa: incerteza },
    avisos,
  }
}

/**
 * Cabeça protética de diâmetro conhecido (a ATQ do outro lado, no pré; a do próprio lado, no pós), pelo registro da
 * cirurgia: a mesma conta
 * da esfera (círculo ajustado na borda), com o aviso de que a cabeça fica no plano do quadril (melhor que uma esfera
 * entre as coxas) mas o diâmetro precisa ser o da prótese implantada, não um valor típico.
 */
export function calibrarPorCabecaProtese(bordaPx: Vec[], diametroRealMm: number): Calibracao {
  if (!(diametroRealMm > 0)) throw new Error('Diâmetro da cabeça inválido')
  const e = calibrarPorEsfera(bordaPx, diametroRealMm)
  return {
    ...e,
    metodo: 'cabeca-protese',
    descricao: `Cabeça protética de ${diametroRealMm} mm (raio ajustado ${(e.origem.raioPx as number).toFixed(2)} px, incerteza ≈ ${((e.origem.incertezaRelativa as number) * 100).toFixed(1)}%).`,
    avisos: [
      ...e.avisos.filter((a) => !a.startsWith('A esfera só calibra')).map((a) => a.replace('da esfera', 'da cabeça').replace('Esfera com', 'Cabeça com')),
      'Use o diâmetro da cabeça implantada (registro da cirurgia ou etiqueta). A cabeça fica na altura do quadril, como o que se mede.',
    ],
  }
}

/**
 * Sem marcador (nem esfera, nem régua, nem DICOM calibrado): o tamanho do pixel no detector dividido por uma
 * magnificação presumida (120% na pelve: Archibeck 2016/2017; Boese 2019). O pixel do detector vem do DICOM ou, numa
 * imagem comum, da largura real do filme/detector que a imagem inteira cobre (ex.: 430 mm no 35 × 43 cm deitado).
 * Confiança sempre baixa: o erro de tamanho chega a um número de componente.
 */
export function calibrarSemMarcador(o: { larguraPx: number; larguraDetectorMm?: number; mmPorPxDetector?: number; fator?: number }): Calibracao {
  const fator = o.fator ?? 1.2
  const det = o.mmPorPxDetector && o.mmPorPxDetector > 0 ? o.mmPorPxDetector
    : o.larguraDetectorMm && o.larguraDetectorMm > 0 && o.larguraPx > 0 ? o.larguraDetectorMm / o.larguraPx : NaN
  if (!Number.isFinite(det) || !(fator >= 1)) throw new Error('Informe a largura do filme (ou abra o DICOM) e uma ampliação de 100% ou mais')
  const base = magnificacaoPresumida(Number(det.toFixed(5)), fator)
  const fonte = o.mmPorPxDetector ? 'pixel do detector (DICOM)' : `filme de ${o.larguraDetectorMm} mm em ${Math.round(o.larguraPx)} px`
  return {
    ...base,
    descricao: `Sem marcador: ${fonte}, ampliação presumida de ${Math.round(fator * 100)}%.`,
    origem: { ...base.origem, larguraPx: o.larguraPx, larguraDetectorMm: o.larguraDetectorMm, semMarcador: true },
    avisos: [...base.avisos, 'Sem marcador: a imagem precisa mostrar o filme inteiro (sem recorte). Prefira a esfera ou a régua na altura do quadril.'],
  }
}

/** Dois pontos separados por distância real conhecida (régua, objeto de dimensão conhecida). */
export function calibrarPorDistancia(a: Vec, b: Vec, distanciaRealMm: number): Calibracao {
  const px = dist(a, b)
  if (px <= 0 || !(distanciaRealMm > 0)) throw new Error('Distância inválida')
  const incerteza = 1 / px // ±0,5 px em cada ponta
  return {
    metodo: 'distancia-conhecida',
    mmPorPx: distanciaRealMm / px,
    confianca: incerteza < 0.01 ? 'moderada' : 'baixa',
    descricao: `Distância conhecida de ${distanciaRealMm} mm sobre ${px.toFixed(1)} px.`,
    origem: { a, b, distanciaRealMm, px, incertezaRelativa: incerteza },
    avisos: ['O objeto de referência precisa estar no mesmo plano (altura) do quadril.'],
  }
}

export interface MetadadosDicom {
  /** (0028,0030) PixelSpacing, mm [linha, coluna] */
  pixelSpacing?: [number, number]
  /** (0018,1164) ImagerPixelSpacing, mm no plano do detector */
  imagerPixelSpacing?: [number, number]
  /** (0018,1114) EstimatedRadiographicMagnificationFactor */
  magnificacaoEstimada?: number
  /** (0028,0A02) PixelSpacingCalibrationType, ex.: 'GEOMETRY' | 'FIDUCIAL' */
  tipoCalibracao?: string
}

/**
 * Lê o que o DICOM diz e devolve a melhor calibração DISPONÍVEL, sempre
 * rebaixando a confiança: o fator de magnificação do cabeçalho é uma
 * estimativa do equipamento para um plano genérico, não para o quadril
 * deste paciente.
 */
export function calibrarPorDicom(m: MetadadosDicom): Calibracao {
  const avisos = ['Calibração derivada do cabeçalho DICOM. Prefira confirmar com esfera ou objeto de tamanho conhecido.']
  const spacingValido = (v: [number, number] | undefined) => !!v && v.every((x) => Number.isFinite(x) && x > 0)
  if (spacingValido(m.pixelSpacing) && m.pixelSpacing && m.tipoCalibracao && /GEOMETRY|FIDUCIAL/i.test(m.tipoCalibracao)) {
    const [r, c] = m.pixelSpacing
    if (Math.abs(r - c) / r > 0.01) avisos.push('Pixels não quadrados; o PoC usa a média.')
    return {
      metodo: 'dicom-calibrado-no-paciente',
      mmPorPx: (r + c) / 2,
      confianca: 'moderada',
      descricao: `PixelSpacing ${r}×${c} mm, calibrado no equipamento (${m.tipoCalibracao}).`,
      origem: { ...m },
      avisos,
    }
  }
  const det = spacingValido(m.imagerPixelSpacing) ? m.imagerPixelSpacing : spacingValido(m.pixelSpacing) ? m.pixelSpacing : undefined
  if (det && m.magnificacaoEstimada && Number.isFinite(m.magnificacaoEstimada) && m.magnificacaoEstimada > 1) {
    const mm = (det[0] + det[1]) / 2 / m.magnificacaoEstimada
    return {
      metodo: 'dicom-detector-com-magnificacao',
      mmPorPx: mm,
      confianca: 'baixa',
      descricao: `Espaçamento do detector ${det[0]} mm ÷ magnificação estimada ${m.magnificacaoEstimada}.`,
      origem: { ...m },
      avisos: [...avisos, 'A magnificação do cabeçalho (SID/SOD) vale na mesa ou no bucky, não no quadril, que fica ~20 cm acima do detector (DICOM PS3.3). Prefira a esfera na altura do quadril ou o fator fixo de ~20% (Archibeck 2016/2017; Boese 2019).'],
    }
  }
  if (det) {
    return {
      ...magnificacaoPresumida((det[0] + det[1]) / 2, 1.2),
      origem: { ...m, magnificacaoPresumida: 1.2 },
    }
  }
  return SEM_CALIBRACAO
}

/** Último recurso: tamanho de pixel conhecido e magnificação presumida (ex.: 1,20). */
export function magnificacaoPresumida(mmPorPxDetector: number, fator: number): Calibracao {
  return {
    metodo: 'magnificacao-presumida',
    mmPorPx: mmPorPxDetector / fator,
    confianca: 'baixa',
    descricao: `Detector ${mmPorPxDetector} mm/px com magnificação presumida de ${Math.round(fator * 100)}%.`,
    origem: { mmPorPxDetector, fator },
    avisos: ['Magnificação presumida varia de ~110% a ~130% conforme o biotipo; erro de tamanho de até um número de componente.'],
  }
}

export const pxParaMm = (cal: Calibracao, px: number): number => px * cal.mmPorPx
export const mmParaPx = (cal: Calibracao, mm: number): number => mm / cal.mmPorPx
export const calibrada = (cal: Calibracao): boolean => cal.metodo !== 'nenhuma' && Number.isFinite(cal.mmPorPx) && cal.mmPorPx > 0

/** Nome legível de cada método, para a interface e o relatório. */
export const NOME_METODO: Record<MetodoCalibracao, string> = {
  esfera: 'esfera de referência',
  'cabeca-protese': 'cabeça protética',
  'distancia-conhecida': 'distância conhecida',
  'dicom-detector-com-magnificacao': 'DICOM (detector, com magnificação)',
  'dicom-calibrado-no-paciente': 'DICOM calibrado no paciente',
  'magnificacao-presumida': 'magnificação presumida',
  nenhuma: 'sem calibração',
}

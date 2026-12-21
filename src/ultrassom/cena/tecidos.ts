import { TISSUE, type TissueProps } from '../motor/tissues'

/**
 * Tecidos musculoesqueléticos do ultrassom ortopédico. O motor do Insonate (pasta ../motor) traz a tabela do
 * abdome; os tecidos daqui ocupam ids livres dela (60 em diante) e entram no simulador por `setTissues`, sem
 * mexer no código copiado. Valores típicos da literatura, arredondados para ensino, como os do Insonate:
 * impedância em MRayl, atenuação em dB/cm/MHz, retroespalhamento relativo (0 = anecoico).
 */
export const TECIDO = {
  fora: TISSUE.outside,
  gorduraSubcutanea: TISSUE.fat,
  /**
   * Músculo do membro: um id próprio, sem as estrias do motor (que são da parede do abdome, paralelas à pele em
   * qualquer músculo). As estrias do ombro vêm dos septos desenhados no volume, ao longo das fibras.
   */
  musculo: 71,
  osso: TISSUE.bone,
  sangue: TISSUE.blood,
  tendao: 60,
  pele: 61,
  septo: 62,
  bursa: 63,
  cartilagem: 64,
  labio: 65,
  ligamento: 66,
  /** Nervo (Etapa 2): os fascículos, hipoecoicos, e o epineuro em volta deles e por fora, ecogênico. */
  nervo: 67,
  epineuro: 68,
  /** Vasos (Etapa 2): a luz da veia (sangue, como a da artéria, mas à parte para colapsar com a pressão) e a parede. */
  veia: 69,
  parede: 70,
  /** Septos do perimísio dentro do músculo (Etapa 3 da imagem, 04/12/2026): as linhas claras ao longo das fibras. */
  septoMuscular: 72,
  /** A casca do osso: a cortical, a linha branca e contínua antes da sombra. */
  cortical: 73,
  /** Tireoide (pescoço, 04/12/2026): parênquima homogêneo, mais claro que os músculos em volta. */
  tireoide: 74,
  /**
   * Anisotropia (Etapa 3, 04/12/2026): o tendão e o ligamento fora da incidência perpendicular às fibras. O volume
   * troca o tecido por quadro (cena/anisotropia.ts); no corte anatômico e no toque continuam tendão e ligamento.
   */
  tendaoAnisotropico: 75,
  ligamentoAnisotropico: 76,
  /**
   * Obstetrícia (Etapa 5, 04/12/2026): o útero, a placenta e o feto. Valores de ensino, como os de cima: o encéfalo
   * fetal quase anecoico, o plexo coroide e a placa corial brilhantes, a calota mais fina que um osso adulto (a sombra
   * é parcial e o encéfalo do lado de lá aparece).
   */
  placenta: 77,
  placaCorial: 78,
  encefalo: 79,
  plexo: 80,
  miometrio: 81,
  pulmaoFetal: 82,
  cranioFetal: 83,
  talamo: 84,
  foice: 85,
  cerebelo: 86,
  vermis: 87,
  /**
   * Quadril do bebê (Etapa B, 04/12/2026): a cabeça do fêmur ainda cartilaginosa, hipoecoica com pontinhos (os vasos
   * da cartilagem), e o pulvinar, a gordura do fundo do acetábulo, mais claro.
   */
  cartilagemEpifisaria: 88,
  pulvinar: 89,
  /**
   * Etapa G5 (03/12/2026): o tendão doente (tendinose: espesso, hipoecoico, sem o padrão fibrilar) e a calcificação
   * (foco muito brilhante com sombra, como a do osso, mais fraca).
   */
  tendinose: 90,
  calcificacao: 91,
} as const

export type Tecido = (typeof TECIDO)[keyof typeof TECIDO]

const P = (name: string, impedance: number, attenuation: number, backscatter: number, heterogeneity: number, color: string): Partial<TissueProps> =>
  ({ name, impedance, attenuation, backscatter, heterogeneity, respiratory: false, color })

/** Os tecidos novos e os ajustes dos que o motor já tinha, para o ombro. */
export const AJUSTES_MSK: ReadonlyArray<{ tissue: number; props: Partial<TissueProps> }> = [
  // Tendão: fibras paralelas de colágeno, muito ecogênico e com textura fibrilar.
  { tissue: TECIDO.tendao, props: P('tendão', 1.8, 0.75, 1.0, 0.75, '#e9dcc0') },
  // Pele (derme): linha brilhante logo abaixo do transdutor.
  { tissue: TECIDO.pele, props: P('pele', 1.7, 0.6, 1.1, 0.25, '#e7b9a1') },
  // Gordura e fáscias entre os músculos: os septos ecogênicos que separam um músculo do outro.
  { tissue: TECIDO.septo, props: P('fáscia e gordura entre os músculos', 1.45, 0.45, 1.25, 0.35, '#f1e3a8') },
  // Bolsa (bursa): filme de líquido, uma linha hipoecoica fina.
  { tissue: TECIDO.bursa, props: P('bolsa sinovial', 1.54, 0.05, 0.02, 0, '#7fc8e8') },
  // Cartilagem hialina: faixa anecoica lisa sobre o osso.
  { tissue: TECIDO.cartilagem, props: P('cartilagem articular', 1.66, 0.4, 0.015, 0, '#bfe3ea') },
  // Lábio da glenoide: fibrocartilagem, triangular e ecogênica.
  { tissue: TECIDO.labio, props: P('lábio da glenoide', 1.76, 0.7, 0.8, 0.25, '#d7d1f0') },
  // Ligamentos: como o tendão, um pouco menos brilhantes.
  { tissue: TECIDO.ligamento, props: P('ligamento', 1.76, 0.75, 0.85, 0.55, '#d9c9a7') },
  // Nervo: os fascículos são pontos escuros (o "favo de mel" no eixo curto) e o epineuro, a trama brilhante entre eles.
  { tissue: TECIDO.nervo, props: P('fascículos do nervo', 1.65, 0.6, 0.05, 0.3, '#e3b53b') },
  { tissue: TECIDO.epineuro, props: P('epineuro', 1.7, 0.7, 1.1, 0.4, '#f2d77c') },
  // Luz da veia: sangue, anecoico como o da artéria (TISSUE.blood do motor).
  { tissue: TECIDO.veia, props: P('sangue (veia)', 1.61, 0.18, 0.015, 0, '#3a5fc8') },
  // Parede do vaso: a linha fina e brilhante em volta da luz.
  { tissue: TECIDO.parede, props: P('parede do vaso', 1.72, 0.7, 0.9, 0.2, '#d7a0a0') },
  // Músculo do membro: hipoecoico e liso entre os septos (as estrias são os septos, não a textura).
  { tissue: TECIDO.musculo, props: P('músculo', 1.7, 0.55, 0.16, 0.35, '#b5524b') },
  // Septos do perimísio: tecido fibroadiposo claro entre os feixes.
  { tissue: TECIDO.septoMuscular, props: P('septo do músculo', 1.62, 0.55, 0.75, 0.3, '#d98c7f') },
  // Cortical: a superfície do osso devolve quase tudo; o pouco que passa some logo (a sombra).
  { tissue: TECIDO.cortical, props: P('cortical do osso', 7.8, 20, 2.2, 0.05, '#fbf8f0') },
  // Tireoide: ecogenicidade homogênea, acima da dos músculos pré-tireoidianos.
  { tissue: TECIDO.tireoide, props: P('tireoide', 1.64, 0.6, 0.62, 0.15, '#e0a07a') },
  // Anisotropia: o feixe oblíquo às fibras volta pouco ao transdutor e o tendão fica hipoecoico (artefato, não lesão).
  { tissue: TECIDO.tendaoAnisotropico, props: P('tendão (anisotropia)', 1.66, 0.75, 0.14, 0.45, '#e9dcc0') },
  { tissue: TECIDO.ligamentoAnisotropico, props: P('ligamento (anisotropia)', 1.66, 0.75, 0.14, 0.4, '#d9c9a7') },
  // Obstetrícia: placenta granular e homogênea; a placa corial é a linha clara voltada para o líquido.
  { tissue: TECIDO.placenta, props: P('placenta', 1.62, 0.55, 0.5, 0.18, '#b4547a') },
  { tissue: TECIDO.placaCorial, props: P('placa corial', 1.68, 0.6, 1.1, 0.1, '#e7a3bd') },
  { tissue: TECIDO.encefalo, props: P('encéfalo fetal', 1.58, 0.4, 0.05, 0.12, '#e3c6c0') },
  { tissue: TECIDO.plexo, props: P('plexo coroide', 1.66, 0.55, 1.0, 0.15, '#c4588c') },
  { tissue: TECIDO.miometrio, props: P('miométrio', 1.64, 0.65, 0.32, 0.3, '#c6776a') },
  { tissue: TECIDO.pulmaoFetal, props: P('pulmão fetal', 1.62, 0.55, 0.5, 0.12, '#e6a9a3') },
  { tissue: TECIDO.cranioFetal, props: P('calota fetal', 3.6, 2.5, 2.0, 0.05, '#fbf8f0') },
  { tissue: TECIDO.talamo, props: P('tálamo', 1.61, 0.45, 0.22, 0.12, '#c8a3b0') },
  { tissue: TECIDO.foice, props: P('foice (linha média)', 1.66, 0.55, 1.1, 0.1, '#f2e6c8') },
  { tissue: TECIDO.cerebelo, props: P('cerebelo', 1.6, 0.45, 0.2, 0.15, '#b088a8') },
  // Tendinose: o tendão perde as fibras paralelas, fica hipoecoico e heterogêneo.
  { tissue: TECIDO.tendinose, props: P('tendão com tendinose', 1.68, 0.65, 0.22, 0.6, '#c9b48e') },
  // Calcificação: depósito de hidroxiapatita, brilhante e com sombra acústica atrás.
  { tissue: TECIDO.calcificacao, props: P('calcificação', 4.5, 9, 1.9, 0.15, '#fffbe8') },
  { tissue: TECIDO.vermis, props: P('vérmis', 1.64, 0.55, 0.75, 0.15, '#e0b6cc') },
  // Quadril do bebê: a cabeça cartilaginosa escura com pontinhos; o pulvinar, gordura com traves, mais claro.
  { tissue: TECIDO.cartilagemEpifisaria, props: P('cartilagem epifisária', 1.65, 0.45, 0.1, 0.7, '#cfe0f0') },
  { tissue: TECIDO.pulvinar, props: P('pulvinar', 1.45, 0.5, 0.55, 0.45, '#ead9a0') },
  // Gordura subcutânea do ombro: hipoecoica com traves.
  { tissue: TECIDO.gorduraSubcutanea, props: P('tecido subcutâneo', 1.38, 0.45, 0.1, 0.6, '#e8d36a') },
]

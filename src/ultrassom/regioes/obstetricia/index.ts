import type { ValorNormal } from '../normais'
import type { Regiao, Vista } from '../tipos'
import { FONTE_HADLOCK, FONTE_OMS, SEMANA_PADRAO, SEMANAS_DO_SIMULADOR, textoDaMedida, textoDoPeso } from './biometria'
import { modeloObstetrico } from './modelo'

const ISUOG = 'Malinger et al., Ultrasound in Obstetrics & Gynecology, 2020'

/** A semana pedida, se a tabela tiver; senão a padrão (20). */
export function semanaValida(s?: string | number): number {
  const n = Number(s)
  return (SEMANAS_DO_SIMULADOR as readonly number[]).includes(n) ? n : SEMANA_PADRAO
}

/**
 * Obstetrícia (Etapa 5, 04/12/2026): o feto feito por código para a semana escolhida (modelo.ts), no útero, com a
 * placenta e o cordão, e a barriga da mãe por cima. Transdutor convexo. Os cortes são os da biometria e da
 * morfologia básica; o cartão mostra o percentil 50 e a faixa da OMS da semana (biometria.ts).
 */
export function regiaoObstetrica(semanasPedidas?: number | string): Regiao {
  const semanas = semanaValida(semanasPedidas)
  const m = modeloObstetrico(semanas)
  // A pele da frente fica na altura da barriga; a profundidade de cada corte vai até um pouco além do alvo.
  const frente = m.max[1] - 6
  const ate = (p: readonly number[], folga = 20 + 1.5 * semanas) => Math.max(90, Math.min(220, Math.round((frente - p[1] + folga) / 10) * 10))
  const medida = (x: 'dbp' | 'cc' | 'ca' | 'cf') => textoDaMedida(x, semanas)
  const vistas: Vista[] = [
    {
      id: 'transtalamico', nome: 'Cabeça: plano transtalâmico (DBP e CC)',
      procure: `Corte axial da cabeça na altura dos tálamos, com o cavo do septo pelúcido na frente da linha média. O DBP vai da borda de fora do osso de cima à de dentro do de baixo; a CC é a elipse de fora. OMS: ${medida('dbp')}; ${medida('cc')}.`,
      alvo: 'talamos', deFrente: true, rotacaoDeg: 90, profundidadeMm: ate(m.pontos.cabeca), frequenciaMHz: 4,
      trilho: {
        deMm: -Math.round(m.pontos.pelve[2] - m.pontos.cabeca[2]), ateMm: 0, de: 'Pelve', ate: 'Cabeça',
        paradas: [
          { mm: -Math.round(m.pontos.pelve[2] - m.pontos.cabeca[2]), texto: 'Pelve do feto: a bexiga anecoica na frente e a coluna atrás; dos lados saem as coxas.' },
          { mm: -Math.round(m.pontos.estomago[2] - m.pontos.cabeca[2]), texto: 'Abdome: a bolha do estômago à esquerda do feto e a veia umbilical em curva dentro do fígado. É o plano da CA.' },
          { mm: -Math.round(m.pontos.coracao[2] - m.pontos.cabeca[2]), texto: 'Tórax: o coração ocupa um terço do tórax, com a ponta para a esquerda; os pulmões dos dois lados.' },
          { mm: 0, texto: 'Cabeça: a calota oval com a linha média, os tálamos e o cavo do septo pelúcido.' },
        ],
      },
    },
    {
      id: 'transventricular', nome: 'Cabeça: plano transventricular (átrio)',
      procure: 'Um pouco acima do transtalâmico: o átrio do ventrículo lateral com o plexo coroide brilhante dentro. Meça o átrio do lado de longe (o de perto fica escondido pela calota), de dentro a dentro.',
      alvo: 'ventriculo_lateral_esquerdo', deFrente: true, rotacaoDeg: 90, profundidadeMm: ate(m.pontos.cabeca), frequenciaMHz: 4,
    },
    {
      id: 'transcerebelar', nome: 'Cabeça: plano transcerebelar',
      procure: 'Girando o transdutor a partir do transtalâmico, até aparecer a fossa posterior: os dois hemisférios do cerebelo com o vérmis no meio e a cisterna magna, anecoica, atrás dele.',
      alvo: 'cerebelo', deFrente: true, rotacaoDeg: 90 + Math.round(m.giroTranscerebelar), profundidadeMm: ate(m.pontos.cabeca), frequenciaMHz: 4,
    },
    {
      id: 'quatro-camaras', nome: 'Coração: quatro câmaras',
      procure: 'Corte axial do tórax: o coração com a ponta para a esquerda, os dois átrios e os dois ventrículos separados pela cruz (septos e valvas), a aorta descendente à frente da coluna.',
      alvo: 'coracao', deFrente: true, rotacaoDeg: 90, profundidadeMm: ate(m.pontos.coracao), frequenciaMHz: 4,
    },
    {
      id: 'circunferencia-abdominal', nome: 'Abdome: plano da CA',
      procure: `Corte axial do abdome com a bolha gástrica e a veia umbilical em curva no fígado (sem os rins e sem o coração). A CA é a elipse da pele. OMS: ${medida('ca')}.`,
      alvo: 'estomago', deFrente: true, rotacaoDeg: 90, profundidadeMm: ate(m.pontos.estomago), frequenciaMHz: 4,
    },
    {
      id: 'femur', nome: 'Comprimento do fêmur',
      procure: `O fêmur de cima, deitado no plano, com as duas pontas da diáfise à vista e a sombra embaixo. Meça só a parte ossificada, de ponta a ponta. OMS: ${medida('cf')}.`,
      alvo: 'femur_direito', deFrente: true, rotacaoDeg: 90, profundidadeMm: ate(m.pontos.femur), frequenciaMHz: 4.5,
    },
    {
      id: 'coluna', nome: 'Coluna fetal',
      procure: 'Corte longitudinal ao longo do dorso: os centros de ossificação em fileira, como trilhos, até o sacro; a pele por cima deve ser contínua.',
      alvo: 'coluna_fetal', deFrente: true, rotacaoDeg: 0, profundidadeMm: ate(m.pontos.coracao, 40 + 1.5 * semanas), frequenciaMHz: 3.5,
    },
    {
      id: 'placenta', nome: 'Placenta e líquido amniótico',
      procure: 'Corte longitudinal: a placenta na parede de trás, granular, com a placa corial (a linha clara) voltada para o líquido, e o líquido amniótico anecoico em volta do feto.',
      alvo: 'placenta', deFrente: true, rotacaoDeg: 0, profundidadeMm: 200, frequenciaMHz: 3.5,
    },
    {
      id: 'cordao', nome: 'Cordão umbilical',
      procure: 'Corte transversal do cordão boiando no líquido: a veia, maior, e as duas artérias em volta, na geleia de Wharton.',
      alvo: 'cordao', deFrente: true, rotacaoDeg: 90, profundidadeMm: 160, frequenciaMHz: 4,
    },
  ]
  const cabeca: ValorNormal = { texto: `${textoDaMedida('dbp', semanas)}. ${textoDaMedida('cc', semanas)}`, fonte: FONTE_OMS }
  const atrio: ValorNormal = { texto: 'Átrio do ventrículo lateral: normal abaixo de 10 mm em toda a gestação (média entre 6 e 8 mm no 2º e no início do 3º trimestre), medido de dentro a dentro', fonte: ISUOG }
  // A CA e o CF levam junto o peso estimado (as quatro medidas do P50 da semana na fórmula de Hadlock).
  const comPeso = (x: 'ca' | 'cf'): ValorNormal => ({ texto: `${textoDaMedida(x, semanas)}. ${textoDoPeso(semanas)}`, fonte: `${FONTE_OMS}; ${FONTE_HADLOCK}` })
  const valores: Record<string, ValorNormal> = {
    cranio: cabeca, encefalo: cabeca, talamos: cabeca,
    femur_direito: comPeso('cf'), femur_esquerdo: comPeso('cf'),
    estomago: comPeso('ca'), figado_fetal: comPeso('ca'), umbilical_vein: comPeso('ca'),
    ventriculo_lateral_direito: atrio, ventriculo_lateral_esquerdo: atrio,
    plexo_coroide_direito: atrio, plexo_coroide_esquerdo: atrio,
    cisterna_magna: { texto: 'Cisterna magna: entre 2 e 10 mm', fonte: ISUOG },
  }
  const caixa = { min: [-m.max[0], -m.max[1], m.min[2]] as [number, number, number], max: [-m.min[0], -m.min[1], m.max[2]] as [number, number, number], espacamentoMm: m.espacamentoMm }
  return {
    id: 'obstetricia',
    nome: `Obstetrícia (${semanas} semanas)`,
    artigo: 'a obstetrícia',
    grupo: 'Obstetrícia',
    resumo: 'Feto do 2º e do 3º trimestre: cabeça, coração, abdome, fêmur, placenta e cordão',
    caixa,
    versao: `obstetricia-${semanas}s-v1`,
    camadas: [],
    // Atlas: x para a esquerda da mãe, y para trás. A câmera olha a barriga de frente e de cima.
    camera: [-120, -620, 260],
    distanciaCamera: 760,
    tendaoRaioMm: 0,
    sonda: 'curvilinear',
    papel: () => null,
    tendoes: {},
    vistas,
    nervos: [],
    vistaInicial: 'transtalamico',
    obstetricia: { semanas },
    modelo: `obstetricia:${semanas}`,
    variantes: { rotulo: 'Idade gestacional', atual: String(semanas), opcoes: SEMANAS_DO_SIMULADOR.map((s) => ({ valor: String(s), nome: `${s} semanas` })) },
    nomes: m.nomes,
    valores,
  }
}

export const OBSTETRICIA = regiaoObstetrica(SEMANA_PADRAO)

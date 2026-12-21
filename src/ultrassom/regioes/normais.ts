/**
 * Valores de referência no cartão do toque (Etapa 3, 04/12/2026). Regra do Tales (03/12/2026): só entra número com a
 * fonte citada (autor, revista, ano). Cada valor abaixo foi conferido no texto da publicação; o que não foi conferido
 * (por exemplo, o tendão distal do bíceps e o tendão do quadríceps) fica de fora. Lista para revisão:
 * docs/ultrassom/REVISAR.md, seção "Valores de referência".
 */
import { TECIDO } from '../cena/tecidos'

export interface ValorNormal {
  /** O valor e onde se mede, em português, como aparece no cartão. */
  texto: string
  /** Autor, revista e ano. */
  fonte: string
  /** Só no tendão (o toque no ventre do mesmo músculo não mostra o valor do tendão). */
  soTendao?: boolean
  /** Só nestas regiões (o mesmo nervo tem valores diferentes no cotovelo e no punho). Sem a lista, em todas. */
  regioes?: string[]
  /** Só neste tecido da estrutura (a cartilagem do fêmur tem o rótulo do osso). */
  classe?: number
}

const MEDIANO: ValorNormal = {
  texto: 'Área média de 8,74 mm² (IC 95% de 8,45 a 9,03) na entrada do túnel do carpo, em adultos saudáveis',
  fonte: 'Ng et al., Scientific Reports, 2022',
}
const CALCANEO: ValorNormal = {
  texto: 'Espessura mediana de 4,9 mm (3,8 a 6,9) no terço médio e de 3,7 mm (2,8 a 4,8) na inserção, na população geral',
  fonte: 'Sleeswijk Visser et al., Scandinavian Journal of Medicine & Science in Sports, 2024',
}
const AORTA: ValorNormal = {
  texto: 'Aneurisma: diâmetro de 3,0 cm ou mais',
  fonte: 'US Preventive Services Task Force, JAMA, 2019',
}
const SUPRAESPINAL: ValorNormal = {
  texto: 'Espessura do tendão de 5,1 ± 0,8 mm nos homens e 4,6 ± 0,9 mm nas mulheres (ombro dominante)',
  fonte: 'Kim et al., Journal of Korean Medical Science, 2016',
  soTendao: true,
}
const CABECA_LONGA: ValorNormal = {
  texto: 'Espessura do tendão no sulco de 3,1 ± 0,5 mm nos homens e 3,0 ± 0,5 mm nas mulheres',
  fonte: 'Kim et al., Journal of Korean Medical Science, 2016',
  soTendao: true,
}
const BAE_2021 = 'Bae et al., Medicine (Baltimore), 2021'
const ULNAR_COTOVELO: ValorNormal = {
  texto: 'Área de 7,31 ± 1,69 mm² no epicôndilo medial (faixa de referência de 5 a 11 mm²)',
  fonte: BAE_2021,
  regioes: ['cotovelo', 'ombro'],
}
const ULNAR_PUNHO: ValorNormal = {
  texto: 'Área de 5,09 ± 1,29 mm² no punho (faixa de referência de 3 a 8 mm²)',
  fonte: BAE_2021,
  regioes: ['punho'],
}
const RADIAL: ValorNormal = { texto: 'Área de 7,26 ± 1,70 mm² na fossa cubital', fonte: BAE_2021 }
const RADIAL_SUPERFICIAL: ValorNormal = { texto: 'Área de 2,50 ± 0,86 mm²', fonte: BAE_2021 }
const INTEROSSEO_POSTERIOR: ValorNormal = { texto: 'Área de 2,02 ± 0,69 mm²', fonte: BAE_2021 }
const EXTENSOR_COMUM: ValorNormal = {
  texto: 'Espessura do tendão extensor comum de 4,87 ± 0,78 mm no epicôndilo lateral (braço dominante, 264 pessoas)',
  fonte: 'Krogh et al., Orthopaedic Journal of Sports Medicine, 2017',
  soTendao: true,
  regioes: ['cotovelo'],
}
const RETINACULO: ValorNormal = {
  texto: 'Espessura de 0,87 ± 0,17 mm no nível do hâmulo do hamato',
  fonte: 'Vo et al., Journal of International Medical Research, 2021',
}
const BAE_2022 = 'Bae e An, Medicine (Baltimore), 2022'
const FEMORAL: ValorNormal = { texto: 'Área de 29,26 ± 8,76 mm² no ligamento inguinal', fonte: BAE_2022 }
const ISQUIATICO: ValorNormal = {
  texto: 'Área de 0,527 ± 0,028 cm² na prega glútea e de 0,444 cm² no meio da coxa',
  fonte: 'Chen et al., Journal of Medical Ultrasound, 2018',
}
const FIBULAR_COMUM: ValorNormal = { texto: 'Área de 12,45 ± 3,45 mm² na cabeça da fíbula', fonte: BAE_2022 }
const TIBIAL: ValorNormal = {
  texto: 'Área de 12,7 ± 4,5 mm² no maléolo medial',
  fonte: 'Bedewi et al., Medicine (Baltimore), 2018',
  regioes: ['tornozelo'],
}
const TALOFIBULAR: ValorNormal = {
  texto: 'Espessura de 1,95 ± 0,29 mm',
  fonte: 'Liu et al., Journal of Athletic Training, 2015',
}
const COLATERAL_MEDIAL: ValorNormal = {
  texto: 'Espessura de 4,3 mm (3,3 a 5,6) na inserção femoral e de 2,3 mm (1,3 a 3,2) na tibial',
  fonte: 'Lee et al., Journal of Ultrasound in Medicine, 1996',
}
const CARTILAGEM_FEMORAL: ValorNormal = {
  texto: 'Espessura de 2,0 ± 0,4 mm no côndilo medial, 2,0 ± 0,3 mm no lateral e 2,1 ± 0,4 mm no sulco intercondilar',
  fonte: 'Bedewi et al., Journal of International Medical Research, 2020',
  regioes: ['joelho'],
  classe: TECIDO.cartilagem,
}
const FASCIA_PLANTAR: ValorNormal = {
  texto: 'Espessura de 2,6 ± 0,5 mm a 1 cm da inserção no calcâneo em adultos saudáveis (5,6 ± 1,1 mm na fasciíte plantar)',
  fonte: 'Chincholikar et al., Cureus, 2025',
}
const PATELAR: ValorNormal = {
  texto: 'Só o tendão patelar (abaixo da patela): 5,1 mm no terço proximal em atletas sem tendinopatia e 8,3 mm com ela; acima de 7,0 mm sugere tendinopatia',
  fonte: 'Nishida et al., Journal of Clinical Medicine, 2021',
  soTendao: true,
  regioes: ['joelho'],
}
const BOLSA_SUBACROMIAL: ValorNormal = {
  texto: 'Normalmente menor que 2 mm; média de 0,75 mm no ombro sem dor e 1,27 mm no ombro com impacto',
  fonte: 'Tsai et al., Chang Gung Medical Journal, 2007',
}
/** O derrame do quadril na criança (patologias.ts, valores da patologia "Derrame articular"). */
export const DERRAME_QUADRIL_CRIANCA: ValorNormal = {
  texto: 'Na criança, derrame: espessura cápsulo-sinovial maior que 5 mm (do colo do fêmur à face de trás do iliopsoas) ou 2 mm a mais que o outro lado',
  fonte: 'Tsung e Blaivas, Journal of Emergency Medicine, 2008',
}

const TIREOIDE: ValorNormal = {
  texto: 'Volume total: limite superior clássico de 25 mL nos homens e 18 mL nas mulheres (o percentil 95 de 8.606 adultos alemães foi 38,7 e 28,6 mL)',
  fonte: 'Ittermann et al., European Journal of Endocrinology, 2025',
}
const CAROTIDA: ValorNormal = {
  texto: 'Espessura íntima-média (parede distal), limite de 90%: 0,47 mm aos 18 a 29 anos; 0,59 (mulheres) e 0,62 mm (homens) aos 30 a 39; 0,67 e 0,72 aos 40 a 49; 0,70 e 0,80 aos 50 a 59',
  fonte: 'Randrianarisoa et al., VASA, 2015',
}
const VAGO: ValorNormal = {
  texto: 'Área média de 2,1 mm² à direita e 1,9 mm² à esquerda, na bainha carotídea',
  fonte: 'Bedewi et al., Medicine (Baltimore), 2023',
}
const RIM: ValorNormal = {
  texto: 'Comprimento de 10,62 ± 0,69 cm à direita e 10,76 ± 0,70 cm à esquerda (3.707 adultos)',
  fonte: 'Su et al., PLoS One, 2019',
}
const BACO: ValorNormal = {
  texto: 'Comprimento: limite clássico de 12 cm, que depende da altura e do sexo (26% dos homens saudáveis passaram dele)',
  fonte: 'Chow et al., Radiology, 2016',
}
const COLEDOCO: ValorNormal = {
  texto: 'Limite superior convencional de 6 mm, que não vale para idosos',
  fonte: 'Bowie, The American Journal of Gastroenterology, 2000',
}
const VESICULA: ValorNormal = {
  texto: 'Parede: espessamento duvidoso de 3 a 4 mm e definido a partir de 5 mm',
  fonte: 'Chang et al., Korean Journal of Radiology, 2025',
}
const CAVA: ValorNormal = {
  texto: 'Até 21 mm com colapso maior que 50% ao fungar sugere pressão de átrio direito normal (medida a 1 a 2 cm do átrio, no fim da expiração)',
  fonte: 'Zaidi et al., Echo Research and Practice, 2020',
}
const PROSTATA: ValorNormal = {
  texto: 'Volume médio de 24 mL aos 50 anos a 38 mL aos 80 anos, na população',
  fonte: 'Berges e Oelke, World Journal of Urology, 2011',
}
const BEXIGA: ValorNormal = {
  texto: 'Parede de 2,0 ± 0,4 mm com a bexiga cheia (volume médio de 338 mL)',
  fonte: 'Kanyilmaz et al., Journal of Research in Medical Sciences, 2013',
}
const PORTA: ValorNormal = {
  texto: 'Diâmetro médio de 10,6 ± 1,8 mm; normal abaixo de 13 mm',
  fonte: 'Geleto et al., Ethiopian Journal of Health Sciences, 2016',
}
const PANCREAS: ValorNormal = {
  texto: 'Espessura anteroposterior da cabeça de 23 ± 5 mm (14 a 39); corpo de 10 a 20 mm; cauda de 20 a 35 mm',
  fonte: 'Meier et al., Ultrasound International Open, 2024',
}

/** Os dois lados do mesmo valor. */
const lados = (base: string, v: ValorNormal | ValorNormal[]) => ({ [`${base}_r`]: v, [`${base}_l`]: v })

/** Por id do atlas; uma lista quando o valor muda com a região. */
export const VALORES_NORMAIS: Record<string, ValorNormal | ValorNormal[]> = {
  ...lados('median_nerve', MEDIANO),
  ...lados('calcaneal_tendon', CALCANEO),
  abdominal_aorta: AORTA,
  ...lados('supraspinatus_muscle', SUPRAESPINAL),
  ...lados('long_head_of_biceps_brachii', CABECA_LONGA),
  ...lados('ulnar_nerve', [ULNAR_COTOVELO, ULNAR_PUNHO]),
  ...lados('radial_nerve', RADIAL),
  ...lados('superficial_branch_of_radial_nerve', RADIAL_SUPERFICIAL),
  ...lados('deep_branch_of_radial_nerve', INTEROSSEO_POSTERIOR),
  ...lados('posterior_interosseous_nerve_of_forearm', INTEROSSEO_POSTERIOR),
  ...lados('extensor_carpi_radialis_brevis', EXTENSOR_COMUM),
  ...lados('flexor_retinaculum_of_wrist', RETINACULO),
  ...lados('femoral_nerve', FEMORAL),
  ...lados('sciatic_nerve', ISQUIATICO),
  ...lados('common_fibular_nerve', FIBULAR_COMUM),
  ...lados('tibial_nerve', TIBIAL),
  ...lados('anterior_talofibular_ligament', TALOFIBULAR),
  ...lados('superficial_part_of_tibial_collateral_ligament', COLATERAL_MEDIAL),
  ...lados('femur', CARTILAGEM_FEMORAL),
  ...lados('plantar_aponeurosis', FASCIA_PLANTAR),
  ...lados('rectus_femoris_muscle', PATELAR),
  ...lados('subdeltoid_bursa', BOLSA_SUBACROMIAL),
  thyroid_gland: TIREOIDE,
  right_common_carotid_artery: CAROTIDA,
  left_common_carotid_artery: CAROTIDA,
  vagus_nerve_x: VAGO,
  ...lados('kidney', RIM),
  spleen: BACO,
  bile_duct: COLEDOCO,
  gallbladder: VESICULA,
  inferior_vena_cava_abdominal_part: CAVA,
  prostate: PROSTATA,
  urinary_bladder: BEXIGA,
  hepatic_portal_vein: PORTA,
  pancreas: PANCREAS,
}

/** O valor que vale para o toque: a estrutura, a região aberta e o tecido do voxel tocado. */
export function valorNormal(id: string, regiao: string, classe: number): ValorNormal | undefined {
  const v = VALORES_NORMAIS[id]
  if (!v) return undefined
  return (Array.isArray(v) ? v : [v]).find((x) =>
    (!x.regioes || x.regioes.includes(regiao)) &&
    (x.classe === undefined || x.classe === classe) &&
    (!x.soTendao || classe === TECIDO.tendao || classe === TECIDO.tendinose))
}

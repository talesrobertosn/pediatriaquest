import { TECIDO } from '../cena/tecidos'
import type { BolsaDeLiquido } from '../cena/voxelizar'
import type { Regiao } from './tipos'
import { DERRAME_QUADRIL_CRIANCA, type ValorNormal } from './normais'

/**
 * Patologias (Etapa E, 04/12/2026): a mesma região com um "paciente" diferente, escolhido no seletor. Cada uma é um
 * líquido desenhado no volume (o mesmo mecanismo do líquido livre do e-FAST): o derrame enche o recesso, a ruptura
 * troca o tendão por líquido junto do osso. As medidas são de desenho de ensino; nenhum valor de corte é mostrado.
 */
export interface Patologia {
  valor: string
  nome: string
  /** O que procurar, no lugar do texto do corte principal. */
  texto: string
  /** O corte onde ela aparece melhor. */
  vista: string
  liquido: BolsaDeLiquido[]
  nomes: Record<string, string>
  /** Mantém o alvo do corte normal (o derrame do joelho, que enche o recesso já mirado). */
  manterAlvo?: boolean
  /** Valores do cartão próprios da patologia (id → valor). */
  valores?: Record<string, ValorNormal>
}

const B = TECIDO.bursa
const TD = TECIDO.tendinose
const TT = [TECIDO.tendao, TECIDO.tendinose] as number[]

const PATOLOGIAS: Record<string, Patologia[]> = {
  pe: [
    {
      valor: 'fasciite', nome: 'Fasciíte plantar', vista: 'fascia-plantar-longo', manterAlvo: true,
      texto: 'Fasciíte plantar: a fáscia espessa e hipoecoica na origem, no tubérculo medial do calcâneo, perdendo as fibras, às vezes com líquido em volta. A espessura normal está no cartão.',
      liquido: [{ id: 'fasciite', tecido: TD, perto: [['plantar_aponeurosis_r'], ['calcaneus_r']], raioMm: 1.6, raiosMm: [1.6, 15], em: ['plantar_aponeurosis_r'], emTecidos: [TECIDO.gorduraSubcutanea, TECIDO.septo], comoRotulo: 'plantar_aponeurosis_r' }],
      nomes: {},
    },
  ],
  mao: [
    {
      valor: 'tenossinovite', nome: 'Tenossinovite dos flexores', vista: 'polia-a1',
      texto: 'Tenossinovite: líquido anecoico em volta dos flexores do dedo médio, dentro da bainha, fazendo um halo escuro em volta dos dois tendões no eixo curto. Aperte com o transdutor: o líquido foge.',
      liquido: [{ id: 'tenossinovite_flexores', tecido: B, perto: [['flexor_digitorum_profundus_r']], raioMm: 1.2, em: ['synovial_sheaths_of_digits_of_hand_r'], recorte: { x: [-292, -260] } }],
      nomes: { tenossinovite_flexores: 'Líquido na bainha dos flexores' },
    },
  ],
  punho: [
    {
      valor: 'cisto-dorsal', nome: 'Cisto sinovial dorsal', vista: 'escafossemilunar',
      texto: 'Cisto sinovial: uma bolsa anecoica, de parede fina e reforço atrás, junto do ligamento escafossemilunar dorsal, de onde costuma nascer o pedículo.',
      liquido: [{ id: 'cisto_dorsal', tecido: B, perto: [['scapholunate_interosseous_ligament_r']], raioMm: 5, recorte: { y: [-16, 20] } }],
      nomes: { cisto_dorsal: 'Cisto sinovial' },
    },
    {
      valor: 'de-quervain', nome: 'Tenossinovite de De Quervain', vista: 'primeiro-compartimento',
      texto: 'De Quervain: a bainha do primeiro compartimento com líquido em volta do abdutor longo e do extensor curto do polegar, sobre o estiloide do rádio; o retináculo por cima fica espesso.',
      liquido: [{ id: 'de_quervain', tecido: B, perto: [['abductor_pollicis_longus_r']], raioMm: 1.5, recorte: { z: [850, 895] } }],
      nomes: { de_quervain: 'Líquido no primeiro compartimento' },
    },
    {
      valor: 'mediano-espessado', nome: 'Síndrome do túnel do carpo', vista: 'tunel-do-carpo', manterAlvo: true,
      texto: 'Túnel do carpo: o mediano inchado e mais escuro na entrada do túnel, perdendo os pontinhos dos fascículos, e afinando de repente sob o retináculo (o entalhe). Meça a área na entrada e compare com o valor do cartão.',
      liquido: [{ id: 'mediano_espessado', tecido: TECIDO.nervo, perto: [['median_nerve_r']], raioMm: 1.6, emTecidos: [TECIDO.gorduraSubcutanea, TECIDO.septo], comoRotulo: 'median_nerve_r', recorte: { z: [846, 870] } }],
      nomes: {},
    },
  ],
  cotovelo: [
    {
      valor: 'bursite-olecraniana', nome: 'Bursite olecraniana', vista: 'triceps',
      texto: 'Bursite olecraniana: uma coleção anecoica logo abaixo da pele, por cima da ponta do olécrano, que se espreme com a pressão do transdutor (use pouca pressão para não esvaziá-la).',
      liquido: [{ id: 'bursite_olecraniana', tecido: B, perto: [['ulna_r']], raioMm: 6, recorte: { z: [1088, 1118], y: [48, 75] } }],
      nomes: { bursite_olecraniana: 'Bursite olecraniana' },
    },
    {
      valor: 'epicondilite', nome: 'Epicondilite lateral', vista: 'epicondilo-lateral', manterAlvo: true,
      texto: 'Epicondilite lateral: o tendão extensor comum espesso e hipoecoico junto do epicôndilo, sem o padrão fibrilar, às vezes com fissuras escuras e calcificação. Compare com o outro cotovelo.',
      liquido: [{ id: 'tendinose_extensor', tecido: TD, perto: [['extensor_carpi_radialis_brevis_r', 'radial_collateral_ligament_r'], ['humerus_r']], raioMm: 1.4, raiosMm: [1.4, 12], emTecidos: TT, comoRotulo: 'extensor_carpi_radialis_brevis_r', recorte: { z: [1075, 1110] } }],
      nomes: {},
    },
  ],
  quadril: [
    {
      valor: 'derrame', nome: 'Derrame articular', vista: 'recesso-anterior',
      texto: 'Derrame: o recesso anterior distendido, com líquido anecoico entre o colo do fêmur e a cápsula, que fica abaulada para a frente. Na criança é a sinovite transitória; compare sempre com o outro lado.',
      valores: { derrame_quadril: DERRAME_QUADRIL_CRIANCA },
      liquido: [{ id: 'derrame_quadril', tecido: B, perto: [['femur_r'], ['transverse_part_of_iliofemoral_ligament_r']], raioMm: 4 }],
      nomes: { derrame_quadril: 'Derrame no recesso anterior' },
    },
  ],
  coxa: [
    {
      valor: 'ruptura-isquiotibiais', nome: 'Ruptura proximal dos isquiotibiais', vista: 'isquiotibiais-longo',
      texto: 'Avulsão proximal: o tendão conjunto solto da tuberosidade isquiática, com um hematoma anecoico a hipoecoico entre o coto e o osso.',
      liquido: [{ id: 'hematoma_isquiotibiais', tecido: B, perto: [['hip_bone_r'], ['long_head_of_biceps_femoris_r']], raioMm: 6, em: ['long_head_of_biceps_femoris_r', 'semitendinosus_muscle_r'], recorte: { z: [785, 815] } }],
      nomes: { hematoma_isquiotibiais: 'Hematoma da avulsão' },
    },
  ],
  perna: [
    {
      valor: 'perna-de-tenista', nome: 'Perna de tenista', vista: 'gastrocnemio-medial-longo',
      texto: 'Perna de tenista: a ponta do gastrocnêmio medial solta do sóleo, com líquido entre os dois na junção miotendínea; a ponta fica arredondada e irregular.',
      liquido: [{ id: 'hematoma_gastrocnemio', tecido: B, perto: [['medial_head_of_gastrocnemius_r'], ['soleus_muscle_r']], raioMm: 3, em: ['medial_head_of_gastrocnemius_r'], recorte: { z: [232, 268] } }],
      nomes: { hematoma_gastrocnemio: 'Hematoma entre gastrocnêmio e sóleo' },
    },
  ],
  tornozelo: [
    {
      valor: 'ruptura-aquiles', nome: 'Ruptura do tendão do calcâneo', vista: 'aquiles-longo',
      texto: 'Ruptura completa: a alguns centímetros do calcâneo, as fibras somem e ficam os dois cotos separados por hematoma; a gordura de Kager pode herniar para dentro da falha.',
      liquido: [{ id: 'ruptura_aquiles', tecido: B, perto: [['calcaneal_tendon_r']], raioMm: 2, em: ['calcaneal_tendon_r'], recorte: { z: [68, 84] } }],
      nomes: { ruptura_aquiles: 'Falha da ruptura (hematoma)' },
    },
    {
      valor: 'tenossinovite-tibial-posterior', nome: 'Tenossinovite do tibial posterior', vista: 'tunel-do-tarso',
      texto: 'Tenossinovite: líquido na bainha em volta do tibial posterior, atrás do maléolo medial; o halo escuro cerca o tendão no eixo curto.',
      liquido: [{ id: 'tenossinovite_tp', tecido: B, perto: [['tibialis_posterior_muscle_r']], raioMm: 1.5, recorte: { z: [50, 95] } }],
      nomes: { tenossinovite_tp: 'Líquido na bainha do tibial posterior' },
    },
    {
      valor: 'tendinopatia-aquiles', nome: 'Tendinopatia do calcâneo', vista: 'aquiles-longo', manterAlvo: true,
      texto: 'Tendinopatia do terço médio: o tendão do calcâneo em fuso, espesso e hipoecoico, 2 a 6 cm acima da inserção, com as fibras desorganizadas. A espessura normal está no cartão.',
      liquido: [{ id: 'tendinose_aquiles', tecido: TD, perto: [['calcaneal_tendon_r']], raioMm: 2.5, em: ['calcaneal_tendon_r'], emTecidos: [TECIDO.gorduraSubcutanea, TECIDO.septo], comoRotulo: 'calcaneal_tendon_r', recorte: { z: [82, 118] } }],
      nomes: {},
    },
    {
      valor: 'fratura-fibula', nome: 'Fratura da fíbula distal', vista: 'fibula-distal',
      texto: 'Fratura: a linha branca da cortical da fíbula se interrompe, com um degrau entre as pontas e o hematoma escuro em volta, levantando o periósteo. A sombra passa pela falha.',
      liquido: [
        { id: 'traco_fibula', tecido: B, perto: [['fibula_r']], raioMm: 0.1, em: ['fibula_r'], recorte: { z: [103, 105] } },
        { id: 'hematoma_fibula', tecido: B, perto: [['fibula_r']], raioMm: 3.5, recorte: { z: [96, 112] } },
      ],
      nomes: { traco_fibula: 'Traço de fratura', hematoma_fibula: 'Hematoma da fratura' },
    },
  ],
  joelho: [
    {
      valor: 'baker', nome: 'Cisto de Baker', vista: 'poplitea',
      texto: 'Cisto de Baker: a bolsa entre o semimembranoso e a cabeça medial do gastrocnêmio cheia de líquido, com o "pescoço" saindo entre os dois tendões na face medial da fossa poplítea.',
      liquido: [{ id: 'cisto_baker', tecido: B, perto: [['semimembranosus_muscle_r'], ['medial_head_of_gastrocnemius_r']], raioMm: 6, recorte: { z: [430, 485] } }],
      nomes: { cisto_baker: 'Cisto de Baker' },
    },
    {
      valor: 'derrame', nome: 'Derrame articular', vista: 'suprapatelar', manterAlvo: true,
      texto: 'Derrame: o recesso suprapatelar distendido por líquido anecoico, entre a gordura do quadríceps e a pré-femoral, que se espreme com a pressão do transdutor e muda de forma ao fletir o joelho.',
      liquido: [{ id: 'derrame_suprapatelar', tecido: TECIDO.bursa, perto: [['suprapatellar_bursa_r']], raioMm: 4, em: ['vastus_intermedius_muscle_r'], comoRotulo: 'suprapatellar_bursa_r' }],
      nomes: { derrame_suprapatelar: 'Derrame no recesso suprapatelar' },
    },
    {
      valor: 'tendinopatia-patelar', nome: 'Tendinopatia patelar', vista: 'patelar', manterAlvo: true,
      texto: 'Joelho do saltador: o tendão patelar espesso e hipoecoico junto do polo inferior da patela, do lado profundo, sem o padrão fibrilar. Ligue o Doppler: na tendinopatia ativa pode haver vasos entrando no tendão.',
      liquido: [{ id: 'tendinose_patelar', tecido: TD, perto: [['rectus_femoris_muscle_r'], ['patella_r']], raioMm: 2, raiosMm: [2, 14], emTecidos: [...TT, TECIDO.gorduraSubcutanea, TECIDO.septo], comoRotulo: 'rectus_femoris_muscle_r', recorte: { z: [400, 426] } }],
      nomes: {},
    },
  ],
  ombro: [
    {
      valor: 'bursite', nome: 'Bursite subacromial', vista: 'supraespinal-longo',
      texto: 'Bursite: a bolsa subacromial-subdeltóidea espessa, com líquido escuro entre o deltoide e o supraespinal; na abdução, o líquido se acumula na ponta do acrômio.',
      liquido: [{ id: 'bursite_subacromial', tecido: B, perto: [['subdeltoid_bursa_r']], raioMm: 2.2, em: ['subdeltoid_bursa_r', 'acromial_part_of_deltoid_muscle_r'], comoRotulo: 'subdeltoid_bursa_r' }],
      nomes: {},
    },
    {
      valor: 'tenossinovite-biceps', nome: 'Tenossinovite do bíceps', vista: 'biceps',
      texto: 'Líquido na bainha da cabeça longa do bíceps: um halo anecoico em volta do tendão no sulco intertubercular (o líquido da articulação também desce por ali).',
      liquido: [{ id: 'tenossinovite_biceps', tecido: B, perto: [['long_head_of_biceps_brachii_r']], raioMm: 1.6 }],
      nomes: { tenossinovite_biceps: 'Líquido na bainha do bíceps' },
    },
    {
      valor: 'ruptura', nome: 'Ruptura do supraespinal', vista: 'supraespinal-longo', manterAlvo: true,
      texto: 'Ruptura transfixante: na pegada do tubérculo maior falta o "bico de pássaro"; no lugar do tendão, uma falha hipoecoica que vai da bolsa até o osso, com a bolsa afundando na falha.',
      liquido: [{ id: 'ruptura_supraespinal', tecido: TECIDO.bursa, perto: [['subdeltoid_bursa_r'], ['humerus_r']], raioMm: 7, em: ['supraspinatus_muscle_r'] }],
      nomes: { ruptura_supraespinal: 'Ruptura do supraespinal (falha com líquido)' },
    },
    {
      valor: 'calcificacao', nome: 'Tendinite calcárea do supraespinal', vista: 'supraespinal-longo',
      texto: 'Tendinite calcárea: um foco muito brilhante dentro do supraespinal, perto da pegada, com sombra acústica atrás. Em arco e com sombra, é a fase de depósito; fragmentado e sem sombra, a de reabsorção, a que mais dói.',
      liquido: [{ id: 'calcificacao_supraespinal', tecido: TECIDO.calcificacao, perto: [['supraspinatus_muscle_r'], ['subdeltoid_bursa_r'], ['humerus_r']], raioMm: 3, raiosMm: [0, 3, 10], em: ['supraspinatus_muscle_r'], recorte: { x: [-196, -184], z: [1385, 1408] } }],
      nomes: { calcificacao_supraespinal: 'Calcificação no supraespinal' },
    },
    {
      valor: 'tendinopatia', nome: 'Tendinopatia do supraespinal', vista: 'supraespinal-longo', manterAlvo: true,
      texto: 'Tendinopatia: o supraespinal espesso e hipoecoico perto da pegada, com o contorno de cima abaulado e sem o padrão fibrilar, mas contínuo até o osso (não é ruptura). Compare a espessura com o cartão e com o outro ombro.',
      liquido: [{ id: 'tendinose_supraespinal', tecido: TD, perto: [['supraspinatus_muscle_r'], ['humerus_r']], raioMm: 1.2, raiosMm: [1.2, 14], emTecidos: TT, comoRotulo: 'supraspinatus_muscle_r' }],
      nomes: {},
    },
  ],
}

/** A região com o paciente escolhido (ou normal), com o seletor "Paciente". */
export function comPatologia(base: Regiao, valor?: string): Regiao {
  const lista = PATOLOGIAS[base.id]
  if (!lista) return base
  const p = lista.find((x) => x.valor === valor)
  const variantes = { rotulo: 'Paciente', atual: p?.valor ?? 'normal', opcoes: [{ valor: 'normal', nome: 'Normal' }, ...lista.map((x) => ({ valor: x.valor, nome: x.nome }))] }
  if (!p) return { ...base, variantes }
  return {
    ...base,
    nome: `${base.nome}, ${p.nome.toLowerCase()}`,
    versao: `${base.versao}-${p.valor}`,
    variantes,
    liquidoLivre: [...(base.liquidoLivre ?? []), ...p.liquido],
    nomes: { ...base.nomes, ...p.nomes },
    valores: { ...base.valores, ...p.valores },
    vistaInicial: p.vista,
    // O texto da patologia substitui o do corte normal (que descreveria o tendão íntegro, por exemplo).
    // O corte mira a própria coleção (o recorte do alvo normal podia passar ao lado dela).
    vistas: base.vistas.map((v) => (v.id === p.vista ? { ...v, procure: p.texto, ...(p.manterAlvo ? {} : { alvo: p.liquido[0].comoRotulo ?? p.liquido[0].id, soTendao: false, recorte: undefined }) } : v)),
  }
}

export const REGIOES_COM_PATOLOGIA = Object.keys(PATOLOGIAS)

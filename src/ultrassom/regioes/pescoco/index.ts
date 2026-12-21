import { TISSUE } from '../../motor/tissues'
import { TECIDO } from '../../cena/tecidos'
import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { OrgaoNaCena, Regiao } from '../tipos'

/** Pescoço anterior: da laringe à fúrcula esternal, os dois lados (mm do atlas). */
const CAIXA: CaixaCena = { min: [-80, -70, 1420], max: [80, 55, 1500], espacamentoMm: 0.6 }

/** A tireoide homogênea; a traqueia com ar e o anel de cartilagem; o esôfago como alça (parede e conteúdo). */
const ORGAOS: Record<string, OrgaoNaCena> = {
  thyroid_gland: { tecido: TECIDO.tireoide },
  trachea: { tecido: TISSUE.air, casca: TISSUE.cartilage, tubo: true },
  oesophagus: { tecido: TISSUE.bowelWall },
  thyroid_cartilage: { tecido: TISSUE.cartilage },
  // O anel da cricoide também cerca ar (a luz da laringe, que o atlas não traz como peça).
  cricoid_cartilage: { tecido: TISSUE.air, casca: TISSUE.cartilage, tubo: true },
}

/** O pescoço (04/12/2026). Ajustes de quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md. */
export const PESCOCO: Regiao = {
  id: 'pescoco',
  nome: 'Pescoço',
  artigo: 'o pescoço',
  grupo: 'Tronco e pescoço',
  resumo: 'Tireoide, carótida, jugular, vago e plexo braquial interescalênico',
  caixa: CAIXA,
  versao: 'pescoco-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve', 'organ'],
  camera: [-120, -460, 60],
  distanciaCamera: 420,
  tendaoRaioMm: 0,
  subcutaneoMm: 4,
  orgaos: ORGAOS,
  papel: papelPadrao({ caixa: CAIXA, lado: null, orgaos: ORGAOS, excluir: /vertebral_venous|basivertebral|intervertebral|nucleus|tongue|mandib|lingual|arytenoid|vocal|cricothyroid_muscle|pharyn|constrictor|salpingo|epiglott|uvula|palat|genio|glossus|mylohyoid|digastric|stylo/ }),
  tendoes: {},
  vistas: [
    {
      id: 'tireoide-curto', nome: 'Tireoide no eixo curto',
      procure: 'Os dois lobos e o istmo sobre a traqueia (o arco com sombra), a carótida e a jugular por fora de cada lobo.',
      alvo: 'thyroid_gland', recorte: { z: [1455, 1457] }, rotacaoDeg: 90, profundidadeMm: 40, frequenciaMHz: 11, phiDeg: 0,
    },
    {
      id: 'tireoide-longo', nome: 'Lobo direito da tireoide no eixo longo',
      procure: 'O lobo ovalado e homogêneo, mais claro que os músculos infra-hióideos por cima.',
      alvo: 'thyroid_gland', recorte: { x: [-26, -8] }, rotacaoDeg: 0, profundidadeMm: 35, frequenciaMHz: 12, phiDeg: 15,
    },
    {
      id: 'carotida-curto', nome: 'Carótida, jugular e vago',
      procure: 'A carótida redonda e a jugular por fora dela (some com a pressão); o vago pequeno entre as duas, atrás.',
      alvo: 'right_common_carotid_artery', recorte: { z: [1440, 1470] }, rotacaoDeg: 90, profundidadeMm: 40, frequenciaMHz: 10, caminhoMaisCurto: true,
    },
    {
      id: 'carotida-longo', nome: 'Carótida comum no eixo longo',
      procure: 'A artéria em faixa, de paredes paralelas: a linha dupla da íntima e da média na parede de baixo.',
      alvo: 'right_common_carotid_artery', recorte: { z: [1430, 1480] }, rotacaoDeg: 0, profundidadeMm: 40, frequenciaMHz: 10, caminhoMaisCurto: true,
    },
    {
      id: 'interescalenico', nome: 'Plexo braquial interescalênico',
      procure: 'Entre o escaleno anterior e o médio: as raízes C5, C6 e C7 como bolinhas escuras em fila ("semáforo").',
      alvo: 'roots_of_brachial_plexus_r', recorte: { z: [1440, 1480] }, rotacaoDeg: 90, profundidadeMm: 30, frequenciaMHz: 13, caminhoMaisCurto: true,
    },
  ],
  nervos: [
    { nome: 'Nervos do pescoço', ids: ['vagus_nerve_x', 'roots_of_brachial_plexus_r', 'superior_trunk_of_brachial_plexus_r', 'accessory_nerve_xi_r', 'sympathetic_trunk_r'] },
  ],
  vistaInicial: 'tireoide-curto',
}

import { TISSUE } from '../../motor/tissues'
import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { OrgaoNaCena, Regiao } from '../tipos'

/** Abdome superior: do rebordo costal às cristas ilíacas, os dois lados (mm do atlas). */
const CAIXA: CaixaCena = { min: [-160, -145, 960], max: [160, 120, 1250], espacamentoMm: 1.2 }

/**
 * Os órgãos do atlas, cada um com o tecido do motor do Insonate que o enche (a ecotextura do fígado, do baço, do
 * rim, da vesícula vêm do motor, MIT) e a casca quando o órgão tem cápsula ou parede. Alças com gás e parede.
 */
const ORGAOS: Record<string, OrgaoNaCena> = {
  liver: { tecido: TISSUE.liver, casca: TISSUE.liverCapsule },
  gallbladder: { tecido: TISSUE.gallbladder, casca: TISSUE.gallbladderWall, prioridade: 2 },
  kidney_r: { tecido: TISSUE.kidneyRight },
  kidney_l: { tecido: TISSUE.kidneyLeft },
  renal_pelvis_r: { tecido: TISSUE.sinusRight, prioridade: 1 },
  renal_pelvis_l: { tecido: TISSUE.sinusLeft, prioridade: 1 },
  spleen: { tecido: TISSUE.spleen, casca: TISSUE.spleenCapsule },
  pancreas: { tecido: TISSUE.pancreas, prioridade: 1 },
  stomach: { tecido: TISSUE.stomachGas, casca: TISSUE.stomachWall },
  duodenum: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  jejunum: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  transverse_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  ascending_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  descending_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  suprarenal_gland_r: { tecido: TISSUE.adrenal, prioridade: 1 },
  suprarenal_gland_l: { tecido: TISSUE.adrenal, prioridade: 1 },
  inferior_lobe_of_right_lung: { tecido: TISSUE.lung },
  inferior_lobe_of_left_lung: { tecido: TISSUE.lung },
  middle_lobe_of_right_lung: { tecido: TISSUE.lung },
}

/** O abdome (04/12/2026): transdutor convexo e a pressão do transdutor no motor, que afasta o gás das alças. */
export const ABDOME: Regiao = {
  id: 'abdome',
  nome: 'Abdome',
  artigo: 'o abdome',
  grupo: 'Tronco e pescoço',
  resumo: 'Fígado, vesícula, rins, baço, pâncreas, aorta e veia cava',
  caixa: CAIXA,
  versao: 'abdome-v1',
  camadas: ['bone', 'muscle', 'vessel', 'organ', 'lymph'],
  camera: [-60, -620, 160],
  distanciaCamera: 820,
  tendaoRaioMm: 0,
  tecidoDoVao: TISSUE.deepFat,
  subcutaneoMm: 15,
  sonda: 'curvilinear',
  pressaoNoMotor: true,
  orgaos: ORGAOS,
  papel: papelPadrao({
    caixa: CAIXA,
    lado: null,
    orgaos: ORGAOS,
    // Vasos finos (que a grade de 1,2 mm não desenha) e os do tórax ficam de fora, para caber nos 250 rótulos.
    excluir: /intercostal|lumbar_(artery|vein)|subcostal|phrenic|vertebral|spinal|segmental|interlobar|arcuate|jejunal|ileal|sigmoid|rectal|epigastric|musculophrenic|thoracic|azygos|hemiazygos|cystic|gastro|omental|pancreaticoduodenal|colic|appendicular|testicular|ovarian|suprarenal_(artery|vein)|accessory|esophageal|oesophageal|bronch|pulmonary|heart|ventricle|atrium/,
  }),
  tendoes: {},
  vistas: [
    {
      id: 'figado-vesicula', nome: 'Fígado e vesícula',
      procure: 'Sob o rebordo costal direito: a vesícula anecoica, de parede fina, com o fígado em volta e reforço atrás.',
      alvo: 'gallbladder', rotacaoDeg: 0, profundidadeMm: 140, frequenciaMHz: 4, caminhoMaisCurto: true,
    },
    {
      id: 'morison', nome: 'Rim direito e espaço de Morison',
      procure: 'Pelo flanco direito, um pouco para trás: o rim com o córtex mais escuro que o fígado e o seio central brilhante; entre os dois, o espaço de Morison.',
      alvo: 'kidney_r', recorte: { z: [1042, 1100] }, rotacaoDeg: 0, profundidadeMm: 150, frequenciaMHz: 3.5, phiDeg: 115,
    },
    {
      id: 'aorta', nome: 'Aorta abdominal',
      procure: 'No epigástrio, pela janela do lobo esquerdo do fígado: a aorta redonda à frente da vértebra, com a veia cava à direita do paciente.',
      alvo: 'abdominal_aorta', recorte: { z: [1140, 1180] }, rotacaoDeg: 90, profundidadeMm: 160, frequenciaMHz: 3.5, phiDeg: 0,
    },
    {
      id: 'veia-cava', nome: 'Veia cava inferior',
      procure: 'Pelo fígado, à direita da linha média: a cava atravessando o fígado até o átrio, que muda de calibre com a respiração e com a pressão.',
      alvo: 'inferior_vena_cava_abdominal_part', recorte: { z: [1120, 1170] }, rotacaoDeg: 0, profundidadeMm: 150, frequenciaMHz: 3.5, phiDeg: 35,
    },
    {
      id: 'baco', nome: 'Baço e rim esquerdo',
      procure: 'Pelo flanco esquerdo, mais para trás que o rim direito: o baço homogêneo sobre o polo superior do rim esquerdo, entre as sombras das costelas.',
      alvo: 'spleen', rotacaoDeg: 0, profundidadeMm: 140, frequenciaMHz: 3.5, phiDeg: -125,
    },
    {
      id: 'pancreas', nome: 'Pâncreas',
      procure: 'No epigástrio, atrás do lobo esquerdo do fígado: o pâncreas deitado sobre a veia esplênica, com a aorta embaixo.',
      alvo: 'pancreas', recorte: { z: [1128, 1153] }, rotacaoDeg: 90, profundidadeMm: 140, frequenciaMHz: 4, phiDeg: 0,
    },
    // Etapa E (04/12/2026): dois cortes clássicos a mais.
    {
      id: 'rim-direito-curto', nome: 'Rim direito no eixo curto',
      procure: 'Gire 90° sobre o rim direito: o rim fica redondo, com o córtex em volta e o seio brilhante abrindo para dentro no hilo, por onde entram a artéria e saem a veia e a pelve renal.',
      alvo: 'kidney_r', recorte: { z: [1055, 1085] }, rotacaoDeg: 90, profundidadeMm: 150, frequenciaMHz: 3.5, phiDeg: 115,
    },
    {
      id: 'porta', nome: 'Veia porta',
      procure: 'Pelo rebordo costal direito, oblíquo: a veia porta entrando no fígado pelo hilo, com paredes brilhantes (as veias hepáticas, que vão para a cava, não têm essa parede).',
      alvo: 'hepatic_portal_vein', rotacaoDeg: 45, profundidadeMm: 150, frequenciaMHz: 3.5, caminhoMaisCurto: true,
    },
  ],
  nervos: [],
  vistaInicial: 'figado-vesicula',
}

import { TISSUE } from '../../motor/tissues'
import type { BolsaDeLiquido, CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { OrgaoNaCena, Regiao } from '../tipos'

/** Do coração à bexiga, os dois lados (mm do atlas): todas as janelas do e-FAST num volume só, numa grade mais grossa. */
const CAIXA: CaixaCena = { min: [-160, -140, 815], max: [160, 115, 1365], espacamentoMm: 1.5 }

const CORACAO = ['right_atrium', 'right_ventricle', 'left_atrium', 'left_ventricle']

/**
 * Os órgãos com os tecidos do motor do Insonate (MIT), como no abdome e na pelve, mais o coração (as câmaras com
 * sangue e a parede de músculo cardíaco) e os pulmões. Espessuras da parede do coração: desenho, sem fonte (REVISAR.md).
 */
const ORGAOS: Record<string, OrgaoNaCena> = {
  liver: { tecido: TISSUE.liver, casca: TISSUE.liverCapsule },
  gallbladder: { tecido: TISSUE.gallbladder, casca: TISSUE.gallbladderWall, prioridade: 2 },
  kidney_r: { tecido: TISSUE.kidneyRight },
  kidney_l: { tecido: TISSUE.kidneyLeft },
  renal_pelvis_r: { tecido: TISSUE.sinusRight, prioridade: 1 },
  renal_pelvis_l: { tecido: TISSUE.sinusLeft, prioridade: 1 },
  spleen: { tecido: TISSUE.spleen, casca: TISSUE.spleenCapsule },
  stomach: { tecido: TISSUE.stomachGas, casca: TISSUE.stomachWall },
  duodenum: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  jejunum: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  transverse_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  ascending_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  descending_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  sigmoid_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  urinary_bladder: { tecido: TISSUE.bladder, casca: TISSUE.bladderWall, prioridade: 1, tubo: true, paredeMm: 3 },
  inferior_lobe_of_right_lung: { tecido: TISSUE.lung },
  inferior_lobe_of_left_lung: { tecido: TISSUE.lung },
  middle_lobe_of_right_lung: { tecido: TISSUE.lung },
  superior_lobe_of_right_lung: { tecido: TISSUE.lung },
  superior_lobe_of_left_lung: { tecido: TISSUE.lung },
  right_atrium: { tecido: TISSUE.blood, casca: TISSUE.heartMuscle, prioridade: 1, paredeMm: 2.5 },
  left_atrium: { tecido: TISSUE.blood, casca: TISSUE.heartMuscle, prioridade: 1, paredeMm: 2.5 },
  right_ventricle: { tecido: TISSUE.blood, casca: TISSUE.heartMuscle, prioridade: 2, paredeMm: 4 },
  left_ventricle: { tecido: TISSUE.blood, casca: TISSUE.heartMuscle, prioridade: 3, paredeMm: 9 },
}

/**
 * O líquido de um paciente com sangramento (desenho de ensino: onde ele se junta, sem volume medido): o espaço de
 * Morison, em volta do baço e sob o diafragma à esquerda, atrás da bexiga, em volta do coração e na base do pulmão
 * direito (hemotórax).
 */
export const LIQUIDO_DO_EFAST: BolsaDeLiquido[] = [
  { id: 'liquido_morison', tecido: TISSUE.freeFluid, perto: [['liver'], ['kidney_r']], raioMm: 7 },
  { id: 'liquido_peri_hepatico', tecido: TISSUE.freeFluid, perto: [['liver']], raioMm: 4, recorte: { x: [-140, -40], z: [1060, 1150] } },
  { id: 'liquido_esplenorrenal', tecido: TISSUE.freeFluid, perto: [['spleen'], ['kidney_l']], raioMm: 7 },
  { id: 'liquido_subfrenico', tecido: TISSUE.freeFluid, perto: [['spleen']], raioMm: 4, recorte: { z: [1160, 1220] } },
  { id: 'liquido_pelvico', tecido: TISSUE.pelvicFluid, perto: [['urinary_bladder']], raioMm: 9, recorte: { y: [10, 80], z: [830, 900] } },
  { id: 'derrame_pericardico', tecido: TISSUE.freeFluid, perto: [CORACAO], raioMm: 6, fecharMm: 8 },
  { id: 'hemotorax', tecido: TISSUE.pleuralFluid, perto: [['diaphragm']], raioMm: 14, em: ['inferior_lobe_of_right_lung'], recorte: { x: [-150, -5] } },
]

const NOMES_DO_LIQUIDO: Record<string, string> = {
  liquido_morison: 'Líquido livre no espaço de Morison',
  liquido_peri_hepatico: 'Líquido livre em volta do fígado',
  liquido_esplenorrenal: 'Líquido livre entre o baço e o rim',
  liquido_subfrenico: 'Líquido livre sob o diafragma',
  liquido_pelvico: 'Líquido livre atrás da bexiga',
  derrame_pericardico: 'Derrame pericárdico',
  hemotorax: 'Hemotórax (líquido na pleura)',
}

/**
 * e-FAST (Etapa B, 04/12/2026): as janelas do trauma num tronco do atlas, com transdutor convexo, sem líquido (o
 * normal) ou com líquido em todas as janelas (#/ultrassom/efast/liquido).
 */
export function regiaoEfast(variante?: string): Regiao {
  const comLiquido = variante === 'liquido'
  return {
    id: 'efast',
    nome: comLiquido ? 'e-FAST (com líquido livre)' : 'e-FAST',
    artigo: 'o e-FAST',
    grupo: 'Tronco e pescoço',
    resumo: 'Trauma: Morison, baço, pelve, subxifoide e pulmão, com e sem líquido',
    caixa: CAIXA,
    versao: comLiquido ? 'efast-liquido-v2' : 'efast-v2',
    camadas: ['bone', 'muscle', 'vessel', 'organ', 'lymph'],
    camera: [-80, -700, 240],
    distanciaCamera: 1100,
    tendaoRaioMm: 0,
    tecidoDoVao: TISSUE.deepFat,
    subcutaneoMm: 14,
    sonda: 'curvilinear',
    pressaoNoMotor: true,
    orgaos: ORGAOS,
    liquidoLivre: comLiquido ? LIQUIDO_DO_EFAST : undefined,
    papel: papelPadrao({
      caixa: CAIXA,
      lado: null,
      orgaos: ORGAOS,
      // Só os vasos grandes: os finos não aparecem na grade de 1,5 mm e não cabem nos rótulos.
      dentro: 0.3,
      excluir: /intercostal_(arter|vein|nerve)|posterior_intercostal|nerve|ganglia|sympathetic|ligament|tract|labrum|adductor|gluteus|gluteal|femoris|deltoid|biceps|triceps|coracobrachialis|infraspinatus|supraspinatus|subscapular|teres|gracilis|pectineus|gemellus|obturator|piriformis|levatores|multifidus|longissimus|iliocostalis|rotatores|semispinalis|spinalis|sartorius|tensor|vastus|rhomboid|serratus_posterior|trapezius|splenius|scapula|humerus|femur|coccy|anal|pubo|ilio_?coccyg|axillary|brachial|femoral|saphenous|basilic|cephalic|transverse_cervical|thoraco_acromial|penis|marginal|lumbar_(artery|vein)|subcostal|phrenic|vertebral|spinal|segmental|interlobar|arcuate|jejunal|ileal|sigmoid_(artery|vein)|rectal|epigastric|musculophrenic|thoracic|azygos|hemiazygos|cystic|gastro|omental|pancreaticoduodenal|colic|appendicular|testicular|ovarian|suprarenal|accessory|esophageal|oesophageal|bronch|pulmonary|lobar|lingular|basal|coronary|cardiac|interventricular|circumflex|papillary|leaflet|valve|of_(left|right)_ventricle|vesical|pudendal|obturator|gluteal|sacral|iliolumbar|prostat|seminal|deferens|dorsal|perineal|scrotal|penile|urethr|hepatic_(artery|vein)|splenic_(artery|vein)|renal_(artery|vein)|mesenteric|portal|gonadal|lymph|node|interosseous|digital|plantar/,
    }),
    tendoes: {},
    vistas: [
      {
        id: 'morison', nome: 'Quadrante superior direito (Morison)',
        procure: 'Linha axilar média à direita, marcador para a cabeça: o fígado sobre o rim direito e, entre os dois, o espaço de Morison. Normal: a cápsula do fígado encosta no rim, sem faixa escura. Líquido: uma faixa anecoica entre os dois; olhe também a ponta do fígado e, subindo, a base do pulmão acima do diafragma.',
        alvo: 'kidney_r', recorte: { z: [1110, 1140] }, rotacaoDeg: 0, profundidadeMm: 160, frequenciaMHz: 3.5, phiDeg: 105,
      },
      {
        id: 'baco', nome: 'Quadrante superior esquerdo (baço)',
        procure: 'Mais alto e mais para trás que à direita (linha axilar posterior): o baço sobre o rim esquerdo. À esquerda o líquido junta primeiro acima do baço, sob o diafragma, e depois entre o baço e o rim.',
        alvo: 'spleen', rotacaoDeg: 0, profundidadeMm: 150, frequenciaMHz: 3.5, phiDeg: -120,
      },
      {
        id: 'pelve-transversal', nome: 'Pelve em transversal',
        procure: 'Logo acima do púbis, transdutor deitado e inclinado para os pés: a bexiga anecoica e quadrada. No homem o líquido fica atrás da bexiga (escavação retovesical): um triângulo escuro de bordas agudas, diferente da bexiga arredondada.',
        alvo: 'urinary_bladder', rotacaoDeg: 90, inclinacaoDeg: 30, profundidadeMm: 150, frequenciaMHz: 3.5, phiDeg: 0, zPeleMm: 875,
      },
      {
        id: 'pelve-longitudinal', nome: 'Pelve em longitudinal',
        procure: 'Na linha média, marcador para a cabeça: a bexiga triangular e, atrás e acima dela, onde o líquido se junta.',
        alvo: 'urinary_bladder', rotacaoDeg: 0, profundidadeMm: 150, frequenciaMHz: 3.5, phiDeg: 0, zPeleMm: 855,
      },
      {
        id: 'subxifoide', nome: 'Subxifoide (coração)',
        procure: 'Logo abaixo do apêndice xifoide, transdutor quase deitado na pele e apontado para o ombro esquerdo, usando o fígado como janela: as quatro câmaras do coração. Derrame pericárdico: uma faixa anecoica entre o coração e o pericárdio, primeiro embaixo, junto do fígado.',
        alvo: 'right_ventricle', rotacaoDeg: 90, inclinacaoDeg: -55, profundidadeMm: 200, frequenciaMHz: 3, phiDeg: 0, zPeleMm: 1205,
      },
      {
        id: 'pulmao', nome: 'Pulmão anterior (pneumotórax)',
        procure: 'Segundo espaço intercostal na linha hemiclavicular, marcador para a cabeça: duas costelas com sombra e, entre elas, a linha pleural brilhante (o "sinal do morcego"). Ao vivo, a pleura desliza a cada respiração; sem deslizamento e com linhas A, pense em pneumotórax.',
        alvo: 'superior_lobe_of_right_lung', recorte: { z: [1320, 1350] }, rotacaoDeg: 0, profundidadeMm: 70, frequenciaMHz: 5, phiDeg: 32, zPeleMm: 1336,
      },
    ],
    nervos: [],
    vistaInicial: 'morison',
    variantes: {
      rotulo: 'Paciente',
      atual: comLiquido ? 'liquido' : 'normal',
      opcoes: [{ valor: 'normal', nome: 'Sem líquido (normal)' }, { valor: 'liquido', nome: 'Com líquido livre' }],
    },
    nomes: NOMES_DO_LIQUIDO,
  }
}

export const EFAST = regiaoEfast()

import { TISSUE } from '../../motor/tissues'
import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { OrgaoNaCena, Regiao } from '../tipos'

/** Pelve: das cristas ilíacas ao assoalho pélvico, os dois lados (mm do atlas). O atlas é masculino. */
const CAIXA: CaixaCena = { min: [-150, -145, 795], max: [150, 110, 1060], espacamentoMm: 1.1 }

/**
 * Os órgãos da pelve com os tecidos do motor do Insonate (MIT): a bexiga cheia de urina anecoica com parede, a
 * próstata, as glândulas seminais, o sigmoide e o jejuno com gás e parede.
 */
const ORGAOS: Record<string, OrgaoNaCena> = {
  // A malha da bexiga é a parede, com a superfície de fora e a de dentro: a urina vem do fecho convexo dela, fatia a
  // fatia (como a luz da traqueia), e a parede fica só a camada de fora, de 3 mm (sem fonte: REVISAR.md).
  urinary_bladder: { tecido: TISSUE.bladder, casca: TISSUE.bladderWall, prioridade: 1, tubo: true, paredeMm: 3 },
  prostate: { tecido: TISSUE.prostate, prioridade: 2 },
  seminal_gland_r: { tecido: TISSUE.deepSoft, prioridade: 1 },
  seminal_gland_l: { tecido: TISSUE.deepSoft, prioridade: 1 },
  sigmoid_colon: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
  jejunum: { tecido: TISSUE.air, casca: TISSUE.bowelWall },
}

/** A pelve (04/12/2026): transdutor convexo suprapúbico, como o abdome. */
export const PELVE: Regiao = {
  id: 'pelve',
  nome: 'Pelve',
  artigo: 'a pelve',
  grupo: 'Tronco e pescoço',
  resumo: 'Bexiga, próstata, vasos ilíacos e nervo femoral',
  caixa: CAIXA,
  versao: 'pelve-v1',
  camadas: ['bone', 'muscle', 'vessel', 'nerve', 'organ', 'connective'],
  camera: [0, -620, 120],
  distanciaCamera: 760,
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
    // Vasos finos, os do membro inferior abaixo da caixa e as peças que não são órgão de ultrassom ficam de fora.
    excluir: /taenia|omentum|ureter|urethra|penis|ejaculatory|testicular|sigmoid_(arter|vein)|anorectal|lumbar_(artery|vein)|circumflex|perforating|epigastric|gluteal_(artery|vein)|sacral_(artery|vein)|obturator_(artery|vein)|vesical|pudendal|cutaneous_branches|branch_of_genitofemoral|intervertebral|nucleus|ligamenta_flava|interspinous|longitudinal_ligament|cauda/,
  }),
  tendoes: {},
  vistas: [
    {
      id: 'bexiga-transversal', nome: 'Bexiga em transversal',
      procure: 'Logo acima do púbis, com o transdutor deitado: a bexiga cheia, anecoica e quadrada, de parede fina, com reforço acústico atrás.',
      alvo: 'urinary_bladder', rotacaoDeg: 90, inclinacaoDeg: 30, profundidadeMm: 140, frequenciaMHz: 3.5, phiDeg: 0, zPeleMm: 875,
    },
    {
      id: 'bexiga-longitudinal', nome: 'Bexiga em longitudinal',
      procure: 'Na linha média, com o marcador para a cabeça: a bexiga triangular, o púbis com sombra embaixo e, atrás e abaixo da bexiga, a próstata.',
      alvo: 'urinary_bladder', rotacaoDeg: 0, profundidadeMm: 150, frequenciaMHz: 3.5, phiDeg: 0, zPeleMm: 850,
    },
    {
      id: 'prostata', nome: 'Próstata pela bexiga',
      procure: 'Pela bexiga cheia, com o transdutor apontado para os pés: a próstata redonda, homogênea, embaixo da base da bexiga.',
      alvo: 'prostate', rotacaoDeg: 90, inclinacaoDeg: 38, profundidadeMm: 160, frequenciaMHz: 3.5, phiDeg: 0, zPeleMm: 866,
    },
    {
      id: 'iliacos', nome: 'Artéria e veia ilíacas externas',
      procure: 'Acima do ligamento inguinal direito: a artéria ilíaca externa redonda e pulsátil, com a veia medial a ela, sobre o músculo iliopsoas.',
      alvo: 'external_iliac_artery_r', recorte: { z: [900, 940] }, rotacaoDeg: 90, profundidadeMm: 100, frequenciaMHz: 5, caminhoMaisCurto: true,
    },
    {
      id: 'bifurcacao', nome: 'Bifurcação das ilíacas',
      procure: 'Abaixo do umbigo, na linha média: as duas artérias ilíacas comuns saindo da aorta, à frente da coluna lombar.',
      alvo: 'common_iliac_artery', rotacaoDeg: 90, profundidadeMm: 160, frequenciaMHz: 3.5, caminhoMaisCurto: true,
    },
    {
      id: 'femoral-pelve', nome: 'Nervo femoral no iliopsoas',
      procure: 'Na fossa ilíaca direita: o nervo femoral achatado no sulco entre o ilíaco e o psoas, lateral aos vasos ilíacos.',
      alvo: 'femoral_nerve_r', recorte: { z: [880, 930] }, rotacaoDeg: 90, profundidadeMm: 90, frequenciaMHz: 5, caminhoMaisCurto: true,
    },
  ],
  nervos: [
    { nome: 'Nervos da pelve', ids: ['femoral_nerve_r', 'femoral_nerve_l'] },
  ],
  vistaInicial: 'bexiga-transversal',
}

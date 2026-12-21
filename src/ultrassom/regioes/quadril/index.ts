import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Quadril direito: da crista ilíaca ao terço proximal da coxa (mm do atlas). */
const CAIXA: CaixaCena = { min: [-180, -85, 760], max: [-10, 90, 965], espacamentoMm: 0.9 }

/** O quadril direito (04/12/2026). Ajustes de quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md. */
export const QUADRIL: Regiao = {
  id: 'quadril',
  nome: 'Quadril direito',
  artigo: 'o quadril',
  grupo: 'Membro inferior',
  resumo: 'Recesso anterior, vasos e nervo femorais, trocânter, lábio, isquiático e cutâneo femoral lateral',
  caixa: CAIXA,
  versao: 'quadril-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-200, -470, 120],
  distanciaCamera: 560,
  tendaoRaioMm: 4,
  subcutaneoMm: 8,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule|ischiofemoral|pubofemoral|sacro|ilio_?lumbar|inguinal_ligament_l/, bolsas: /trochanteric_bursa_of_gluteus_maximus/ }),
  tendoes: {},
  vistas: [
    {
      id: 'recesso-anterior', nome: 'Recesso anterior do quadril',
      procure: 'Ao longo do colo do fêmur: a cápsula e o ligamento iliofemoral sobre o colo, com o iliopsoas por cima.',
      alvo: 'transverse_part_of_iliofemoral_ligament_r', rotacaoDeg: 0, profundidadeMm: 70, frequenciaMHz: 6, caminhoMaisCurto: true,
    },
    {
      id: 'femorais', nome: 'Nervo, artéria e veia femorais',
      procure: 'Na prega inguinal, de fora para dentro: nervo (triangular, em favo de mel), artéria (pulsátil) e veia (some com a pressão).',
      alvo: 'femoral_artery_r', recorte: { z: [825, 860] }, rotacaoDeg: 90, profundidadeMm: 40, frequenciaMHz: 11, deFrente: true,
    },
    {
      id: 'glueo-medio', nome: 'Trocânter maior e glúteo médio',
      procure: 'Sobre as facetas do trocânter maior: o tendão do glúteo médio e, por fora, a banda iliotibial.',
      alvo: 'gluteus_medius_muscle_r', soTendao: true, recorte: { z: [830, 880] }, rotacaoDeg: 90, profundidadeMm: 45, frequenciaMHz: 10, phiDeg: 90,
    },
    {
      id: 'labio', nome: 'Lábio acetabular anterior',
      procure: 'Na borda do acetábulo, sob o iliopsoas: o lábio triangular e ecogênico, colado à cabeça do fêmur.',
      alvo: 'acetabular_labrum_r', recorte: { z: [860, 900] }, rotacaoDeg: 0, profundidadeMm: 80, frequenciaMHz: 6, phiDeg: 20,
    },
    {
      id: 'isquiatico', nome: 'Nervo isquiático',
      procure: 'Entre a tuberosidade isquiática e o trocânter maior, sob o glúteo máximo: o nervo largo e achatado.',
      alvo: 'sciatic_nerve_r', recorte: { z: [800, 840] }, rotacaoDeg: 90, profundidadeMm: 50, frequenciaMHz: 9, caminhoMaisCurto: true,
    },
    {
      id: 'cutaneo-lateral', nome: 'Nervo cutâneo femoral lateral',
      procure: 'Medial e abaixo da espinha ilíaca anterossuperior, sobre o sartório: o nervo pequeno, logo abaixo da fáscia.',
      alvo: 'lateral_femoral_cutaneous_nerve_r', recorte: { z: [870, 920] }, rotacaoDeg: 90, profundidadeMm: 25, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'iliopsoas', nome: 'Tendão do iliopsoas',
      procure: 'O tendão do iliopsoas sobre a eminência iliopectínea, por fora do feixe femoral. Ao rodar o quadril ele não deve ressaltar.',
      alvo: 'psoas_major_r', soTendao: true, recorte: { z: [830, 870] }, rotacaoDeg: 90, profundidadeMm: 60, frequenciaMHz: 8, caminhoMaisCurto: true,
    },
    {
      id: 'reto-femoral', nome: 'Origem do reto femoral',
      procure: 'A origem do reto femoral na espinha ilíaca anteroinferior: o tendão direto fibrilar e, por fora, o reflexo, escuro pela anisotropia.',
      alvo: 'rectus_femoris_muscle_r', soTendao: true, recorte: { z: [880, 915] }, rotacaoDeg: 0, profundidadeMm: 65, frequenciaMHz: 8, caminhoMaisCurto: true,
    },
    {
      id: 'adutor-longo', nome: 'Origem do adutor longo',
      procure: 'A origem do adutor longo no púbis, um tendão curto e triangular. É o ponto da lesão na pubalgia do atleta.',
      alvo: 'adductor_longus_r', soTendao: true, recorte: { z: [800, 840] }, rotacaoDeg: 0, profundidadeMm: 35, frequenciaMHz: 11, caminhoMaisCurto: true,
    },
    {
      id: 'glueo-minimo', nome: 'Glúteo mínimo',
      procure: 'Na faceta anterior do trocânter maior: o tendão do glúteo mínimo, mais fundo e mais anterior que o do médio.',
      alvo: 'gluteus_minimus_muscle_r', soTendao: true, recorte: { z: [830, 870] }, rotacaoDeg: 90, profundidadeMm: 45, frequenciaMHz: 10, phiDeg: 90,
    },
  ],
  nervos: [
    { nome: 'Nervos do quadril', ids: ['femoral_nerve_r', 'sciatic_nerve_r', 'lateral_femoral_cutaneous_nerve_r', 'obturator_nerve_r'] },
  ],
  vistaInicial: 'femorais',
  procedimentos: [
    {
      id: 'bloqueio-femoral', nome: 'Bloqueio do nervo femoral', vista: 'femorais', modo: 'no-plano', anguloDeg: 35, lado: 1,
      texto: 'Corte transversal na prega inguinal: a artéria femoral redonda e, ao lado dela, para fora, o nervo femoral triangular sob a fáscia ilíaca. A agulha entra pelo lado de fora (o do marcador) e vai no plano até a borda de fora do nervo, sem entrar nele.',
      perto: { ids: ['femoral_nerve_r'], mm: 3 },
      evitar: [
        { ids: ['femoral_artery_r', 'deep_femoral_artery_r'], aviso: 'A ponta está na artéria femoral: pare, recue e comprima.' },
        { ids: ['femoral_vein_r'], aviso: 'A ponta está na veia femoral: recue.' },
      ],
      certo: 'Ponta junto do nervo, sob a fáscia ilíaca: ao injetar, o líquido deve envolver o nervo.',
    },
    {
      id: 'artrocentese', nome: 'Punção do quadril', vista: 'recesso-anterior', modo: 'no-plano', anguloDeg: 30, lado: -1,
      texto: 'Eixo longo do colo do fêmur: o recesso anterior entre o colo e a cápsula. A agulha entra pela ponta de baixo do transdutor e vai no plano até encostar no colo, dentro do recesso, por fora do feixe femoral.',
      perto: { ids: ['femur_r'], mm: 4 },
      evitar: [
        { ids: ['femoral_artery_r', 'lateral_circumflex_femoral_artery_r'], aviso: 'A ponta está numa artéria: recue e comprima.' },
        { ids: ['femoral_nerve_r'], aviso: 'A ponta tocou o nervo femoral: recue e vá mais para fora.' },
      ],
      certo: 'Ponta no recesso, sobre o colo: com derrame, é aqui que se aspira.',
    },
    {
      id: 'trocanterica', nome: 'Infiltração da bolsa trocantérica', vista: 'glueo-medio', modo: 'no-plano', anguloDeg: 20, lado: 1,
      texto: 'Eixo curto sobre o trocânter maior: os tendões do glúteo médio e do mínimo nas facetas, o trato iliotibial por cima. A agulha entra no plano até ficar sob o trato, sobre os tendões, onde está a bolsa.',
      perto: { ids: ['trochanteric_bursa_of_gluteus_maximus_muscle_r'], mm: 3 },
      certo: 'Ponta na bolsa trocantérica, entre o trato iliotibial e os tendões.',
    },
  ],
}

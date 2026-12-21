import { TECIDO } from '../../cena/tecidos'
import type { CaixaCena } from '../../cena/voxelizar'
import { papelPadrao } from '../papel'
import type { Regiao } from '../tipos'

/** Mão direita: dos metacarpos às pontas dos dedos (mm do atlas; os dedos descem, a palma olha para a frente). */
const CAIXA: CaixaCena = { min: [-340, -100, 695], max: [-220, 5, 855], espacamentoMm: 0.5 }

/**
 * A mão direita (Etapa G, 04/12/2026): os tendões flexores e as polias dos dedos, o flexor longo do polegar, a
 * articulação metacarpofalângica e o capuz extensor. O tendão sai da espessura das malhas dos músculos do antebraço,
 * que vêm até os dedos (voxelizar.ts, tendaoRaioMm); a bainha fibrosa (as polias) entra como ligamento. Ajustes de
 * quem examina, sem valor normal: ver docs/ultrassom/REVISAR.md.
 */
export const MAO: Regiao = {
  id: 'mao',
  nome: 'Mão direita',
  artigo: 'a mão',
  grupo: 'Membro superior',
  resumo: 'Flexores e polias dos dedos, flexor longo do polegar, metacarpofalângica e extensores',
  caixa: CAIXA,
  versao: 'mao-v1',
  camadas: ['bone', 'muscle', 'connective', 'fascia', 'vessel', 'nerve'],
  camera: [-120, -400, 60],
  distanciaCamera: 330,
  tendaoRaioMm: 2.2,
  subcutaneoMm: 2,
  tecidoDoVao: TECIDO.gorduraSubcutanea,
  papel: papelPadrao({ caixa: CAIXA, excluir: /capsule|interosseous_metacarpal|dorsal_fascia_of_hand/ }),
  tendoes: {},
  vistas: [
    {
      id: 'flexores-dedo-longo', nome: 'Flexores do dedo médio no eixo longo',
      procure: 'Pela face palmar do dedo médio: os tendões flexores superficial e profundo, fibrilares, deitados sobre a placa volar e a falange proximal; a polia A2 é a faixa fina e brilhante que os prende ao osso.',
      alvo: 'flexor_digitorum_profundus_r', soTendao: true, recorte: { x: [-290, -262], z: [735, 785] }, rotacaoDeg: 0, profundidadeMm: 15, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'polia-a1', nome: 'Polia A1 no eixo curto',
      procure: 'Eixo curto sobre a cabeça do 3º metacarpo: os dois flexores ovais e ecogênicos na bainha, cobertos pela polia A1, uma faixa fina e escura por cima. É onde nasce o dedo em gatilho.',
      alvo: 'flexor_digitorum_profundus_r', soTendao: true, recorte: { x: [-290, -262], z: [770, 790] }, rotacaoDeg: 90, profundidadeMm: 15, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'flexor-longo-polegar', nome: 'Flexor longo do polegar',
      procure: 'Na base do polegar, pela face palmar: o flexor longo do polegar passa entre os dois sesamoides da metacarpofalângica, até a falange distal.',
      alvo: 'flexor_pollicis_longus_r', soTendao: true, recorte: { x: [-335, -300], z: [785, 830] }, rotacaoDeg: 0, profundidadeMm: 15, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'mcf-polegar', nome: 'Colateral ulnar do polegar',
      procure: 'No lado ulnar da metacarpofalângica do polegar: o ligamento colateral, uma faixa fibrilar curta entre a cabeça do metacarpo e a base da falange (a lesão do esquiador; na lesão de Stener, o coto fica por cima da aponeurose do adutor).',
      alvo: 'collateral_metacarpophalangeal_ligaments_r', recorte: { x: [-322, -300], z: [800, 826] }, rotacaoDeg: 0, profundidadeMm: 12, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
    {
      id: 'extensor-dedo', nome: 'Extensor sobre a metacarpofalângica',
      procure: 'No dorso da cabeça do 3º metacarpo: o tendão extensor achatado, centralizado pelas bandas sagitais; quando elas rompem, o tendão escorrega para o lado ao fechar a mão.',
      alvo: 'extensor_digitorum_r', soTendao: true, recorte: { x: [-290, -262], z: [765, 800] }, rotacaoDeg: 90, profundidadeMm: 12, frequenciaMHz: 14, caminhoMaisCurto: true,
    },
  ],
  nervos: [
    { nome: 'Nervos digitais', ids: ['common_palmar_digital_branches_of_median_nerve_r', 'proper_palmar_digital_branches_of_median_nerve_r', 'common_palmar_digital_branches_of_ulnar_nerve_r'] },
  ],
  vistaInicial: 'flexores-dedo-longo',
}

import type { Regiao } from '../tipos'
import { BOLSA_OMBRO, CAIXA_OMBRO, CAMADAS_OMBRO, GLENOIDE, UMERO, VERSAO_CENA } from './caixa'
import { VISTAS_OMBRO } from './cortes'
import { NERVOS_OMBRO } from './nervos'
import { papelNoOmbro } from './papel'
import { TENDOES } from './tendoes'

export { BOLSA_OMBRO, CAIXA_OMBRO, CAMADAS_OMBRO, GLENOIDE, NERVOS_OMBRO, TENDOES, UMERO, VERSAO_CENA, VISTAS_OMBRO, papelNoOmbro }

/** O ombro direito, a primeira região do simulador. */
export const OMBRO: Regiao = {
  id: 'ombro',
  nome: 'Ombro direito',
  artigo: 'o ombro',
  grupo: 'Membro superior',
  resumo: 'Manguito rotador, bíceps, acromioclavicular, plexo e vasos axilares',
  camera: [-330, -345, 150],
  centro: [(CAIXA_OMBRO.min[0] + CAIXA_OMBRO.max[0]) / 2 - 40, (CAIXA_OMBRO.min[1] + CAIXA_OMBRO.max[1]) / 2 - 15, (CAIXA_OMBRO.min[2] + CAIXA_OMBRO.max[2]) / 2 + 15],
  distanciaCamera: 1.14 * Math.hypot(330, 345, 150),
  caixa: CAIXA_OMBRO,
  versao: VERSAO_CENA,
  camadas: CAMADAS_OMBRO,
  osso: UMERO,
  articulacao: GLENOIDE,
  bolsa: BOLSA_OMBRO,
  papel: papelNoOmbro,
  tendoes: TENDOES,
  vistas: VISTAS_OMBRO,
  nervos: NERVOS_OMBRO,
  vistaInicial: 'supraespinal-longo',
  procedimentos: [
    {
      id: 'subacromial', nome: 'Infiltração da bolsa subacromial', vista: 'supraespinal-longo', modo: 'no-plano', anguloDeg: 15, lado: -1,
      texto: 'Supraespinal em eixo longo. A agulha entra pela ponta do transdutor e corre quase deitada, no plano, até a linha escura da bolsa, entre o deltoide e o tendão. Só avance com a ponta à vista.',
      alvos: ['subdeltoid_bursa_r'],
      evitar: [
        { ids: ['supraspinatus_muscle_r'], aviso: 'A ponta entrou no tendão do supraespinal: recue até a bolsa.' },
        { ids: ['humerus_r'], aviso: 'A ponta bateu no osso: recue.' },
      ],
      certo: 'Ponta na bolsa: ao injetar, o líquido abre a bolsa e corre sob o deltoide, sem entrar no tendão.',
    },
    {
      id: 'glenoumeral-posterior', nome: 'Infiltração glenoumeral posterior', vista: 'posterior', modo: 'no-plano', anguloDeg: 25, lado: 1,
      texto: 'Por trás, eixo curto: o infraespinal sobre a cabeça do úmero e a glenoide com o lábio posterior. A agulha entra pelo lado de fora (o do marcador), no plano, até o espaço entre a cabeça e o lábio.',
      perto: { ids: ['glenoid_labrum_r'], mm: 4 },
      evitar: [
        { ids: ['suprascapular_nerve_r', 'suprascapular_artery_r'], aviso: 'A ponta foi para a incisura espinoglenoidal, onde passam o nervo e a artéria supraescapulares: recue.' },
      ],
      certo: 'Ponta na articulação, entre a cabeça e o lábio: o líquido deve correr livre para dentro.',
    },
    {
      id: 'acromioclavicular', nome: 'Infiltração acromioclavicular', vista: 'acromioclavicular', modo: 'fora-do-plano', anguloDeg: 60, lado: 1,
      texto: 'Corte sobre a articulação acromioclavicular: a fenda entre o acrômio e a clavícula, com a cápsula por cima. A agulha entra fora do plano, no meio do transdutor, até a fenda: só a ponta aparece, como um ponto brilhante.',
      perto: { ids: ['acromioclavicular_ligament_r'], mm: 3 },
      certo: 'Ponta na fenda articular, sob a cápsula.',
    },
    {
      id: 'bainha-biceps', nome: 'Infiltração da bainha do bíceps', vista: 'biceps', modo: 'no-plano', anguloDeg: 20, lado: 1,
      texto: 'Eixo curto no sulco intertubercular: a cabeça longa do bíceps, oval e brilhante, sob o ligamento transverso. A agulha entra pelo lado de fora, no plano, até a bainha, sem entrar no tendão.',
      perto: { ids: ['long_head_of_biceps_brachii_r'], mm: 2 },
      evitar: [
        { ids: ['anterior_circumflex_humeral_artery_r'], aviso: 'A ponta está na artéria circunflexa umeral anterior, ao lado do sulco: recue.' },
      ],
      certo: 'Ponta na bainha, junto do tendão: o líquido deve fazer um halo em volta dele.',
    },
    {
      id: 'supraescapular', nome: 'Bloqueio do nervo supraescapular', vista: 'espinoglenoidal', modo: 'no-plano', anguloDeg: 30, lado: 1,
      texto: 'Por trás, na incisura espinoglenoidal: o nervo e a artéria supraescapulares no assoalho ósseo, sob o infraespinal. A agulha entra pelo lado de fora, no plano, até o assoalho, ao lado da artéria.',
      perto: { ids: ['suprascapular_nerve_r'], mm: 3 },
      evitar: [
        { ids: ['suprascapular_artery_r'], aviso: 'A ponta está na artéria supraescapular: recue.' },
      ],
      certo: 'Ponta junto do nervo, no assoalho da incisura: o líquido deve se espalhar por ali.',
    },
    {
      id: 'interescalenico', nome: 'Bloqueio interescalênico', vista: 'plexo', modo: 'no-plano', anguloDeg: 30, lado: 1,
      texto: 'Eixo curto no pescoço: os troncos do plexo, ovais escuros como um semáforo, entre os escalenos anterior e médio. A agulha entra pelo lado de fora, atravessa o escaleno médio no plano e para junto dos troncos.',
      perto: { ids: ['superior_trunk_of_brachial_plexus_r', 'middle_trunk_of_brachial_plexus_r'], mm: 2 },
      certo: 'Ponta entre os troncos, sem entrar neles: o líquido deve envolver o plexo.',
    },
  ],
  manobras: [
    {
      id: 'impacto', nome: 'Impacto subacromial', vista: 'supraespinal-longo', de: 'Braço ao lado', ate: 'Abduzido',
      texto: 'Transdutor no plano coronal, na borda do acrômio. Peça ao paciente que abra o braço para o lado, devagar: o tubérculo maior, o supraespinal e a bolsa passam por baixo do acrômio.',
      fim: 'No normal, a bolsa e o tendão deslizam lisos para baixo do acrômio. No impacto, a bolsa se amontoa na borda do acrômio, o tendão trava e o paciente sente dor no arco.',
      movimentos: [{ ids: ['humerus_r', 'supraspinatus_muscle_r', 'subdeltoid_bursa_r', 'long_head_of_biceps_brachii_r', 'infraspinatus_muscle_r'], mm: [8, 0, 5], z: [1350, 1460] }],
    },
  ],
}

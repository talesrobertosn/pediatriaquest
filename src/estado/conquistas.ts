/**
 * Conquistas, no espírito das de jogo: várias famílias, cada uma com níveis,
 * e algumas secretas que só se revelam quando desbloqueadas. Tudo é calculado
 * a partir do que já fica guardado na conta (respostas e sessões), então uma
 * conquista vale para sempre e aparece igual em qualquer aparelho sincronizado.
 *
 * A família "questões" continua sendo o emblema padrão ao lado do nome; a
 * pessoa pode trocar por até três conquistas à escolha (a vitrine).
 *
 * Emblema tem que ser difícil (estilo souls-like): ler docs/emblemas.md antes de criar um.
 */
import type { RegistroQuestao } from './revisao'
import { dominada } from './revisao'
import { calcularStreak, META_STREAK_DIARIA } from './streak'
import { chaveDoDia as chaveDia, numeroDoDia, somarDias } from '../util/dia'
import { diasRetaFinal } from '../dados/planoEstudo'
import type { FeitosServidor } from '../conta/feitos'
import { ATRASO_RESGATE_DIAS, REVISOES_DIA_SEQUENCIA, resumoRevisoes, sequenciaRevisao } from './metasRevisao'
import { FC_REVISOES_DIA, METRICAS_FLASHCARDS_VAZIAS, type MetricasFlashcards } from '../flashcards/conquistas'
import { CONCLUIR_MINIMO_S, METRICAS_BIBLIOTECA_VAZIAS, type MetricasBiblioteca } from '../biblioteca/conquistas'
import { METRICAS_VIDEOS_VAZIAS, type MetricasVideos } from '../videoaulas/conquistas'

/** Mítico (23/11/2026): acima do lendário, para marcos que quase ninguém alcança. Fica fora da Platina. */
export type NivelMedalha = 'bronze' | 'prata' | 'ouro' | 'esmeralda' | 'lendario' | 'mitico'

export interface Conquista {
  /** Identificador estável: nome do arquivo da arte e valor gravado na vitrine. */
  id: string
  minimo: number
  rotulo: string
  /** Texto curto no centro da medalha desenhada (quando ainda não há arte). */
  curto: string
  nivel: NivelMedalha
}

export type FamiliaId =
  | 'questoes' | 'sequencia' | 'fogueiraRecorde' | 'labareda' | 'dias' | 'acertos' | 'dominadas' | 'temas' | 'sessoes'
  | 'maratona' | 'precisao' | 'redencao' | 'gabarito' | 'mestre' | 'especialista' | 'mao' | 'simuladosMao' | 'teot' | 'bancas' | 'aproveitamento'
  | 'resistencia' | 'colecao' | 'anotacoes' | 'pseudartrose' | 'imagem' | 'certeza' | 'provas' | 'assuntos'
  | 'horaDeOuro' | 'calibrado' | 'contraCorrente' | 'completo' | 'notaDeCorte' | 'curva' | 'runSemDano' | 'chefes'
  | 'pontual' | 'filaZerada' | 'cronograma' | 'cronogramaDias' | 'semanaPerfeita' | 'nacional' | 'arena' | 'indicacao' | 'revisor' | 'editorial'
  | 'revisoes' | 'constancia' | 'resgate'
  | 'fcProfundezas' | 'fcMestreRevisao' | 'fcEspecialista' | 'fcBestiario' | 'fcSemErrar' | 'fcLendarios' | 'fcDragoes'
  | 'bibMarcas' | 'bibNotas' | 'bibAbertos' | 'bibConcluidos' | 'bibTempo' | 'bibDias'
  | 'vidCapitulos' | 'vidCompletos'
  | 'secretas'

export interface Emblema extends Conquista {
  familia: FamiliaId
  /** O que é preciso fazer, escrito para quem ainda não conseguiu. */
  descricao: string
  /** Métrica que decide a conquista (cada família secreta usa a sua). */
  metrica: MetricaNumerica
  /** Só se revela depois de desbloqueada. */
  secreta?: boolean
}

export interface Familia { id: FamiliaId; titulo: string; unidade: (n: number) => string }

const n = (v: number) => v.toLocaleString('pt-BR')

export const FAMILIAS: readonly Familia[] = [
  { id: 'questoes', titulo: 'Questões respondidas', unidade: (v) => `${n(v)} questões` },
  { id: 'sequencia', titulo: 'Sequência atual', unidade: (v) => `${v} dias seguidos` },
  { id: 'fogueiraRecorde', titulo: 'Fogueira recorde', unidade: (v) => `${v} dias na maior sequência` },
  { id: 'labareda', titulo: 'Labareda', unidade: (v) => `${v} ${v === 1 ? 'dia' : 'dias seguidos'} com ${LABAREDA_QUESTOES} questões` },
  { id: 'dias', titulo: 'Dias de estudo', unidade: (v) => `${v} dias com estudo` },
  { id: 'acertos', titulo: 'Acertos', unidade: (v) => `${n(v)} acertos` },
  { id: 'dominadas', titulo: 'Domínio', unidade: (v) => `${n(v)} dominadas` },
  { id: 'temas', titulo: 'Exploração', unidade: (v) => `${v} temas` },
  { id: 'sessoes', titulo: 'Sessões concluídas', unidade: (v) => `${n(v)} sessões` },
  { id: 'maratona', titulo: 'Maratona', unidade: (v) => `${v} questões num dia` },
  { id: 'precisao', titulo: 'Precisão', unidade: (v) => `${v} acertos seguidos` },
  { id: 'redencao', titulo: 'Redenção', unidade: (v) => `${n(v)} erros corrigidos` },
  { id: 'gabarito', titulo: 'Gabarito', unidade: (v) => `${v} ${v === 1 ? 'sessão perfeita' : 'sessões perfeitas'}` },
  { id: 'mestre', titulo: 'Mestres de tema', unidade: (v) => `${v} acertos no tema` },
  { id: 'especialista', titulo: 'Especialistas por prova', unidade: (v) => `${n(v)} questões da prova` },
  { id: 'mao', titulo: 'Cirurgia da mão', unidade: (v) => `${n(v)} questões de mão` },
  { id: 'simuladosMao', titulo: 'Simulados da mão', unidade: (v) => `${n(v)} acertos nos simulados da mão` },
  { id: 'teot', titulo: 'Prova teórica do TEOT', unidade: (v) => `${n(v)} acertos no TEOT` },
  { id: 'bancas', titulo: 'Provas pelo Brasil', unidade: (v) => `${n(v)} questões das provas regionais` },
  { id: 'aproveitamento', titulo: 'Aproveitamento', unidade: (v) => `${v}% de acerto` },
  { id: 'resistencia', titulo: 'Resistência', unidade: (v) => `${v} questões numa sessão` },
  { id: 'colecao', titulo: 'Coleção', unidade: (v) => `${v} favoritas` },
  { id: 'anotacoes', titulo: 'Caderno de campo', unidade: (v) => `${v} anotações` },
  { id: 'pseudartrose', titulo: 'Pseudartrose', unidade: (v) => `${n(v)} erros antigos dominados` },
  { id: 'imagem', titulo: 'Olho de radiologista', unidade: (v) => `${n(v)} acertos com imagem` },
  { id: 'certeza', titulo: 'Certeza cirúrgica', unidade: (v) => `${v} acertos com certeza seguidos` },
  { id: 'provas', titulo: 'Provas vencidas', unidade: (v) => `${v} ${v === 1 ? 'prova vencida' : 'provas vencidas'}` },
  { id: 'assuntos', titulo: 'Generalista', unidade: (v) => `${v} assuntos com 80%` },
  { id: 'horaDeOuro', titulo: 'Hora de ouro', unidade: (v) => `${v} acertos numa hora` },
  { id: 'calibrado', titulo: 'Calibragem', unidade: (v) => `${v}% de acerto quando tem certeza` },
  { id: 'contraCorrente', titulo: 'Contra a corrente', unidade: (v) => `${n(v)} acertos que a turma erra` },
  { id: 'completo', titulo: 'Ortopedista completo', unidade: (v) => `${v} temas com 80%` },
  { id: 'notaDeCorte', titulo: 'Nota de corte', unidade: (v) => `${v} provas de 100 com 70%` },
  { id: 'curva', titulo: 'Curva de aprendizado', unidade: (v) => `+${v} pontos de acerto` },
  { id: 'runSemDano', titulo: 'Run sem dano', unidade: (v) => `${v} dias seguidos com 70%` },
  { id: 'chefes', titulo: 'Chefões', unidade: (v) => `${v}` },
  { id: 'pontual', titulo: 'Questão do Dia', unidade: (v) => `${v} dias seguidos` },
  { id: 'filaZerada', titulo: 'Fila zerada', unidade: (v) => `${v} dias seguidos` },
  { id: 'cronograma', titulo: 'Cronograma', unidade: (v) => `${v} dias de meta seguidos` },
  { id: 'cronogramaDias', titulo: 'Fiel ao cronograma', unidade: (v) => `${v} ${v === 1 ? 'dia' : 'dias'} com a meta cumprida` },
  { id: 'semanaPerfeita', titulo: 'Semana perfeita', unidade: (v) => `${v} ${v === 1 ? 'semana perfeita' : 'semanas perfeitas'}` },
  { id: 'nacional', titulo: 'Simulado Nacional', unidade: (v) => `${v} edições seguidas` },
  { id: 'arena', titulo: 'Arena semanal', unidade: (v) => `${v} semanas seguidas` },
  { id: 'indicacao', titulo: 'Indicação', unidade: (v) => `${v} amigos` },
  { id: 'revisor', titulo: 'Revisor de banca', unidade: (v) => `${v} erros corrigidos` },
  { id: 'editorial', titulo: 'Conselho editorial', unidade: (v) => `${n(v)} comentários avaliados` },
  { id: 'revisoes', titulo: 'Revisões feitas', unidade: (v) => `${n(v)} revisões` },
  { id: 'constancia', titulo: 'Constância na revisão', unidade: (v) => `${v} dias seguidos revisando` },
  { id: 'resgate', titulo: 'Resgate de atrasadas', unidade: (v) => `${n(v)} atrasadas resgatadas` },
  { id: 'fcProfundezas', titulo: 'Flashcards: profundezas', unidade: (v) => `andar ${v}` },
  { id: 'fcMestreRevisao', titulo: 'Flashcards: mestre da revisão', unidade: (v) => `${v} dias seguidos` },
  { id: 'fcEspecialista', titulo: 'Flashcards: especialista', unidade: (v) => `${v} dominados numa área` },
  { id: 'fcBestiario', titulo: 'Flashcards: bestiário', unidade: (v) => `${v} adversários vencidos` },
  { id: 'fcSemErrar', titulo: 'Flashcards: sem errar', unidade: (v) => `${v} acertos seguidos` },
  { id: 'fcLendarios', titulo: 'Flashcards: lendários', unidade: (v) => `${n(v)} lendários acertados` },
  { id: 'fcDragoes', titulo: 'Flashcards: secretas', unidade: () => 'secreta' },
  { id: 'bibMarcas', titulo: 'Resumos: marcações', unidade: (v) => `${n(v)} ${v === 1 ? 'marcação' : 'marcações'}` },
  { id: 'bibNotas', titulo: 'Resumos: notas na margem', unidade: (v) => `${n(v)} ${v === 1 ? 'nota' : 'notas'}` },
  { id: 'bibAbertos', titulo: 'Resumos: abertos', unidade: (v) => `${v} ${v === 1 ? 'resumo aberto' : 'resumos abertos'}` },
  { id: 'bibConcluidos', titulo: 'Resumos: concluídos', unidade: (v) => `${v} ${v === 1 ? 'resumo concluído' : 'resumos concluídos'}` },
  { id: 'bibTempo', titulo: 'Resumos: tempo de leitura', unidade: (v) => `${v < 60 ? `${v} min` : `${Math.floor(v / 60)} h${v % 60 ? ` ${v % 60} min` : ''}`} de leitura` },
  { id: 'bibDias', titulo: 'Resumos: dias de leitura', unidade: (v) => `${v} ${v === 1 ? 'dia' : 'dias'} com leitura` },
  { id: 'vidCapitulos', titulo: 'Vídeos: capítulos', unidade: (v) => `${v} ${v === 1 ? 'capítulo visto' : 'capítulos vistos'}` },
  { id: 'vidCompletos', titulo: 'Vídeos: do começo ao fim', unidade: (v) => `${v} ${v === 1 ? 'vídeo inteiro' : 'vídeos inteiros'}` },
  { id: 'secretas', titulo: 'Secretas', unidade: () => 'secreta' },
]

/** Mestre de tema: acertos no tema e acertos seguidos no tema. */
export const MESTRE_ACERTOS = 100
export const MESTRE_SEGUIDOS = 10
/** Aproveitamento só vale a partir deste número de questões respondidas. */
export const APROVEITAMENTO_MINIMO = 200

/**
 * Emblemas difíceis de propósito (estilo souls-like): a pessoa tem que brigar por eles.
 * Pseudartrose: questão errada pelo menos esta quantidade de vezes e hoje dominada.
 */
export const PSEUDARTROSE_ERROS = 3
/** Generalista: o assunto conta com pelo menos estas respostas e este acerto. */
export const ASSUNTO_MINIMO = 5
export const ASSUNTO_ACERTO = 0.8
/** Prova vencida (TEOT ou TARO de um ano): todas as questões respondidas e este acerto sobre o total. */
export const PROVA_ACERTO = 0.7
/** Véspera: a sessão concluída no dia anterior à prova precisa deste tamanho e deste acerto. */
export const VESPERA_QUESTOES = 100
export const VESPERA_ACERTO = 0.7
/**
 * Datas da prova de título (AAAA-MM-DD). Acrescentar a de cada ano, só depois de conferida no edital.
 * No Ped a lista começa vazia: nenhuma data de prova aparece no site sem conferência (docs/TEXTOS-PENDENTES.md).
 */
export const DATAS_PROVA: readonly string[] = []
/** Lei de Wolff: a primeira semana da escada precisa de pelo menos isto. */
export const WOLFF_PRIMEIRA_SEMANA = 50
/** Tríade terrível: sessões perfeitas no mesmo dia, cada uma com pelo menos isto. */
export const TRIADE_QUESTOES = 20

/** Calibrado: só conta com pelo menos esta quantidade de respostas marcadas com certeza. */
export const CALIBRADO_MINIMO = 300
/** Ortopedista completo: acerto de primeira e respostas mínimas em cada tema. */
export const COMPLETO_ACERTO = 0.8
export const COMPLETO_MINIMO = 100
/** Nota de corte: sessões com pelo menos estas questões e este acerto. */
export const CORTE_QUESTOES = 100
export const CORTE_ACERTO = 0.7
/** Curva de aprendizado: compara as primeiras e as últimas questões respondidas pela primeira vez. */
export const CURVA_JANELA = 500
/** Run sem dano: acerto mínimo de cada dia da sequência. */
export const RUN_ACERTO = 0.7
/** Chefões. TEOT inteiro: tempo por questão de prova real (100 questões em 4 horas). */
export const CHEFE_TEOT_ACERTO = 0.75
export const CHEFE_SEGUNDOS_POR_QUESTAO = 144
export const SEM_MORRER_QUESTOES = 100
export const SEM_MORRER_ACERTO = 0.85
/** Simulado Nacional: elite (10% melhores) e campeão só valem em edições com pelo menos tantos classificados. */
export const NACIONAL_MINIMO_CLASSIFICADOS = 20

/** Labareda: dias seguidos com pelo menos esta quantidade de questões. */
export const LABAREDA_QUESTOES = 50
/** Mão de cirurgião (secreta): acertos seguidos em questões do tema mão e punho. */
export const MAO_SEGUIDOS = 30
/**
 * Provas regionais ("Provas pelo Brasil"): as de residência e de sociedades estaduais.
 * Ficam de fora as nacionais (TEOT, TARO, ENARE, títulos de subespecialidade e simulados).
 */
export const PROVAS_REGIONAIS: ReadonlySet<string> = new Set(['USP-SP', 'SBOT-SP', 'UFG', 'PUC-SP', 'CET-PR', 'INTO', 'Einstein', 'FMRP-USP', 'IAUPE', 'UERJ', 'R4 Coluna SES-DF', 'R4 Coluna Joinville'])

/** Grupos de prova dos emblemas de especialista (sufixo do id). */
export type GrupoProva = 'teot' | 'taro' | 'mao' | 'coluna' | 'enare' | 'tecoc' | 'quadril'

type Linha = [id: string, minimo: number, rotulo: string, curto: string, nivel: NivelMedalha, descricao: string]

function familia(f: FamiliaId, metrica: MetricaNumerica, linhas: Linha[], secreta = false): Emblema[] {
  return linhas.map(([id, minimo, rotulo, curto, nivel, descricao]) => ({ id, minimo, rotulo, curto, nivel, descricao, familia: f, metrica, secreta }))
}

export const EMBLEMAS: readonly Emblema[] = [
  ...familia('questoes', 'questoes', [
    ['questoes-50', 50, 'Primeiros passos', '50', 'bronze', 'Responda 50 questões diferentes.'],
    ['questoes-100', 100, 'Interno', '100', 'bronze', 'Responda 100 questões diferentes.'],
    ['questoes-250', 250, 'R1', '250', 'prata', 'Responda 250 questões diferentes.'],
    ['questoes-500', 500, 'R2', '500', 'prata', 'Responda 500 questões diferentes.'],
    ['questoes-1000', 1000, 'R3', '1k', 'ouro', 'Responda 1.000 questões diferentes.'],
    ['questoes-2000', 2000, 'Preceptor', '2k', 'ouro', 'Responda 2.000 questões diferentes.'],
    ['questoes-3000', 3000, 'Chefe de serviço', '3k', 'esmeralda', 'Responda 3.000 questões diferentes.'],
    ['questoes-4000', 4000, 'Lenda do Ped Questões', '4k', 'lendario', 'Responda 4.000 questões diferentes.'],
    ['questoes-5000', 5000, 'Livre-docente', '5k', 'lendario', 'Responda 5.000 questões diferentes.'],
    ['questoes-6000', 6000, 'Catedrático', '6k', 'lendario', 'Responda 6.000 questões diferentes.'],
    ['questoes-7000', 7000, 'Professor titular', '7k', 'mitico', 'Responda 7.000 questões diferentes.'],
    ['questoes-8000', 8000, 'Patrono da ortopedia', '8k', 'mitico', 'Responda 8.000 questões diferentes.'],
    ['questoes-9000', 9000, 'Guardião do acervo', '9k', 'mitico', 'Responda 9.000 questões diferentes.'],
  ]),
  ...familia('sequencia', 'sequencia', [
    ['sequencia-3', 3, 'Aquecendo', '3d', 'bronze', `Estude ${META_STREAK_DIARIA} questões por dia, 3 dias seguidos.`],
    ['sequencia-7', 7, 'Semana firme', '7d', 'bronze', `Estude ${META_STREAK_DIARIA} questões por dia, 7 dias seguidos.`],
    ['sequencia-14', 14, 'Quinzena sem folga', '14d', 'prata', `Estude ${META_STREAK_DIARIA} questões por dia, 14 dias seguidos.`],
    ['sequencia-21', 21, 'Três semanas acesas', '21d', 'prata', `Estude ${META_STREAK_DIARIA} questões por dia, 21 dias seguidos.`],
    ['sequencia-30', 30, 'Mês de ferro', '30d', 'prata', `Estude ${META_STREAK_DIARIA} questões por dia, 30 dias seguidos.`],
    ['sequencia-60', 60, 'Bimestre blindado', '60d', 'ouro', `Estude ${META_STREAK_DIARIA} questões por dia, 60 dias seguidos.`],
    ['sequencia-100', 100, 'Cem dias', '100d', 'ouro', `Estude ${META_STREAK_DIARIA} questões por dia, 100 dias seguidos.`],
    ['sequencia-150', 150, 'Pira do castelo', '150d', 'ouro', `Estude ${META_STREAK_DIARIA} questões por dia, 150 dias seguidos.`],
    ['sequencia-200', 200, 'Inquebrável', '200d', 'esmeralda', `Estude ${META_STREAK_DIARIA} questões por dia, 200 dias seguidos.`],
    ['sequencia-250', 250, 'Coroa de chamas', '250d', 'esmeralda', `Estude ${META_STREAK_DIARIA} questões por dia, 250 dias seguidos.`],
    ['sequencia-365', 365, 'Um ano sem faltar', '365', 'lendario', `Estude ${META_STREAK_DIARIA} questões por dia, 365 dias seguidos.`],
    ['sequencia-500', 500, 'Sol que não se põe', '500', 'mitico', `Estude ${META_STREAK_DIARIA} questões por dia, 500 dias seguidos.`],
    ['sequencia-730', 730, 'Chama imortal', '730', 'mitico', `Estude ${META_STREAK_DIARIA} questões por dia, 730 dias seguidos: dois anos sem apagar.`],
  ]),
  ...familia('fogueiraRecorde', 'fogueiraRecorde', [
    ['recorde-30', 30, 'Brasa guardada', '30', 'prata', `Faça uma sequência de 30 dias seguidos com ${META_STREAK_DIARIA} questões por dia. Este fica para sempre, mesmo se a fogueira apagar.`],
    ['recorde-100', 100, 'Braseiro do castelo', '100', 'ouro', 'Chegue a uma sequência de 100 dias seguidos, em qualquer época. O recorde não se perde.'],
    ['recorde-200', 200, 'Fornalha do dragão', '200', 'esmeralda', 'Chegue a uma sequência de 200 dias seguidos, em qualquer época.'],
    ['recorde-365', 365, 'Fogo eterno', '365', 'lendario', 'Chegue a uma sequência de 365 dias seguidos, em qualquer época.'],
  ]),
  ...familia('labareda', 'labareda', [
    ['labareda-3', 3, 'Labareda', '3d', 'prata', `Responda ${LABAREDA_QUESTOES} questões por dia, 3 dias seguidos.`],
    ['labareda-7', 7, 'Incêndio', '7d', 'ouro', `Responda ${LABAREDA_QUESTOES} questões por dia, 7 dias seguidos.`],
    ['labareda-14', 14, 'Forja acesa', '14d', 'esmeralda', `Responda ${LABAREDA_QUESTOES} questões por dia, 14 dias seguidos.`],
    ['labareda-30', 30, 'Sopro de dragão', '30d', 'lendario', `Responda ${LABAREDA_QUESTOES} questões por dia, 30 dias seguidos.`],
  ]),
  ...familia('dias', 'dias', [
    ['dias-3', 3, 'Recém-chegado', '3', 'bronze', 'Estude em 3 dias diferentes, seguidos ou não.'],
    ['dias-7', 7, 'Frequentador', '7', 'bronze', 'Estude em 7 dias diferentes.'],
    ['dias-15', 15, 'Rosto conhecido', '15', 'prata', 'Estude em 15 dias diferentes.'],
    ['dias-30', 30, 'Da casa', '30', 'prata', 'Estude em 30 dias diferentes.'],
    ['dias-60', 60, 'Morador do hospital', '60', 'ouro', 'Estude em 60 dias diferentes.'],
    ['dias-100', 100, 'Centenário', '100', 'ouro', 'Estude em 100 dias diferentes.'],
    ['dias-200', 200, 'Veterano de plantão', '200', 'esmeralda', 'Estude em 200 dias diferentes.'],
    ['dias-365', 365, 'Um ano de estrada', '365', 'lendario', 'Estude em 365 dias diferentes.'],
  ]),
  ...familia('acertos', 'acertos', [
    ['acertos-50', 50, 'Mão firme', '50', 'bronze', 'Acerte 50 questões.'],
    ['acertos-250', 250, 'Olho clínico', '250', 'prata', 'Acerte 250 questões.'],
    ['acertos-1000', 1000, 'Diagnóstico certeiro', '1k', 'ouro', 'Acerte 1.000 questões.'],
    ['acertos-2500', 2500, 'Oráculo da ortopedia', '2,5k', 'esmeralda', 'Acerte 2.500 questões.'],
    ['acertos-4000', 4000, 'Lenda viva', '4k', 'lendario', 'Acerte 4.000 questões.'],
    ['acertos-6000', 6000, 'Escudo dos deuses', '6k', 'mitico', 'Acerte 6.000 questões.'],
  ]),
  ...familia('dominadas', 'dominadas', [
    ['dominadas-10', 10, 'Fixou', '10', 'bronze', 'Domine 10 questões, acertando também nas revisões.'],
    ['dominadas-100', 100, 'Memória de elefante', '100', 'prata', 'Domine 100 questões.'],
    ['dominadas-500', 500, 'Biblioteca viva', '500', 'ouro', 'Domine 500 questões.'],
    ['dominadas-1000', 1000, 'Enciclopédia ortopédica', '1k', 'esmeralda', 'Domine 1.000 questões.'],
    ['dominadas-2000', 2000, 'Memória absoluta', '2k', 'lendario', 'Domine 2.000 questões.'],
  ]),
  ...familia('temas', 'temas', [
    ['temas-3', 3, 'Curioso', '3', 'bronze', 'Responda questões de 3 temas diferentes.'],
    ['temas-6', 6, 'Explorador', '6', 'prata', 'Responda questões de 6 temas diferentes.'],
    ['temas-11', 11, 'Mapa completo', '11', 'ouro', 'Responda questões de todos os 11 temas.'],
  ]),
  ...familia('sessoes', 'sessoes', [
    ['sessoes-1', 1, 'Primeira missão', '1', 'bronze', 'Conclua uma sessão de treino ou simulado.'],
    ['sessoes-10', 10, 'Missões em dia', '10', 'prata', 'Conclua 10 sessões.'],
    ['sessoes-25', 25, 'Veterano de campanha', '25', 'ouro', 'Conclua 25 sessões.'],
    ['sessoes-50', 50, 'Comandante', '50', 'esmeralda', 'Conclua 50 sessões.'],
    ['sessoes-150', 150, 'General de campanha', '150', 'lendario', 'Conclua 150 sessões.'],
  ]),
  ...familia('maratona', 'maratona', [
    ['maratona-50', 50, 'Maratonista', '50', 'prata', 'Responda 50 questões num mesmo dia.'],
    ['maratona-100', 100, 'Ultramaratona', '100', 'ouro', 'Responda 100 questões num mesmo dia.'],
    ['maratona-200', 200, 'Plantão de 24 horas', '200', 'esmeralda', 'Responda 200 questões num mesmo dia.'],
    ['maratona-300', 300, 'Plantão de 36 horas', '300', 'lendario', 'Responda 300 questões num mesmo dia.'],
  ]),
  ...familia('precisao', 'precisao', [
    ['precisao-10', 10, 'Em chamas', '10', 'bronze', 'Acerte 10 questões seguidas.'],
    ['precisao-25', 25, 'Imparável', '25', 'ouro', 'Acerte 25 questões seguidas.'],
    ['precisao-50', 50, 'Perfeição clínica', '50', 'esmeralda', 'Acerte 50 questões seguidas.'],
    ['precisao-100', 100, 'Cem sem errar', '100', 'lendario', 'Acerte 100 questões seguidas.'],
  ]),
  ...familia('redencao', 'redencao', [
    ['redencao-10', 10, 'Curativo', '10', 'bronze', 'Acerte 10 questões que você tinha errado.'],
    ['redencao-50', 50, 'Calo ósseo', '50', 'prata', 'Acerte 50 questões que você tinha errado.'],
    ['redencao-100', 100, 'Volta por cima', '100', 'ouro', 'Acerte 100 questões que você tinha errado.'],
    ['redencao-250', 250, 'Consolidação', '250', 'esmeralda', 'Acerte 250 questões que você tinha errado.'],
    ['redencao-500', 500, 'Fênix', '500', 'lendario', 'Acerte 500 questões que você tinha errado.'],
  ]),
  ...familia('gabarito', 'gabarito', [
    ['gabarito-1', 1, 'Gabaritou', '100%', 'prata', 'Acerte todas as questões de uma sessão com pelo menos 10.'],
    ['gabarito-10', 10, 'Mestre do gabarito', '10×', 'esmeralda', 'Gabarite 10 sessões com pelo menos 10 questões.'],
    ['gabarito-25', 25, 'Gabarito de ouro', '25×', 'lendario', 'Gabarite 25 sessões com pelo menos 10 questões.'],
  ]),
  ...familia('mestre', 'acertosTema', [
    ['mestre-coluna', 100, 'Mestre da coluna', 'Col', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de coluna, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-conceitos-basicos', 100, 'Mestre dos fundamentos', 'Fun', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de conceitos básicos, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-joelho', 100, 'Mestre do joelho', 'Joe', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de joelho, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-mao', 100, 'Mestre da mão', 'Mão', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de mão e punho, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-ombro-cotovelo', 100, 'Mestre do ombro e cotovelo', 'Omb', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de ombro e cotovelo, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-osteometabolicas', 100, 'Mestre do metabolismo ósseo', 'Ost', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de doenças osteometabólicas, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-pe-tornozelo', 100, 'Mestre do pé e tornozelo', 'Pé', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de pé e tornozelo, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-pediatria', 100, 'Mestre da pediatria', 'Ped', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de ortopedia pediátrica, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-quadril', 100, 'Mestre do quadril', 'Qua', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de quadril, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-trauma', 100, 'Mestre do trauma', 'Tra', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de trauma, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
    ['mestre-tumores', 100, 'Mestre dos tumores', 'Tum', 'esmeralda', `Acerte ${MESTRE_ACERTOS} questões de tumores, com pelo menos ${MESTRE_SEGUIDOS} acertos seguidos no tema.`],
  ]),
  ...familia('especialista', 'provaGrupo', [
    ['especialista-teot', 300, 'Especialista TEOT', 'TEOT', 'ouro', 'Responda 300 questões do TEOT.'],
    ['especialista-taro', 1000, 'Especialista TARO', 'TARO', 'ouro', 'Responda 1.000 questões do TARO.'],
    ['especialista-mao', 300, 'Cirurgião da mão', 'Mão', 'esmeralda', 'Responda 300 questões das provas de cirurgia da mão.'],
    ['especialista-coluna', 150, 'Cirurgião de coluna', 'R4C', 'esmeralda', 'Responda 150 questões das provas de R4 de coluna.'],
    ['especialista-enare', 100, 'R4 do ENARE', 'R4', 'ouro', 'Responda 100 questões do R4 do ENARE.'],
    ['especialista-tecoc', 100, 'Especialista em ombro e cotovelo', 'Omb', 'ouro', 'Responda 100 questões da prova de título de ombro e cotovelo.'],
    ['especialista-quadril', 150, 'Especialista em quadril', 'Qua', 'esmeralda', 'Responda 150 questões do Fellowship Quadril.'],
  ]),
  ...familia('mao', 'mao', [
    ['mao-750', 750, 'Manopla de aço', '750', 'ouro', 'Responda 750 questões diferentes de cirurgia da mão (simulados da mão, ENARE e o tema mão e punho).'],
    ['mao-1500', 1500, 'Manopla de esmeralda', '1,5k', 'esmeralda', 'Responda 1.500 questões diferentes de cirurgia da mão.'],
    ['mao-3000', 3000, 'Mão do rei', '3k', 'lendario', 'Responda 3.000 questões diferentes de cirurgia da mão.'],
  ]),
  ...familia('simuladosMao', 'simuladosMao', [
    ['simulados-mao-150', 150, 'Aprendiz da mão', '150', 'prata', 'Acerte 150 questões dos Ped Questões Simulados da mão.'],
    ['simulados-mao-500', 500, 'Escudeiro da mão', '500', 'ouro', 'Acerte 500 questões dos Ped Questões Simulados da mão.'],
    ['simulados-mao-1000', 1000, 'Cavaleiro da mão', '1k', 'esmeralda', 'Acerte 1.000 questões dos Ped Questões Simulados da mão.'],
    ['simulados-mao-1600', 1600, 'Paladino da mão', '1,6k', 'lendario', 'Acerte 1.600 questões dos Ped Questões Simulados da mão.'],
  ]),
  ...familia('teot', 'teot', [
    ['teot-100', 100, 'Candidato ao título', '100', 'prata', 'Acerte 100 questões da prova teórica do TEOT.'],
    ['teot-250', 250, 'Teórico de carteirinha', '250', 'ouro', 'Acerte 250 questões do TEOT.'],
    ['teot-400', 400, 'Sábio do título', '400', 'esmeralda', 'Acerte 400 questões do TEOT.'],
    ['teot-520', 520, 'Arquimago do TEOT', '520', 'lendario', 'Acerte 520 questões do TEOT: quase a prova teórica inteira de todos os anos.'],
  ]),
  ...familia('bancas', 'bancas', [
    ['bancas-150', 150, 'Viajante', '150', 'prata', 'Responda 150 questões das provas regionais (USP, SBOT-SP, UFG, PUC-SP, INTO, CET-PR e outras).'],
    ['bancas-400', 400, 'Desbravador', '400', 'ouro', 'Responda 400 questões das provas regionais.'],
    ['bancas-800', 800, 'Bandeirante', '800', 'esmeralda', 'Responda 800 questões das provas regionais.'],
    ['bancas-1300', 1300, 'Senhor dos mapas', '1,3k', 'lendario', 'Responda 1.300 questões das provas regionais: praticamente todas as bancas do país.'],
  ]),
  ...familia('aproveitamento', 'aproveitamento', [
    ['aproveitamento-60', 60, 'Consistente', '60%', 'prata', `Mantenha 60% de acerto na primeira tentativa, com pelo menos ${APROVEITAMENTO_MINIMO} questões respondidas.`],
    ['aproveitamento-70', 70, 'Afiado', '70%', 'ouro', `Mantenha 70% de acerto na primeira tentativa, com pelo menos ${APROVEITAMENTO_MINIMO} questões respondidas.`],
    ['aproveitamento-80', 80, 'Elite', '80%', 'esmeralda', `Mantenha 80% de acerto na primeira tentativa, com pelo menos ${APROVEITAMENTO_MINIMO} questões respondidas.`],
    ['aproveitamento-90', 90, 'Padrão-ouro', '90%', 'lendario', `Mantenha 90% de acerto na primeira tentativa, com pelo menos ${APROVEITAMENTO_MINIMO} questões respondidas.`],
  ]),

  ...familia('resistencia', 'sessaoLonga', [
    ['resistencia-30', 30, 'Fôlego de residente', '30', 'prata', 'Conclua uma sessão com pelo menos 30 questões.'],
    ['resistencia-60', 60, 'Prova de fogo', '60', 'ouro', 'Conclua uma sessão com pelo menos 60 questões.'],
    ['resistencia-100', 100, 'Simulado de titã', '100', 'esmeralda', 'Conclua uma sessão com pelo menos 100 questões.'],
  ]),
  ...familia('colecao', 'favoritas', [
    ['colecao-10', 10, 'Colecionador', '10', 'bronze', 'Marque 10 questões como favoritas.'],
    ['colecao-50', 50, 'Curador do acervo', '50', 'prata', 'Marque 50 questões como favoritas.'],
  ]),
  ...familia('anotacoes', 'notas', [
    ['anotacoes-5', 5, 'Diário de bordo', '5', 'bronze', 'Escreva anotações em 5 questões.'],
    ['anotacoes-25', 25, 'Caderno de campo', '25', 'prata', 'Escreva anotações em 25 questões.'],
    ['anotacoes-100', 100, 'Tratado de ortopedia', '100', 'ouro', 'Escreva anotações em 100 questões.'],
  ]),
  ...familia('pseudartrose', 'pseudartrose', [
    ['pseudartrose-10', 10, 'Pseudartrose tratada', '10', 'ouro', `Domine 10 questões que você errou ${PSEUDARTROSE_ERROS} vezes ou mais, acertando também em todas as revisões.`],
    ['pseudartrose-50', 50, 'Enxerto e placa', '50', 'esmeralda', `Domine 50 questões que você errou ${PSEUDARTROSE_ERROS} vezes ou mais.`],
    ['pseudartrose-150', 150, 'Consolidação impossível', '150', 'lendario', `Domine 150 questões que você errou ${PSEUDARTROSE_ERROS} vezes ou mais.`],
  ]),
  ...familia('imagem', 'imagem', [
    ['imagem-50', 50, 'Olho de radiologista', '50', 'prata', 'Acerte 50 questões com imagem.'],
    ['imagem-200', 200, 'Negatoscópio', '200', 'ouro', 'Acerte 200 questões com imagem.'],
    ['imagem-500', 500, 'Raio X humano', '500', 'lendario', 'Acerte 500 questões com imagem.'],
  ]),
  ...familia('certeza', 'certeza', [
    ['certeza-30', 30, 'Certeza cirúrgica', '30', 'ouro', 'Acerte 30 questões seguidas marcadas com "tenho certeza". Qualquer erro zera; acerto com dúvida ou chute não soma.'],
    ['certeza-60', 60, 'Mão de cirurgião', '60', 'esmeralda', 'Acerte 60 questões seguidas com "tenho certeza", sem nenhum erro no meio.'],
    ['certeza-120', 120, 'Sem tremor', '120', 'lendario', 'Acerte 120 questões seguidas com "tenho certeza", sem nenhum erro no meio.'],
  ]),
  ...familia('provas', 'provasVencidas', [
    ['provas-1', 1, 'Prova vencida', '1', 'ouro', `Responda todas as questões de um TEOT ou de um TARO de um ano e fique com pelo menos ${PROVA_ACERTO * 100}% delas certas.`],
    ['provas-8', 8, 'Arqueólogo de provas', '8', 'esmeralda', `Vença 8 provas (TEOT ou TARO de um ano): todas as questões respondidas e ${PROVA_ACERTO * 100}% certas.`],
    ['provas-20', 20, 'Guardião das provas', '20', 'lendario', `Vença 20 provas (TEOT ou TARO de um ano): todas as questões respondidas e ${PROVA_ACERTO * 100}% certas.`],
  ]),
  ...familia('assuntos', 'assuntos', [
    ['assuntos-30', 30, 'Generalista', '30', 'ouro', `Tenha ${ASSUNTO_ACERTO * 100}% de acerto em 30 assuntos diferentes, com pelo menos ${ASSUNTO_MINIMO} questões respondidas em cada.`],
    ['assuntos-100', 100, 'Ortopedista geral', '100', 'esmeralda', `Tenha ${ASSUNTO_ACERTO * 100}% de acerto em 100 assuntos diferentes, com pelo menos ${ASSUNTO_MINIMO} questões em cada.`],
    ['assuntos-200', 200, 'Tratado vivo', '200', 'lendario', `Tenha ${ASSUNTO_ACERTO * 100}% de acerto em 200 assuntos diferentes, com pelo menos ${ASSUNTO_MINIMO} questões em cada.`],
  ]),
  ...familia('horaDeOuro', 'horaDeOuro', [
    ['hora-30', 30, 'Hora de ouro', '30', 'ouro', 'Acerte 30 questões dentro de uma mesma hora.'],
    ['hora-50', 50, 'Sala vermelha', '50', 'esmeralda', 'Acerte 50 questões dentro de uma mesma hora.'],
    ['hora-70', 70, 'Politrauma', '70', 'lendario', 'Acerte 70 questões dentro de uma mesma hora.'],
  ]),
  ...familia('calibrado', 'calibrado', [
    ['calibrado-90', 90, 'Calibrado', '90%', 'ouro', `Acerte 90% das respostas marcadas com "tenho certeza", com pelo menos ${CALIBRADO_MINIMO} delas.`],
    ['calibrado-95', 95, 'Olho de lince', '95%', 'esmeralda', `Acerte 95% das respostas marcadas com "tenho certeza", com pelo menos ${CALIBRADO_MINIMO} delas.`],
    ['calibrado-98', 98, 'Vidente', '98%', 'lendario', `Acerte 98% das respostas marcadas com "tenho certeza", com pelo menos ${CALIBRADO_MINIMO} delas.`],
  ]),
  ...familia('contraCorrente', 'contraCorrente', [
    ['contra-50', 50, 'Contra a corrente', '50', 'ouro', 'Acerte de primeira 50 questões em que a turma acerta menos da metade.'],
    ['contra-150', 150, 'Lobo solitário', '150', 'esmeralda', 'Acerte de primeira 150 questões em que a turma acerta menos da metade.'],
    ['contra-300', 300, 'Cavaleiro errante', '300', 'lendario', 'Acerte de primeira 300 questões em que a turma acerta menos da metade.'],
  ]),
  ...familia('completo', 'completo', [
    ['completo-4', 4, 'Escudeiro das áreas', '4', 'ouro', `Tenha ${COMPLETO_ACERTO * 100}% de acerto de primeira em 4 temas, com pelo menos ${COMPLETO_MINIMO} questões respondidas em cada.`],
    ['completo-8', 8, 'Cavaleiro das áreas', '8', 'esmeralda', `Tenha ${COMPLETO_ACERTO * 100}% de acerto de primeira em 8 temas, com pelo menos ${COMPLETO_MINIMO} questões em cada.`],
    ['completo-11', 11, 'Ortopedista completo', '11', 'lendario', `Tenha ${COMPLETO_ACERTO * 100}% de acerto de primeira em todos os 11 temas, com pelo menos ${COMPLETO_MINIMO} questões em cada.`],
  ]),
  ...familia('notaDeCorte', 'notaDeCorte', [
    ['corte-3', 3, 'Nota de corte', '3', 'ouro', `Conclua 3 sessões de pelo menos ${CORTE_QUESTOES} questões com ${CORTE_ACERTO * 100}% de acerto.`],
    ['corte-10', 10, 'Aprovado de novo', '10', 'esmeralda', `Conclua 10 sessões de pelo menos ${CORTE_QUESTOES} questões com ${CORTE_ACERTO * 100}% de acerto.`],
    ['corte-25', 25, 'Titular da banca', '25', 'lendario', `Conclua 25 sessões de pelo menos ${CORTE_QUESTOES} questões com ${CORTE_ACERTO * 100}% de acerto.`],
  ]),
  ...familia('curva', 'curva', [
    ['curva-10', 10, 'Curva de aprendizado', '+10', 'ouro', `Acerte de primeira 10 pontos percentuais a mais nas suas últimas ${CURVA_JANELA} questões novas do que nas primeiras ${CURVA_JANELA}.`],
    ['curva-15', 15, 'Ascensão', '+15', 'esmeralda', `Melhore 15 pontos de acerto de primeira entre as suas primeiras e as últimas ${CURVA_JANELA} questões novas.`],
    ['curva-20', 20, 'Transformação', '+20', 'lendario', `Melhore 20 pontos de acerto de primeira entre as suas primeiras e as últimas ${CURVA_JANELA} questões novas.`],
  ]),
  ...familia('runSemDano', 'runSemDano', [
    ['run-7', 7, 'Run sem dano', '7', 'ouro', `Estude ${META_STREAK_DIARIA} questões por dia, 7 dias seguidos, com pelo menos ${RUN_ACERTO * 100}% de acerto em cada dia.`],
    ['run-30', 30, 'Intocável', '30', 'esmeralda', `Estude ${META_STREAK_DIARIA} questões por dia, 30 dias seguidos, com pelo menos ${RUN_ACERTO * 100}% de acerto em cada dia.`],
    ['run-60', 60, 'Imortal', '60', 'lendario', `Estude ${META_STREAK_DIARIA} questões por dia, 60 dias seguidos, com pelo menos ${RUN_ACERTO * 100}% de acerto em cada dia.`],
  ]),
  ...familia('chefes', 'semMorrer', [
    ['chefe-sem-morrer', 1, 'Sem morrer', '85%', 'esmeralda', `Conclua um simulado cronometrado de pelo menos ${SEM_MORRER_QUESTOES} questões com ${SEM_MORRER_ACERTO * 100}% de acerto.`],
  ]),
  ...familia('chefes', 'chefeTeot', [
    ['chefe-teot', 1, 'Chefe: TEOT inteiro', 'TEOT', 'lendario', `Faça uma prova do TEOT de um ano inteira, num simulado só, com no máximo ${CHEFE_SEGUNDOS_POR_QUESTAO / 60 * 100} minutos para cada 100 questões, e acerte ${CHEFE_TEOT_ACERTO * 100}%.`],
  ]),
  ...familia('chefes', 'newGamePlus', [
    ['chefe-new-game', 1, 'New Game+', 'NG+', 'lendario', 'Domine todas as questões de um tema inteiro.'],
  ]),
  ...familia('chefes', 'platina', [
    ['chefe-platina', 1, 'Platina', 'PT', 'lendario', 'Conquiste todos os outros emblemas de questões que não são secretos (a sequência de dias, os míticos, os de Flashcards, os dos Resumos e os dos Vídeos não entram).'],
  ]),
  ...familia('chefes', 'zerou', [
    ['chefe-zerou', 1, 'Zerou o Ped Questões', '100%', 'mitico', 'Responda todas as questões do acervo (as anuladas não contam). Quando chegarem questões novas, o emblema conquistado continua seu.'],
  ]),
  ...familia('pontual', 'pontual', [
    ['pontual-30', 30, 'Pontual', '30', 'ouro', 'Responda a Questão do Dia 30 dias seguidos.'],
    ['pontual-100', 100, 'Guardião do dia', '100', 'esmeralda', 'Responda a Questão do Dia 100 dias seguidos.'],
    ['pontual-365', 365, 'Sentinela eterna', '365', 'lendario', 'Responda a Questão do Dia 365 dias seguidos.'],
  ]),
  ...familia('filaZerada', 'filaZerada', [
    ['fila-7', 7, 'Fila zerada', '7', 'ouro', `Zere a fila de Revisar hoje 7 dias seguidos, estudando pelo menos ${META_STREAK_DIARIA} questões em cada dia.`],
    ['fila-30', 30, 'Mesa limpa', '30', 'esmeralda', `Zere a fila de Revisar hoje 30 dias seguidos, estudando pelo menos ${META_STREAK_DIARIA} questões em cada dia.`],
    ['fila-90', 90, 'Masmorra vazia', '90', 'lendario', `Zere a fila de Revisar hoje 90 dias seguidos, estudando pelo menos ${META_STREAK_DIARIA} questões em cada dia.`],
  ]),
  ...familia('cronograma', 'cronograma', [
    ['cronograma-28', 28, 'Cronograma em dia', '28', 'ouro', 'Cumpra a meta do Cronograma 28 dias de estudo seguidos (as folgas do seu plano não quebram).'],
    ['cronograma-84', 84, 'Cronograma impecável', '84', 'esmeralda', 'Cumpra a meta do Cronograma 84 dias de estudo seguidos (12 semanas).'],
  ]),
  ...familia('cronograma', 'cronogramaCompleto', [
    ['cronograma-completo', 1, 'Do início ao fim', 'fim', 'lendario', 'Cumpra a meta do Cronograma em todos os dias de estudo, do dia em que montou o plano até a reta final da prova.'],
  ]),
  ...familia('cronogramaDias', 'cronogramaDias', [
    ['cronograma-dias-15', 15, 'Bússola na mão', '15', 'bronze', 'Cumpra a meta do Cronograma em 15 dias, seguidos ou não.'],
    ['cronograma-dias-45', 45, 'Rumo certo', '45', 'prata', 'Cumpra a meta do Cronograma em 45 dias.'],
    ['cronograma-dias-90', 90, 'Navegador', '90', 'ouro', 'Cumpra a meta do Cronograma em 90 dias.'],
    ['cronograma-dias-180', 180, 'Cartógrafo real', '180', 'esmeralda', 'Cumpra a meta do Cronograma em 180 dias.'],
    ['cronograma-dias-300', 300, 'Estrela do norte', '300', 'lendario', 'Cumpra a meta do Cronograma em 300 dias.'],
  ]),
  ...familia('semanaPerfeita', 'semanaPerfeita', [
    ['semana-perfeita-2', 2, 'Semana redonda', '2', 'prata', 'Feche 2 semanas (segunda a domingo) com a meta do Cronograma cumprida em todos os dias de estudo. As folgas do plano não contam.'],
    ['semana-perfeita-8', 8, 'Velas acesas', '8', 'ouro', 'Feche 8 semanas com a meta do Cronograma cumprida em todos os dias de estudo.'],
    ['semana-perfeita-20', 20, 'Sete velas', '20', 'esmeralda', 'Feche 20 semanas perfeitas no Cronograma.'],
    ['semana-perfeita-40', 40, 'Relojoeiro do reino', '40', 'lendario', 'Feche 40 semanas perfeitas no Cronograma.'],
  ]),
  ...familia('nacional', 'nacionalSeguidas', [
    ['nacional-3', 3, 'Presença confirmada', '3', 'ouro', 'Entregue no tempo 3 edições seguidas do Simulado Nacional.'],
    ['nacional-6', 6, 'Veterano nacional', '6', 'esmeralda', 'Entregue no tempo 6 edições seguidas do Simulado Nacional.'],
    ['nacional-12', 12, 'Um ano de nacionais', '12', 'lendario', 'Entregue no tempo 12 edições seguidas do Simulado Nacional.'],
  ]),
  ...familia('nacional', 'nacionalElite', [
    ['nacional-elite', 1, 'Elite nacional', '10%', 'esmeralda', `Termine um Simulado Nacional entre os 10% melhores (edição com pelo menos ${NACIONAL_MINIMO_CLASSIFICADOS} classificados).`],
  ]),
  ...familia('nacional', 'nacionalCampeao', [
    ['nacional-campeao', 1, 'Campeão nacional', '1º', 'lendario', `Termine um Simulado Nacional em 1º lugar (edição com pelo menos ${NACIONAL_MINIMO_CLASSIFICADOS} classificados).`],
  ]),
  ...familia('arena', 'arenaCampeao', [
    ['arena-campeao', 1, 'Campeão da semana', '1º', 'ouro', 'Termine uma semana em 1º lugar no ranking semanal.'],
  ]),
  ...familia('arena', 'arenaPodio', [
    ['arena-podio-4', 4, 'Dono da arena', '4', 'esmeralda', 'Termine 4 semanas seguidas no pódio (1º a 3º) do ranking semanal.'],
  ]),
  ...familia('arena', 'arenaReinado', [
    ['arena-rei', 4, 'Rei da arena', '4×1º', 'lendario', 'Termine 4 semanas seguidas em 1º lugar no ranking semanal.'],
  ]),
  ...familia('indicacao', 'indicadosAssinantes', [
    ['indicacao-1', 1, 'Padrinho', '1', 'ouro', 'Indique um amigo que assine o Ped Questões.'],
    ['indicacao-3', 3, 'Chefe da residência', '3', 'esmeralda', 'Indique 3 amigos que assinem o Ped Questões.'],
    ['indicacao-10', 10, 'Fundador do serviço', '10', 'lendario', 'Indique 10 amigos que assinem o Ped Questões.'],
  ]),
  ...familia('indicacao', 'indicados30', [
    ['indicacao-turma', 5, 'Turma completa', '5', 'esmeralda', 'Indique 5 amigos que estudem pelo menos 30 dias cada um.'],
  ]),
  ...familia('revisor', 'relatosResolvidos', [
    ['revisor-3', 3, 'Revisor de banca', '3', 'ouro', 'Relate 3 erros em questões que forem corrigidos no acervo.'],
    ['revisor-10', 10, 'Inquisidor de gabaritos', '10', 'esmeralda', 'Relate 10 erros em questões que forem corrigidos no acervo.'],
    ['revisor-25', 25, 'Guardião do acervo', '25', 'lendario', 'Relate 25 erros em questões que forem corrigidos no acervo.'],
  ]),
  ...familia('editorial', 'comentariosAvaliados', [
    ['editorial-100', 100, 'Conselho editorial', '100', 'ouro', 'Avalie os comentários de 100 questões (útil ou não, com o motivo).'],
    ['editorial-300', 300, 'Crítico implacável', '300', 'esmeralda', 'Avalie os comentários de 300 questões.'],
    ['editorial-1000', 1000, 'Escriba-mor', '1k', 'lendario', 'Avalie os comentários de 1.000 questões.'],
  ]),
  ...familia('revisoes', 'revisoes', [
    ['revisoes-250', 250, 'Revisor de plantão', '250', 'prata', 'Faça 250 revisões: responda de novo questões que você já tinha respondido.'],
    ['revisoes-1000', 1000, 'Memória treinada', '1k', 'ouro', 'Faça 1.000 revisões de questões.'],
    ['revisoes-3000', 3000, 'Arquivo vivo', '3k', 'esmeralda', 'Faça 3.000 revisões de questões.'],
    ['revisoes-8000', 8000, 'Guardião da memória', '8k', 'lendario', 'Faça 8.000 revisões de questões.'],
  ]),
  ...familia('constancia', 'constancia', [
    ['constancia-7', 7, 'Ritual da revisão', '7', 'prata', `Revise pelo menos ${REVISOES_DIA_SEQUENCIA} questões por dia (ou zere a fila de Revisar hoje), 7 dias seguidos. As folgas do seu ritmo não quebram.`],
    ['constancia-21', 21, 'Hábito forjado', '21', 'ouro', `Revise pelo menos ${REVISOES_DIA_SEQUENCIA} questões por dia (ou zere a fila), 21 dias seguidos.`],
    ['constancia-60', 60, 'Disciplina de ferro', '60', 'esmeralda', `Revise pelo menos ${REVISOES_DIA_SEQUENCIA} questões por dia (ou zere a fila), 60 dias seguidos.`],
    ['constancia-120', 120, 'Monge copista', '120', 'lendario', `Revise pelo menos ${REVISOES_DIA_SEQUENCIA} questões por dia (ou zere a fila), 120 dias seguidos.`],
  ]),
  ...familia('resgate', 'resgate', [
    ['resgate-50', 50, 'Resgate', '50', 'ouro', `Faça 50 revisões que estavam atrasadas havia ${ATRASO_RESGATE_DIAS} dias ou mais.`],
    ['resgate-200', 200, 'Batedor das atrasadas', '200', 'esmeralda', `Faça 200 revisões atrasadas havia ${ATRASO_RESGATE_DIAS} dias ou mais.`],
    ['resgate-500', 500, 'Nenhuma fica para trás', '500', 'lendario', `Faça 500 revisões atrasadas havia ${ATRASO_RESGATE_DIAS} dias ou mais.`],
  ]),
  ...familia('fcProfundezas', 'fcAndar', [
    ['fc-andar-6', 6, 'Primeira descida', 'A6', 'bronze', 'Chegue ao andar 6 numa partida do jogo dos Flashcards (andar conferido pelo servidor).'],
    ['fc-andar-12', 12, 'Diante do dragão', 'A12', 'prata', 'Chegue ao andar 12 numa partida do jogo dos Flashcards, o covil do dragão.'],
    ['fc-andar-21', 21, 'Fundo do abismo', 'A21', 'ouro', 'Chegue ao andar 21 numa partida do jogo dos Flashcards.'],
    ['fc-andar-30', 30, 'Abismo do residente', 'A30', 'esmeralda', 'Chegue ao andar 30 numa partida do jogo dos Flashcards.'],
    ['fc-andar-45', 45, 'Sem fundo', 'A45', 'lendario', 'Chegue ao andar 45 numa partida do jogo dos Flashcards.'],
  ]),
  ...familia('fcMestreRevisao', 'fcMestreRevisao', [
    ['fc-revisao-3', 3, 'Aprendiz das cartas', '3d', 'bronze', `Revise pelo menos ${FC_REVISOES_DIA} flashcards por dia, 3 dias seguidos.`],
    ['fc-revisao-7', 7, 'Leitor assíduo', '7d', 'prata', `Revise pelo menos ${FC_REVISOES_DIA} flashcards por dia, 7 dias seguidos.`],
    ['fc-revisao-14', 14, 'Mestre da revisão', '14d', 'ouro', `Revise pelo menos ${FC_REVISOES_DIA} flashcards por dia, 14 dias seguidos.`],
    ['fc-revisao-30', 30, 'Grão-mestre da revisão', '30d', 'esmeralda', `Revise pelo menos ${FC_REVISOES_DIA} flashcards por dia, 30 dias seguidos.`],
    ['fc-revisao-60', 60, 'Memória de dragão', '60d', 'lendario', `Revise pelo menos ${FC_REVISOES_DIA} flashcards por dia, 60 dias seguidos.`],
  ]),
  ...familia('fcEspecialista', 'fcEspecialista', [
    ['fc-especialista-25', 25, 'Especialista de área', '25', 'ouro', 'Domine 25 flashcards de uma mesma área, acertando em todas as voltas da revisão.'],
    ['fc-especialista-100', 100, 'Referência da área', '100', 'esmeralda', 'Domine 100 flashcards de uma mesma área.'],
    ['fc-especialista-250', 250, 'Catedrático', '250', 'lendario', 'Domine 250 flashcards de uma mesma área.'],
  ]),
  ...familia('fcBestiario', 'fcBestiario', [
    ['fc-bestiario-8', 8, 'Caçador', '8', 'prata', 'Vença 8 adversários diferentes no jogo dos Flashcards.'],
    ['fc-bestiario-20', 20, 'Domador de feras', '20', 'ouro', 'Vença 20 adversários diferentes no jogo dos Flashcards.'],
    ['fc-bestiario-43', 43, 'Bestiário completo', 'ALL', 'lendario', 'Vença todos os 43 adversários do jogo dos Flashcards.'],
  ]),
  ...familia('fcSemErrar', 'fcSemErrar', [
    ['fc-sem-errar-10', 10, 'Sem errar', '10', 'prata', 'Acerte 10 flashcards seguidos numa partida do jogo dos Flashcards.'],
    ['fc-sem-errar-25', 25, 'Lâmina afiada', '25', 'ouro', 'Acerte 25 flashcards seguidos numa partida.'],
    ['fc-sem-errar-50', 50, 'Impecável', '50', 'lendario', 'Acerte 50 flashcards seguidos numa partida.'],
  ]),
  ...familia('fcLendarios', 'fcLendarios', [
    ['fc-lendarios-50', 50, 'Caçador de lendários', '50', 'ouro', 'Acerte 50 flashcards lendários diferentes (os dos temas que mais caem na prova).'],
    ['fc-lendarios-200', 200, 'Colecionador de lendários', '200', 'esmeralda', 'Acerte 200 flashcards lendários diferentes.'],
    ['fc-lendarios-500', 500, 'Relicário lendário', '500', 'lendario', 'Acerte 500 flashcards lendários diferentes.'],
  ]),
  ...familia('fcDragoes', 'fcDragaoOssos', [
    ['fc-dragao-ossos', 1, 'Ossos ao pó', 'D', 'ouro', 'Vença o Dragão de Ossos no jogo dos Flashcards.'],
  ], true),
  ...familia('fcDragoes', 'fcDragoes', [
    ['fc-dragoes', 2, 'Matador de dragões', 'DD', 'esmeralda', 'Vença os dois dragões das profundezas: o Dragão de Ossos e o Dragão Rubro da Artrose.'],
  ], true),
  ...familia('bibMarcas', 'bibMarcas', [
    ['bib-marcas-1', 1, 'Primeiro grifo', '1', 'bronze', 'Grife com o marca-texto um trecho de um resumo da Biblioteca.'],
    ['bib-marcas-10', 10, 'Marca-texto em punho', '10', 'prata', 'Faça 10 marcações nos resumos (o marcador de página não conta).'],
    ['bib-marcas-50', 50, 'Página iluminada', '50', 'ouro', 'Faça 50 marcações nos resumos.'],
    ['bib-marcas-150', 150, 'Iluminador', '150', 'esmeralda', 'Faça 150 marcações nos resumos.'],
    ['bib-marcas-300', 300, 'Códice iluminado', '300', 'lendario', 'Faça 300 marcações nos resumos.'],
  ]),
  ...familia('bibNotas', 'bibNotas', [
    ['bib-notas-1', 1, 'Nota na margem', '1', 'bronze', 'Escreva uma nota numa marcação de um resumo.'],
    ['bib-notas-10', 10, 'Glosador', '10', 'prata', 'Escreva notas em 10 marcações dos resumos.'],
    ['bib-notas-50', 50, 'Escriba da margem', '50', 'ouro', 'Escreva notas em 50 marcações dos resumos.'],
    ['bib-notas-150', 150, 'Glosa ordinária', '150', 'esmeralda', 'Escreva notas em 150 marcações dos resumos.'],
  ]),
  ...familia('bibAbertos', 'bibAbertos', [
    ['bib-abertos-1', 1, 'Primeira página', '1', 'bronze', 'Abra o seu primeiro resumo na Biblioteca.'],
    ['bib-abertos-5', 5, 'Frequentador da biblioteca', '5', 'prata', 'Abra 5 resumos diferentes da Biblioteca.'],
    ['bib-abertos-25', 25, 'Explorador de estantes', '25', 'ouro', 'Abra 25 resumos diferentes da Biblioteca.'],
    ['bib-abertos-75', 75, 'Leitor voraz', '75', 'esmeralda', 'Abra 75 resumos diferentes da Biblioteca.'],
    ['bib-abertos-150', 150, 'Senhor das estantes', '150', 'lendario', 'Abra 150 resumos diferentes da Biblioteca.'],
  ]),
  ...familia('bibConcluidos', 'bibConcluidos', [
    ['bib-concluidos-1', 1, 'Capítulo vencido', '1', 'prata', `Leia um resumo até o fim, com pelo menos ${CONCLUIR_MINIMO_S / 60} minutos de leitura nele.`],
    ['bib-concluidos-3', 3, 'Estante em ordem', '3', 'ouro', `Leia 3 resumos diferentes até o fim, com pelo menos ${CONCLUIR_MINIMO_S / 60} minutos de leitura em cada.`],
    ['bib-concluidos-7', 7, 'Prateleira completa', '7', 'esmeralda', `Leia 7 resumos diferentes até o fim, com pelo menos ${CONCLUIR_MINIMO_S / 60} minutos de leitura em cada.`],
    ['bib-concluidos-20', 20, 'Estante do mestre', '20', 'esmeralda', `Leia 20 resumos diferentes até o fim, com pelo menos ${CONCLUIR_MINIMO_S / 60} minutos de leitura em cada.`],
    ['bib-concluidos-50', 50, 'Torre dos tomos', '50', 'lendario', 'Leia 50 resumos diferentes até o fim.'],
    ['bib-concluidos-120', 120, 'Biblioteca de Alexandria', '120', 'mitico', 'Leia 120 resumos diferentes até o fim.'],
  ]),
  ...familia('bibTempo', 'bibMinutos', [
    ['bib-tempo-30', 30, 'Meia hora de estudo', '30m', 'bronze', 'Leia os resumos por 30 minutos. Só conta o tempo com o leitor aberto e você lendo.'],
    ['bib-tempo-120', 120, 'Tarde na biblioteca', '2h', 'prata', 'Leia os resumos por 2 horas, somando todas as leituras.'],
    ['bib-tempo-600', 600, 'Rato de biblioteca', '10h', 'ouro', 'Leia os resumos por 10 horas, somando todas as leituras.'],
    ['bib-tempo-1500', 1500, 'Monge do scriptorium', '25h', 'esmeralda', 'Leia os resumos por 25 horas, somando todas as leituras.'],
    ['bib-tempo-3000', 3000, 'Guardião dos tomos', '50h', 'lendario', 'Leia os resumos por 50 horas, somando todas as leituras.'],
  ]),
  ...familia('bibDias', 'bibDias', [
    ['bib-dias-3', 3, 'Visita marcada', '3', 'bronze', 'Leia resumos em 3 dias diferentes, com pelo menos 1 minuto de leitura em cada.'],
    ['bib-dias-7', 7, 'Semana de leitura', '7', 'prata', 'Leia resumos em 7 dias diferentes, com pelo menos 1 minuto de leitura em cada.'],
    ['bib-dias-15', 15, 'Leitor de cabeceira', '15', 'ouro', 'Leia resumos em 15 dias diferentes.'],
    ['bib-dias-30', 30, 'Mês na biblioteca', '30', 'esmeralda', 'Leia resumos em 30 dias diferentes.'],
    ['bib-dias-60', 60, 'Morador da biblioteca', '60', 'lendario', 'Leia resumos em 60 dias diferentes.'],
  ]),
  // Vídeos (01/12/2026): capítulo "visto" é assistido até 90%, tocando (pular pelo trilho não conta).
  ...familia('vidCapitulos', 'vidCapitulos', [
    ['vid-capitulos-1', 1, 'Primeiro capítulo', '1', 'bronze', 'Assista a um capítulo de um vídeo até o fim.'],
    ['vid-capitulos-10', 10, 'Sessão de cinema', '10', 'prata', 'Assista a 10 capítulos dos vídeos até o fim.'],
    ['vid-capitulos-30', 30, 'Maratonista', '30', 'ouro', 'Assista a 30 capítulos dos vídeos até o fim.'],
    ['vid-capitulos-60', 60, 'Cinéfilo da ortopedia', '60', 'esmeralda', 'Assista a 60 capítulos dos vídeos até o fim.'],
  ]),
  ...familia('vidCompletos', 'vidCompletos', [
    ['vid-completos-1', 1, 'Do começo ao fim', '1', 'prata', 'Assista a todos os capítulos de um vídeo.'],
    ['vid-completos-3', 3, 'Trilogia', '3', 'ouro', 'Assista a todos os capítulos de 3 vídeos.'],
    ['vid-completos-10', 10, 'Temporada completa', '10', 'lendario', 'Assista a todos os capítulos de 10 vídeos.'],
  ]),
  ...familia('secretas', 'vidCoruja', [
    ['secreta-pipoca-madrugada', 1, 'Pipoca da madrugada', 'pop', 'ouro', 'Assista a um capítulo de vídeo entre meia-noite e 5 da manhã.'],
  ], true),
  ...familia('secretas', 'bibCoruja', [
    ['secreta-coruja-biblioteca', 1, 'Coruja da biblioteca', '0h', 'ouro', 'Abra um resumo da Biblioteca entre meia-noite e 5 da manhã.'],
  ], true),
  ...familia('secretas', 'revisoesNumDia', [
    ['secreta-muralha', 100, 'Muralha derrubada', '100', 'esmeralda', 'Faça 100 revisões de questões num mesmo dia.'],
  ], true),
  ...familia('secretas', 'chuteMestre', [
    ['secreta-chute', 5, 'Chute de mestre', 'gol', 'esmeralda', 'Acerte 5 chutes seguidos (questões marcadas como chute).'],
  ], true),
  ...familia('secretas', 'triade', [
    ['secreta-triade', 3, 'Tríade terrível', 'III', 'lendario', `Gabarite 3 sessões de pelo menos ${TRIADE_QUESTOES} questões no mesmo dia.`],
  ], true),
  ...familia('secretas', 'vespera', [
    ['secreta-vespera', 1, 'Véspera', 'D-1', 'esmeralda', `Na véspera da prova teórica do TEOT, conclua uma sessão de ${VESPERA_QUESTOES} questões com ${VESPERA_ACERTO * 100}% de acerto.`],
  ], true),
  ...familia('secretas', 'maoDeOuro', [
    ['secreta-mao-de-ouro', 30, 'Mãos de ouro', 'M', 'esmeralda', `Acerte ${MAO_SEGUIDOS} questões de mão e punho seguidas, sem errar nenhuma no meio.`],
  ], true),
  ...familia('secretas', 'wolff', [
    ['secreta-wolff', 6, 'Lei de Wolff', 'W', 'esmeralda', `Estude 6 semanas seguidas, cada uma com mais questões que a anterior, começando com pelo menos ${WOLFF_PRIMEIRA_SEMANA}.`],
  ], true),
  ...familia('secretas', 'madrugador', [
    ['secreta-madrugador', 10, 'Galo do plantão', '6h', 'prata', 'Responda 10 questões entre 5 e 7 da manhã.'],
  ], true),
  ...familia('secretas', 'sextou', [
    ['secreta-sextou', 20, 'Sextou no plantão', 'sex', 'ouro', 'Responda 20 questões numa sexta-feira depois das 20h.'],
  ], true),
  ...familia('secretas', 'madrugada', [
    ['secreta-madrugada', 1, 'Coruja de plantão', '3h', 'ouro', 'Responda uma questão entre meia-noite e 5 da manhã.'],
  ], true),
  ...familia('secretas', 'fimDeSemana', [
    ['secreta-fim-de-semana', 100, 'Sem folga no fim de semana', 'S/D', 'ouro', 'Responda 100 questões em sábados e domingos.'],
  ], true),
  ...familia('secretas', 'tresQuatorze', [
    ['secreta-3h14', 1, 'Plantão das 3h14', '3:14', 'ouro', 'Responda uma questão exatamente às 3h14 da madrugada.'],
  ], true),
  ...familia('secretas', 'noitesInsones', [
    ['secreta-insone', 10, 'Coruja veterana', 'zz', 'esmeralda', 'Estude de madrugada (entre meia-noite e 5h) em 10 noites diferentes.'],
  ], true),
  ...familia('secretas', 'virada', [
    ['secreta-virada', 1, 'Virada de jogo', '↺', 'esmeralda', 'Depois de errar 5 seguidas, acerte as 10 seguintes.'],
  ], true),
  ...familia('secretas', 'natal', [
    ['secreta-natal', 1, 'Plantão de Natal', '25', 'ouro', 'Estude no dia de Natal.'],
  ], true),
  ...familia('secretas', 'anoNovo', [
    ['secreta-ano-novo', 1, 'Ano novo, mesma meta', '1/1', 'ouro', 'Estude no primeiro dia do ano.'],
  ], true),
]

/** Compatibilidade: as duas listas originais, agora com identificador. */
export const CONQUISTAS: readonly Conquista[] = EMBLEMAS.filter((e) => e.familia === 'questoes')
export const CONQUISTAS_SEQUENCIA: readonly Conquista[] = EMBLEMAS.filter((e) => e.familia === 'sequencia')

export const VITRINE_MAXIMO = 3
/** A sequência aparece sozinha ao lado do nome (a fogueira); não entra na vitrine. */
export const podeIrParaVitrine = (e: Emblema) => e.familia !== 'sequencia'
export const emblemaPorId = (id: string): Emblema | undefined => EMBLEMAS.find((e) => e.id === id)

/** O emblema mais alto já alcançado, ou null se ainda não bateu o primeiro. */
export function conquistaAtual(total: number, lista: readonly Conquista[] = CONQUISTAS): Conquista | null {
  let atual: Conquista | null = null
  for (const c of lista) if (total >= c.minimo) atual = c
  return atual
}

/** O próximo emblema ainda não alcançado, para mostrar "faltam N". */
export function proximaConquista(total: number, lista: readonly Conquista[] = CONQUISTAS): Conquista | null {
  return lista.find((c) => total < c.minimo) ?? null
}

export interface Metricas {
  questoes: number
  sequencia: number
  dias: number
  acertos: number
  dominadas: number
  temas: number
  sessoes: number
  maratona: number
  precisao: number
  redencao: number
  gabarito: number
  madrugada: number
  fimDeSemana: number
  sessaoLonga: number
  favoritas: number
  notas: number
  madrugador: number
  sextou: number
  tresQuatorze: number
  noitesInsones: number
  virada: number
  natal: number
  anoNovo: number
  pseudartrose: number
  imagem: number
  /** Maior sequência de acertos com certeza (qualquer erro zera; dúvida e chute não somam). */
  certeza: number
  provasVencidas: number
  assuntos: number
  /** Mais acertos dentro de uma janela de 60 minutos. */
  horaDeOuro: number
  chuteMestre: number
  triade: number
  vespera: number
  wolff: number
  calibrado: number
  contraCorrente: number
  completo: number
  notaDeCorte: number
  curva: number
  runSemDano: number
  semMorrer: number
  chefeTeot: number
  newGamePlus: number
  platina: number
  pontual: number
  filaZerada: number
  cronograma: number
  cronogramaCompleto: number
  nacionalSeguidas: number
  nacionalElite: number
  nacionalCampeao: number
  arenaCampeao: number
  arenaPodio: number
  arenaReinado: number
  indicadosAssinantes: number
  indicados30: number
  relatosResolvidos: number
  comentariosAvaliados: number
  /** Revisões feitas (respostas a questões já respondidas antes). */
  revisoes: number
  /** Maior sequência de dias revisando (src/estado/metasRevisao.ts). */
  constancia: number
  /** Revisões feitas com atraso de ATRASO_RESGATE_DIAS ou mais. */
  resgate: number
  /** Mais revisões num mesmo dia. */
  revisoesNumDia: number
  fcAndar: number
  fcMestreRevisao: number
  fcEspecialista: number
  fcBestiario: number
  fcDragaoOssos: number
  fcDragoes: number
  fcSemErrar: number
  fcLendarios: number
  bibMarcas: number
  bibNotas: number
  bibAbertos: number
  bibConcluidos: number
  bibMinutos: number
  bibDias: number
  bibCoruja: number
  vidCapitulos: number
  vidCompletos: number
  vidCoruja: number
  /** Maior sequência de dias (a fogueira) já feita: não se perde quando a fogueira apaga. */
  fogueiraRecorde: number
  /** Maior sequência de dias com LABAREDA_QUESTOES questões ou mais. */
  labareda: number
  /** Questões diferentes de cirurgia da mão (grupo de prova "mao"). */
  mao: number
  /** Acertos nas questões dos Ped Questões Simulados da mão. */
  simuladosMao: number
  /** Acertos nas questões do TEOT. */
  teot: number
  /** Questões diferentes das provas regionais (PROVAS_REGIONAIS). */
  bancas: number
  /** Dias com a meta do Cronograma cumprida (servidor). */
  cronogramaDias: number
  /** Semanas encerradas com a meta cumprida em todos os dias de estudo (servidor). */
  semanaPerfeita: number
  /** Respondeu todas as questões válidas do acervo. */
  zerou: number
  /** Secreta: maior sequência de acertos no tema mão e punho. */
  maoDeOuro: number
  /** Emblemas já conquistados e travados no servidor: não se perdem. */
  travadas?: ReadonlySet<string>
  /** Porcentagem de acerto na primeira tentativa (0 enquanto houver menos de APROVEITAMENTO_MINIMO questões). */
  aproveitamento: number
  /** Marcador das conquistas por tema: o valor real vem de porTema. */
  acertosTema: number
  porTema: Record<string, number>
  /** Maior sequência de acertos dentro de cada tema. */
  seguidosTema: Record<string, number>
  /** Marcador dos especialistas: o valor real vem de porProva. */
  provaGrupo: number
  porProva: Partial<Record<GrupoProva, number>>
}

type MetricaNumerica = Exclude<keyof Metricas, 'porTema' | 'seguidosTema' | 'porProva' | 'travadas'>

interface SessaoConcluida {
  respondidas: number
  acertos: number
  concluidaEm?: number
  total?: number
  /** Limite de tempo do simulado, em segundos (sessões antigas não têm). */
  limite?: number | null
  provas?: string[]
  anos?: number[]
}
/** O que os emblemas precisam saber de cada questão, vindo do índice do acervo. */
export interface DadosAcervo {
  imagem: ReadonlySet<string>
  subtemas: ReadonlyMap<string, readonly number[]>
  /** Prova vencível ("TEOT 2024") de cada questão; anuladas e cópias ficam de fora. */
  prova: ReadonlyMap<string, string>
  totalProva: ReadonlyMap<string, number>
  /** Questões de cada tema (sem anuladas e cópias), para o New Game+. */
  totalTema?: ReadonlyMap<string, number>
  anuladas?: ReadonlySet<string>
  /** Questões válidas (sem anuladas e cópias), para o "Zerou". */
  validas?: ReadonlySet<string>
  /** Questões dos Ped Questões Simulados da mão. */
  simuladoMao?: ReadonlySet<string>
  /** Questões do TEOT. */
  teot?: ReadonlySet<string>
  /** Questões das provas regionais. */
  regionais?: ReadonlySet<string>
}
export interface Extras {
  favoritas?: number
  notas?: number
  /** Grupos de prova de cada questão, vindos do índice do acervo. */
  grupos?: ReadonlyMap<string, readonly GrupoProva[]>
  acervo?: DadosAcervo
  servidor?: FeitosServidor | null
  /** Dias extras do plano do Cronograma (folgas trocadas por estudo); null enquanto não lidos. */
  diasExtras?: readonly string[] | null
  /** Dias de folga do ritmo de revisão (não quebram a constância). */
  folgasRevisao?: readonly number[]
  /** Métricas dos Flashcards (src/flashcards/conquistas.ts). */
  flashcards?: MetricasFlashcards | null
  /** Métricas da Biblioteca de Resumos (src/biblioteca/conquistas.ts). */
  biblioteca?: MetricasBiblioteca | null
  /** Métricas dos Vídeos (src/videoaulas/conquistas.ts). */
  videos?: MetricasVideos | null
}

const HORA = 60 * 60 * 1000
const DIA = 86400000
/** "AAAA-MM-DD" → número do dia (só a data do calendário, sem fuso). */
function numeroDia(chave: string) {
  const [a, m, d] = chave.split('-').map(Number)
  return Math.round(Date.UTC(a, m - 1, d) / DIA)
}
const diaDaSemana = (numero: number) => new Date(numero * DIA).getUTCDay()
/** Maior sequência de dias seguidos; os dias em `pular` (folgas) não quebram nem somam. */
function maiorSequencia(dias: readonly string[], pular: readonly number[] = []): number {
  const numeros = [...new Set(dias.map(numeroDia))].sort((a, b) => a - b)
  let maior = 0, atual = 0, anterior = NaN
  for (const d of numeros) {
    let seguido = atual > 0
    for (let x = anterior + 1; seguido && x < d; x++) if (!pular.includes(diaDaSemana(x))) seguido = false
    atual = seguido ? atual + 1 : 1
    maior = Math.max(maior, atual)
    anterior = d
  }
  return maior
}
/** Maior sequência de itens seguidos (em ordem) que cumprem a condição. */
function maiorSeguidos<T>(lista: readonly T[], ok: (x: T) => boolean): number {
  let maior = 0, atual = 0
  for (const x of lista) { atual = ok(x) ? atual + 1 : 0; maior = Math.max(maior, atual) }
  return maior
}

/** Métricas que vêm do servidor (RPC meus_feitos); zero enquanto não houver dados. */
function metricasDoServidor(f: FeitosServidor | null | undefined, hoje: string, diasExtras: readonly string[] | null | undefined) {
  const zero = { pontual: 0, filaZerada: 0, cronograma: 0, cronogramaCompleto: 0, nacionalSeguidas: 0, nacionalElite: 0, nacionalCampeao: 0,
    arenaCampeao: 0, arenaPodio: 0, arenaReinado: 0, indicadosAssinantes: 0, indicados30: 0, relatosResolvidos: 0, comentariosAvaliados: 0, contraCorrente: 0,
    cronogramaDias: 0, semanaPerfeita: 0 }
  if (!f) return zero
  const folgas = f.plano?.folgas ?? []
  const metas = f.dias?.meta_cronograma ?? []
  let cronogramaCompleto = 0
  if (f.plano && f.plano.data_prova <= hoje) {
    // O dia em que o plano foi criado em São Paulo, como o cronograma conta
    // (src/util/dia.ts). Com slice(0, 10) era o dia em UTC: plano criado às 22h de
    // Brasília exigia um dia a mais para "Do início ao fim".
    const inicio = numeroDia(chaveDia(new Date(f.plano.criado_em).getTime())), fim = numeroDia(f.plano.data_prova) - diasRetaFinal(f.plano.criado_em, f.plano.data_prova)
    const feitos = new Set(metas.map(numeroDia))
    let tudo = fim > inicio
    for (let d = inicio; tudo && d < fim; d++) if (!folgas.includes(diaDaSemana(d)) && !feitos.has(d)) tudo = false
    cronogramaCompleto = tudo ? 1 : 0
  }
  const participou = new Map((f.simulado_participacoes ?? []).map((p) => [p.edicao, p]))
  const contam = (f.simulado_participacoes ?? []).filter((p) => p.classificados >= NACIONAL_MINIMO_CLASSIFICADOS)
  // Semana do ranking: a última posição registrada de cada semana já encerrada (segunda a domingo).
  const semanaDe = (dia: string) => Math.floor((numeroDia(dia) + 3) / 7)
  const semanaAtual = semanaDe(hoje)
  const finais = new Map<number, { dia: string; posicao: number }>()
  for (const r of f.ranking_semana ?? []) {
    const s = semanaDe(r.dia)
    if (s < semanaAtual && (!finais.has(s) || finais.get(s)!.dia < r.dia)) finais.set(s, r)
  }
  const semanas = [...finais.keys()].sort((a, b) => a - b)
  const seguidas = (ok: (posicao: number) => boolean) => {
    let maior = 0, atual = 0, anterior = NaN
    for (const s of semanas) {
      atual = ok(finais.get(s)!.posicao) ? (s === anterior + 1 ? atual + 1 : 1) : 0
      maior = Math.max(maior, atual)
      anterior = s
    }
    return maior
  }
  return {
    pontual: maiorSequencia(f.dias?.questao_do_dia ?? []),
    filaZerada: maiorSequencia(f.dias?.fila_zerada ?? []),
    cronograma: maiorSequencia(metas, folgas),
    cronogramaDias: new Set(metas).size,
    // Sem os dias extras do plano (ainda não lidos), não se sabe quais folgas viraram estudo: espera.
    semanaPerfeita: diasExtras ? semanasPerfeitas(metas, folgas, hoje, diasExtras) : 0,
    cronogramaCompleto,
    nacionalSeguidas: maiorSeguidos(f.simulado_edicoes ?? [], (e) => participou.has(e)),
    nacionalElite: contam.some((p) => p.posicao <= Math.max(1, Math.floor(p.classificados / 10))) ? 1 : 0,
    nacionalCampeao: contam.some((p) => p.posicao === 1) ? 1 : 0,
    arenaCampeao: seguidas((p) => p === 1) ? 1 : 0,
    arenaPodio: seguidas((p) => p <= 3),
    arenaReinado: seguidas((p) => p === 1),
    indicadosAssinantes: Number(f.indicados_assinantes) || 0,
    indicados30: Number(f.indicados_30_dias) || 0,
    relatosResolvidos: Number(f.relatos_resolvidos) || 0,
    comentariosAvaliados: Number(f.comentarios_avaliados) || 0,
    contraCorrente: Number(f.contra_corrente) || 0,
  }
}
/**
 * Semanas perfeitas do Cronograma: semanas já encerradas (segunda a domingo) em que todos os
 * dias que não são folga do plano tiveram a meta cumprida. A semana corrente ainda não conta.
 */
export function semanasPerfeitas(metas: readonly string[], folgas: readonly number[], hoje: string, diasExtras: readonly string[] = []): number {
  const feitos = new Set(metas.map(numeroDia))
  // Folga trocada por dia de estudo (plano.opcoes.diasExtras) volta a exigir a meta, como no Cronograma.
  const extras = new Set(diasExtras.map(numeroDia))
  const semanaAtual = Math.floor((numeroDia(hoje) + 3) / 7)
  const semanas = new Set([...feitos].map((d) => Math.floor((d + 3) / 7)))
  let perfeitas = 0
  for (const s of semanas) {
    if (s >= semanaAtual) continue
    let ok = true
    for (let d = s * 7 - 3; ok && d < s * 7 + 4; d++) if ((!folgas.includes(diaDaSemana(d)) || extras.has(d)) && !feitos.has(d)) ok = false
    if (ok) perfeitas++
  }
  return perfeitas
}
/** Semana (segunda a domingo) dos dias de São Paulo, contada desde 1970. */
function semanaDe(em: number) {
  return Math.floor((numeroDoDia(chaveDia(em)) + 3) / 7)
}
function vesperaDe(prova: string) {
  return somarDias(prova.slice(0, 10), -1)
}

/** Acertou na primeira vez? Sem erros, sim; com erros, só se o histórico guardado começa na primeira tentativa. */
function acertouDePrimeira(registro: Partial<RegistroQuestao>): boolean | null {
  if (registro.c === null || registro.c === undefined) return null
  if ((registro.erros ?? 0) === 0) return registro.c === true
  const historico = registro.historico ?? []
  if (historico.length && historico.length >= (registro.tentativas ?? Infinity)) return historico[0].correta === true
  return false
}

/**
 * Lê as métricas das respostas e das sessões. Os eventos por dia vêm do
 * histórico curto de cada questão (as respostas mais recentes) ou, nos
 * registros antigos, da data da última resposta; por isso dias, maratona e
 * acertos seguidos são estimativas que só crescem com o uso.
 */
export function calcularMetricas(respondidas: Record<string, Partial<RegistroQuestao>>, sessoes: readonly SessaoConcluida[] = [], extras: Extras = {}, agora = Date.now()): Metricas {
  const temas = new Set<string>()
  const porDia = new Map<string, number>()
  const eventos: Array<{ em: number; correta: boolean | null; tema: string; confianca?: string }> = []
  const acervo = extras.acervo
  let pseudartrose = 0, imagem = 0, simuladosMao = 0, teot = 0, bancas = 0, validas = 0
  const porAssunto = new Map<number, { r: number; c: number }>()
  const porProvaAno = new Map<string, number>()
  const primeirasTema = new Map<string, { n: number; c: number }>()
  const primeirasNoTempo: Array<{ em: number; certa: boolean }> = []
  const dominadasTema = new Map<string, number>()
  const porProva: Partial<Record<GrupoProva, number>> = {}
  const noites = new Set<string>()
  let tresQuatorze = 0, natal = 0, anoNovo = 0, primeiras = 0, primeirasCertas = 0
  let acertos = 0, dominadasTotal = 0, redencao = 0, madrugada = 0, fimDeSemana = 0, madrugador = 0
  const porTema: Record<string, number> = {}
  const sextaNoite = new Map<string, number>()
  for (const [id, registro] of Object.entries(respondidas)) {
    const tema = id.replace(/-\d+$/, '')
    temas.add(tema)
    if (registro.c === true) { acertos++; porTema[tema] = (porTema[tema] ?? 0) + 1 }
    if (dominada(registro)) dominadasTotal++
    for (const g of extras.grupos?.get(id) ?? []) porProva[g] = (porProva[g] ?? 0) + 1
    const primeira = acertouDePrimeira(registro)
    if (primeira !== null) {
      primeiras++
      if (primeira) primeirasCertas++
      const t = primeirasTema.get(tema) ?? { n: 0, c: 0 }
      t.n++
      if (primeira) t.c++
      primeirasTema.set(tema, t)
      const em = registro.historico?.[0]?.em ?? registro.q
      if (em) primeirasNoTempo.push({ em, certa: primeira })
    }
    if (dominada(registro) && !acervo?.anuladas?.has(id)) dominadasTema.set(tema, (dominadasTema.get(tema) ?? 0) + 1)
    if (registro.c === true && ((registro.erros ?? 0) > 0 || registro.historico?.some((e) => e.correta === false))) redencao++
    if ((registro.erros ?? 0) >= PSEUDARTROSE_ERROS && dominada(registro)) pseudartrose++
    if (acervo && registro.c !== null && registro.c !== undefined) {
      if (registro.c === true && acervo.imagem.has(id)) imagem++
      if (registro.c === true && acervo.simuladoMao?.has(id)) simuladosMao++
      if (registro.c === true && acervo.teot?.has(id)) teot++
      for (const s of acervo.subtemas.get(id) ?? []) {
        const a = porAssunto.get(s) ?? { r: 0, c: 0 }
        a.r++
        if (registro.c === true) a.c++
        porAssunto.set(s, a)
      }
      const prova = acervo.prova.get(id)
      if (prova && registro.c === true) porProvaAno.set(prova, (porProvaAno.get(prova) ?? 0) + 1)
      if (prova) porProvaAno.set(`${prova}#r`, (porProvaAno.get(`${prova}#r`) ?? 0) + 1)
    }
    // Respondida conta mesmo sem gabarito (c: null): o "Zerou" e as provas regionais medem questões, não acertos.
    if (acervo?.regionais?.has(id)) bancas++
    if (acervo?.validas?.has(id)) validas++
    const lista = registro.historico?.length ? registro.historico : registro.q ? [{ em: registro.q, correta: registro.c ?? null, confianca: registro.confianca }] : []
    for (const evento of lista) {
      eventos.push({ em: evento.em, correta: evento.correta, tema, confianca: evento.confianca })
      const chave = chaveDia(evento.em)
      porDia.set(chave, (porDia.get(chave) ?? 0) + 1)
      const data = new Date(evento.em)
      if (data.getHours() < 5) { madrugada++; noites.add(chave) }
      if (data.getHours() === 3 && data.getMinutes() === 14) tresQuatorze++
      if (data.getMonth() === 11 && data.getDate() === 25) natal++
      if (data.getMonth() === 0 && data.getDate() === 1) anoNovo++
      if (data.getHours() >= 5 && data.getHours() < 7) madrugador++
      if (data.getDay() === 5 && data.getHours() >= 20) { const c = chaveDia(evento.em); sextaNoite.set(c, (sextaNoite.get(c) ?? 0) + 1) }
      if (data.getDay() === 0 || data.getDay() === 6) fimDeSemana++
    }
  }
  eventos.sort((a, b) => a.em - b.em)
  let precisao = 0, seguidos = 0, errosSeguidos = 0, aposErros = -1, virada = 0
  let certeza = 0, certezaAtual = 0, chuteMestre = 0, chuteAtual = 0
  for (const evento of eventos) {
    if (evento.correta === null) continue
    // Certeza: só acerto marcado com certeza soma; qualquer erro zera; acerto com dúvida ou chute não soma nem zera.
    if (!evento.correta) certezaAtual = 0
    else if ((evento.confianca ?? 'seguro') === 'seguro') certeza = Math.max(certeza, ++certezaAtual)
    if (evento.confianca === 'chute') chuteMestre = Math.max(chuteMestre, chuteAtual = evento.correta ? chuteAtual + 1 : 0)
  }
  // Hora de ouro: janela deslizante de 60 minutos sobre os acertos.
  const certos = eventos.filter((e) => e.correta === true).map((e) => e.em)
  let horaDeOuro = 0
  for (let i = 0, j = 0; j < certos.length; j++) {
    while (certos[j] - certos[i] >= HORA) i++
    horaDeOuro = Math.max(horaDeOuro, j - i + 1)
  }
  // Lei de Wolff: semanas consecutivas, cada uma com mais questões que a anterior.
  const porSemana = new Map<number, number>()
  for (const e of eventos) porSemana.set(semanaDe(e.em), (porSemana.get(semanaDe(e.em)) ?? 0) + 1)
  let wolff = 0, escada = 0, semanaAnterior = NaN, volumeAnterior = 0
  for (const semana of [...porSemana.keys()].sort((a, b) => a - b)) {
    const volume = porSemana.get(semana)!
    if (escada && semana === semanaAnterior + 1 && volume > volumeAnterior) escada++
    else escada = volume >= WOLFF_PRIMEIRA_SEMANA ? 1 : 0
    wolff = Math.max(wolff, escada)
    semanaAnterior = semana
    volumeAnterior = volume
  }
  // Calibragem: acerto entre as respostas com certeza (o padrão da tela é "tenho certeza").
  let comCerteza = 0, certasComCerteza = 0
  for (const e of eventos) if (e.correta !== null && (e.confianca ?? 'seguro') === 'seguro') { comCerteza++; if (e.correta) certasComCerteza++ }
  // Run sem dano: dias seguidos com a meta diária e 70% de acerto.
  const diaStats = new Map<string, { n: number; c: number }>()
  for (const e of eventos) {
    if (e.correta === null) continue
    const k = chaveDia(e.em), d = diaStats.get(k) ?? { n: 0, c: 0 }
    d.n++
    if (e.correta) d.c++
    diaStats.set(k, d)
  }
  const labareda = maiorSequencia([...porDia].filter(([, q]) => q >= LABAREDA_QUESTOES).map(([k]) => k))
  const runSemDano = maiorSequencia([...diaStats].filter(([, d]) => d.n >= META_STREAK_DIARIA && d.c >= RUN_ACERTO * d.n).map(([k]) => k))
  // Curva de aprendizado: primeiras e últimas questões respondidas pela primeira vez.
  primeirasNoTempo.sort((a, b) => a.em - b.em)
  let curva = 0
  if (primeirasNoTempo.length >= 2 * CURVA_JANELA) {
    const pct = (l: typeof primeirasNoTempo) => (100 * l.filter((x) => x.certa).length) / l.length
    curva = Math.max(0, Math.floor(pct(primeirasNoTempo.slice(-CURVA_JANELA)) - pct(primeirasNoTempo.slice(0, CURVA_JANELA))))
  }
  let completo = 0
  for (const t of primeirasTema.values()) if (t.n >= COMPLETO_MINIMO && t.c >= COMPLETO_ACERTO * t.n) completo++
  let newGamePlus = 0
  for (const [tema, total] of acervo?.totalTema ?? []) if (total > 0 && (dominadasTema.get(tema) ?? 0) >= total) newGamePlus++
  const notaDeCorte = sessoes.filter((s) => s.respondidas >= CORTE_QUESTOES && s.acertos >= CORTE_ACERTO * s.respondidas).length
  const semMorrer = sessoes.some((s) => s.limite && (s.total ?? s.respondidas) >= SEM_MORRER_QUESTOES
    && s.acertos >= SEM_MORRER_ACERTO * (s.total ?? s.respondidas)) ? 1 : 0
  const chefeTeot = sessoes.some((s) => {
    if (!s.limite || s.provas?.length !== 1 || s.provas[0] !== 'TEOT' || s.anos?.length !== 1) return false
    const total = acervo?.totalProva.get(`TEOT ${s.anos[0]}`) ?? Infinity
    const n = s.total ?? s.respondidas
    return n >= total && s.limite <= CHEFE_SEGUNDOS_POR_QUESTAO * n && s.acertos >= CHEFE_TEOT_ACERTO * n
  }) ? 1 : 0
  let assuntos = 0
  for (const a of porAssunto.values()) if (a.r >= ASSUNTO_MINIMO && a.c >= ASSUNTO_ACERTO * a.r) assuntos++
  let provasVencidas = 0
  for (const [prova, total] of acervo?.totalProva ?? []) {
    if ((porProvaAno.get(`${prova}#r`) ?? 0) >= total && (porProvaAno.get(prova) ?? 0) >= PROVA_ACERTO * total) provasVencidas++
  }
  const perfeitasPorDia = new Map<string, number>()
  for (const s of sessoes) {
    if (s.concluidaEm && s.respondidas >= TRIADE_QUESTOES && s.acertos === s.respondidas) {
      const dia = chaveDia(s.concluidaEm)
      perfeitasPorDia.set(dia, (perfeitasPorDia.get(dia) ?? 0) + 1)
    }
  }
  const vesperas = new Set(DATAS_PROVA.map(vesperaDe))
  const vespera = sessoes.some((s) => s.concluidaEm && vesperas.has(chaveDia(s.concluidaEm))
    && s.respondidas >= VESPERA_QUESTOES && s.acertos >= VESPERA_ACERTO * s.respondidas) ? 1 : 0
  const seguidosTema: Record<string, number> = {}
  const atualTema: Record<string, number> = {}
  for (const evento of eventos) {
    if (evento.correta === true) {
      precisao = Math.max(precisao, ++seguidos)
      atualTema[evento.tema] = (atualTema[evento.tema] ?? 0) + 1
      seguidosTema[evento.tema] = Math.max(seguidosTema[evento.tema] ?? 0, atualTema[evento.tema])
      // Virada: 5 erros seguidos e, logo depois, 10 acertos seguidos.
      if (aposErros >= 0 && ++aposErros >= 10) { virada = 1; aposErros = -1 }
      errosSeguidos = 0
    } else if (evento.correta === false) {
      seguidos = 0
      atualTema[evento.tema] = 0
      aposErros = -1
      if (++errosSeguidos >= 5) aposErros = 0
    }
  }
  const revisao = resumoRevisoes(respondidas)
  const fogueira = calcularStreak(respondidas, agora)
  return {
    revisoes: revisao.total,
    constancia: sequenciaRevisao(revisao.porDia, { diasZerados: extras.servidor?.dias?.fila_zerada ?? [], folgas: extras.folgasRevisao ?? [] }, agora).maior,
    resgate: revisao.resgatadas,
    revisoesNumDia: revisao.maiorDia,
    ...METRICAS_FLASHCARDS_VAZIAS,
    ...extras.flashcards,
    ...METRICAS_BIBLIOTECA_VAZIAS,
    ...extras.biblioteca,
    ...METRICAS_VIDEOS_VAZIAS,
    ...extras.videos,
    questoes: Object.keys(respondidas).length,
    // A sequência vale enquanto está viva: perdeu, o emblema some e recomeça do zero.
    sequencia: fogueira.atual,
    // O recorde fica: é a maior fogueira já acesa.
    fogueiraRecorde: fogueira.recorde,
    labareda,
    mao: porProva.mao ?? 0,
    simuladosMao,
    teot,
    bancas,
    zerou: acervo?.validas?.size && validas >= acervo.validas.size ? 1 : 0,
    maoDeOuro: seguidosTema.mao ?? 0,
    dias: porDia.size,
    acertos,
    dominadas: dominadasTotal,
    temas: temas.size,
    sessoes: sessoes.length,
    maratona: Math.max(0, ...porDia.values()),
    precisao,
    redencao,
    gabarito: sessoes.filter((s) => s.respondidas >= 10 && s.acertos === s.respondidas).length,
    madrugada,
    fimDeSemana,
    sessaoLonga: Math.max(0, ...sessoes.map((s) => s.respondidas)),
    favoritas: extras.favoritas ?? 0,
    notas: extras.notas ?? 0,
    madrugador,
    sextou: Math.max(0, ...sextaNoite.values()),
    tresQuatorze,
    noitesInsones: noites.size,
    virada,
    natal,
    anoNovo,
    aproveitamento: primeiras >= APROVEITAMENTO_MINIMO ? Math.floor((100 * primeirasCertas) / primeiras) : 0,
    pseudartrose,
    imagem,
    certeza,
    provasVencidas,
    assuntos,
    horaDeOuro,
    chuteMestre,
    triade: Math.max(0, ...perfeitasPorDia.values()),
    vespera,
    wolff,
    calibrado: comCerteza >= CALIBRADO_MINIMO ? Math.floor((100 * certasComCerteza) / comCerteza) : 0,
    completo,
    notaDeCorte,
    curva,
    runSemDano,
    semMorrer,
    chefeTeot,
    newGamePlus,
    platina: 0,
    ...metricasDoServidor(extras.servidor, chaveDia(agora), extras.diasExtras),
    acertosTema: 0,
    porTema,
    seguidosTema,
    provaGrupo: 0,
    porProva,
  }
}

/** Valor atual da métrica de um emblema; os de tema leem o acerto daquele tema. */
export function valorDe(emblema: Emblema, metricas: Metricas): number {
  if (emblema.familia === 'mestre') {
    const tema = emblema.id.replace(/^mestre-/, '')
    const acertos = metricas.porTema[tema] ?? 0
    // Sem os acertos seguidos no tema, o progresso para logo antes da meta.
    return (metricas.seguidosTema?.[tema] ?? 0) >= MESTRE_SEGUIDOS ? acertos : Math.min(acertos, emblema.minimo - 1)
  }
  if (emblema.familia === 'especialista') return metricas.porProva?.[emblema.id.replace(/^especialista-/, '') as GrupoProva] ?? 0
  return metricas[emblema.metrica]
}

export const desbloqueado = (emblema: Emblema, metricas: Metricas): boolean =>
  (emblema.familia !== 'sequencia' && !!metricas.travadas?.has(emblema.id)) || valorDe(emblema, metricas) >= emblema.minimo

/** Entra na Platina: tudo o que não é secreto nem mítico, menos a sequência (que pode se perder) e a própria Platina. */
const contaParaPlatina = (e: Emblema) => !e.secreta && e.nivel !== 'mitico' && e.familia !== 'sequencia' && !ehFamiliaFlashcards(e.familia) && !ehFamiliaBiblioteca(e.familia) && !ehFamiliaVideos(e.familia) && e.id !== 'chefe-platina'
/** Famílias dos Flashcards (produto à parte, em beta): ficam fora da Platina. */
export const ehFamiliaFlashcards = (f: FamiliaId) => f.startsWith('fc')
/** Famílias da Biblioteca de Resumos (em beta, 16/10/2026): também ficam fora da Platina. */
export const ehFamiliaBiblioteca = (f: FamiliaId) => f.startsWith('bib')
export const ehFamiliaVideos = (f: FamiliaId) => f.startsWith('vid')
/** Fecha as métricas: a Platina depende de todos os outros emblemas. */
export function completarMetricas(metricas: Metricas): Metricas {
  const platina = EMBLEMAS.filter(contaParaPlatina).every((e) => desbloqueado(e, metricas)) ? 1 : 0
  return { ...metricas, platina }
}

/** Famílias de contagem simples, em que "faltam N" se lê sem explicação (página inicial, "Quase lá"). */
const FAMILIAS_QUASE_LA: ReadonlySet<FamiliaId> = new Set(['questoes', 'sequencia', 'dias', 'acertos', 'dominadas', 'sessoes', 'redencao', 'revisoes', 'imagem', 'constancia', 'colecao', 'anotacoes', 'bibMarcas', 'bibConcluidos', 'bibDias', 'mao', 'simuladosMao', 'teot', 'bancas', 'cronogramaDias'])

export interface QuaseLa { emblema: Emblema; valor: number; falta: number; fracao: number; texto: string }

/**
 * Os emblemas mais perto de cair, um por família, do mais adiantado ao menos:
 * é o que puxa a pessoa de volta ("faltam 12 questões"). Só conta o que já começou.
 */
export function emblemasQuaseLa(metricas: Metricas, quantos = 3): QuaseLa[] {
  const porFamilia = new Map<FamiliaId, QuaseLa>()
  for (const emblema of EMBLEMAS) {
    if (emblema.secreta || !FAMILIAS_QUASE_LA.has(emblema.familia) || desbloqueado(emblema, metricas)) continue
    if (porFamilia.has(emblema.familia)) continue
    const valor = Math.max(0, valorDe(emblema, metricas))
    if (valor <= 0) continue
    const falta = emblema.minimo - valor
    const familia = FAMILIAS.find((f) => f.id === emblema.familia)
    porFamilia.set(emblema.familia, { emblema, valor, falta, fracao: valor / emblema.minimo, texto: familia ? familia.unidade(falta) : String(falta) })
  }
  return [...porFamilia.values()].sort((a, b) => b.fracao - a.fracao).slice(0, quantos)
}

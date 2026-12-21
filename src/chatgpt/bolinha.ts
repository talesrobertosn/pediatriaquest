import { useSyncExternalStore } from 'react'
import { usarArmazenado } from '../estado/usarArmazenado'

/**
 * Bolinha do ChatGPT (etapa 2, 11/12/2026; docs/chatgpt/BOLINHA.md): onde aparece, os atalhos de cada tela e a
 * preferência de mostrar ou esconder. O pedido leva só o código e o tema; o conteúdo sai do cofre pelo app.
 */
export const CHAVE_BOLINHA = 'chatgpt:bolinha'

/** Mostrar ou esconder a bolinha (a mesma preferência no quadro e em Minha conta). */
export function usarBolinhaChatGPT() {
  const [ligada, definirLigada] = usarArmazenado<boolean>(CHAVE_BOLINHA, true)
  return { ligada: ligada !== false, definirLigada }
}

export interface QuestaoNaTela { id: string; tema?: string; acertou: boolean | null; marcada?: string | null }
export type PaginaDaBolinha = 'erros' | 'revisao' | 'flashcards' | 'resumos' | 'classificacoes'
export type ContextoChatGPT = { tipo: 'questao'; questao: QuestaoNaTela } | { tipo: 'pagina'; pagina: PaginaDaBolinha }

// A questão respondida que está na tela agora (o CartaoQuestao avisa; null antes de responder).
let questaoAtual: QuestaoNaTela | null = null
const ouvintes = new Set<() => void>()
export function definirQuestaoNaTela(questao: QuestaoNaTela | null) {
  questaoAtual = questao
  ouvintes.forEach((ouvir) => ouvir())
}
export function usarQuestaoNaTela() {
  return useSyncExternalStore((ouvir) => { ouvintes.add(ouvir); return () => { ouvintes.delete(ouvir) } }, () => questaoAtual, () => null)
}

const PAGINAS: Record<string, PaginaDaBolinha> = { erros: 'erros', revisao: 'revisao', flashcards: 'flashcards', resumos: 'resumos', classificacoes: 'classificacoes' }
/** Telas de questão: a bolinha só aparece depois de responder. */
export const TELAS_DE_QUESTAO = new Set(['sessao', 'questao', 'revisao', 'erros', 'favoritas'])

/** O contexto da bolinha para a rota; null quando ela não aparece nesta tela. */
export function contextoDaRota(primeiro: string | undefined, questao: QuestaoNaTela | null): ContextoChatGPT | null {
  if (questao && primeiro && TELAS_DE_QUESTAO.has(primeiro)) return { tipo: 'questao', questao }
  if (primeiro === 'sessao' || primeiro === 'questao' || primeiro === 'favoritas') return null
  const pagina = primeiro ? PAGINAS[primeiro] : undefined
  return pagina ? { tipo: 'pagina', pagina } : null
}

export interface Atalho { rotulo: string; pedido: string }
const APP = 'Use o app Orto Questões'

export function atalhos(contexto: ContextoChatGPT): Atalho[] {
  if (contexto.tipo === 'questao') {
    const { id, tema, acertou, marcada } = contexto.questao
    const doTema = tema ? ` de ${tema}` : ''
    const lista: Atalho[] = []
    if (acertou === false) {
      const letra = marcada ? ` (marquei a ${marcada})` : ''
      lista.push({ rotulo: 'Por que errei?', pedido: `${APP}: veja a resposta da questão ${id} com a alternativa que eu marquei${letra}. Com base no comentário do Orto Questões, me explica por que a minha está errada, qual era o raciocínio da certa e a pegadinha, e mostra uma figura.` })
    }
    lista.push({ rotulo: 'Explica cada alternativa', pedido: `${APP}: veja a resposta da questão ${id}. Com base no comentário do Orto Questões, explica por que cada alternativa está certa ou errada, em tópicos curtos, com uma figura.` })
    lista.push({ rotulo: 'Me dá uma parecida', pedido: `${APP}: busque 1 questão parecida com a ${id}${doTema}, do mesmo assunto. Mostra o enunciado e as alternativas e espera a minha resposta.` })
    lista.push({ rotulo: 'Resumo do tema', pedido: `${APP}: faça um resumo curto do assunto da questão ${id} (ferramenta resumo_do_tema), com o que mais cai na prova e uma figura.` })
    if (acertou !== false) lista.push({ rotulo: 'O que mais cai disso?', pedido: `${APP}: abra a questão ${id} e me diz, em 5 pontos, o que mais cai na prova sobre esse assunto.` })
    return lista
  }
  const resumo: Atalho = { rotulo: 'Resumo de um tema', pedido: `${APP}: me pergunte qual tema eu quero e faça um resumo curto dele (ferramenta resumo_do_tema), com o que mais cai na prova e uma figura.` }
  switch (contexto.pagina) {
    case 'erros':
      return [
        { rotulo: 'Revisar meus erros', pedido: `${APP}. Quero revisar o que eu mais erro: me pergunta o tema e traz 3 questões dele, uma de cada vez, explicando cada erro pelo comentário do Orto Questões.` },
        { rotulo: 'Montar um treino curto', pedido: `${APP} para montar um treino de 5 questões. Pergunta o tema antes e corrige uma de cada vez.` },
        resumo,
      ]
    case 'revisao':
      return [{ rotulo: 'Revisar com perguntas', pedido: `${APP}. Me faz 3 questões do tema que eu escolher, uma de cada vez, e explica cada erro pelo comentário do Orto Questões.` }, resumo]
    case 'flashcards':
      return [{ rotulo: 'Me pergunta como flashcard', pedido: `${APP} para buscar questões do tema que eu escolher e me pergunta o ponto principal de cada uma, como flashcard.` }, resumo]
    case 'resumos':
      return [
        { rotulo: 'Resumo rápido do tema', pedido: `${APP}: me pergunte qual resumo estou lendo e faça uma versão de 1 minuto dele (ferramenta resumo_do_tema), com o que mais cai e uma figura.` },
        { rotulo: 'Me testa sobre o resumo', pedido: `${APP} para buscar 3 questões do tema do resumo que estou lendo (pergunta qual é). Uma de cada vez.` },
      ]
    case 'classificacoes':
      return [{ rotulo: 'Questões de classificação', pedido: `${APP} para buscar 3 questões sobre a classificação que estou estudando (pergunta qual é). Uma de cada vez.` }, resumo]
  }
}

export const linkChatGPT = (pedido: string) => `https://chatgpt.com/?q=${encodeURIComponent(pedido)}`

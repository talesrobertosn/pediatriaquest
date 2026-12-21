import { meioDe, vigente, type AssinaturaBase, type Cobranca } from './receita'

/**
 * Nomes do dinheiro no painel, num lugar só (revisão do Financeiro, 15/10/2026): planos, meios,
 * situação de cada assinatura, cobranças, pedidos Pix e avisos do Mercado Pago. As telas
 * (Financeiro, Assinaturas, Cobranças, Avisos, Hoje e a ficha) leem daqui; mudar um nome aqui
 * muda em todas. Só apresentação: nenhuma regra de acesso ou de cobrança mora neste arquivo.
 */

export const PLANOS: Record<string, string> = { mensal: 'Mensal', semestral: 'Semestral', anual: 'Anual' }
/** Cortesia (amigos, preceptores, parceiros): no painel conta como assinante, mas nunca paga nem vira possível pagador. */
export const PLANO_CORTESIA = 'cortesia'
export const rotuloPlano = (id: string | null | undefined) => (id === 'cortesia' ? 'Cortesia' : id ? PLANOS[id] ?? id : '—')

export const MEIOS: Record<'pix' | 'cartao', string> = { pix: 'Pix', cartao: 'Cartão' }
export const rotuloMeio = (meio: string | null | undefined) => (meio === 'pix' || meio === 'cartao' ? MEIOS[meio] : '—')

/** O status como o banco grava, em uma palavra. A situação completa (com a data do acesso) sai de `situacaoAssinatura`. */
export const STATUS_ASSINATURA: Record<string, string> = {
  ativa: 'Ativa', cancelada: 'Renovação desligada', reembolsada: 'Reembolsada', vencida: 'Expirada',
  falha_pagamento: 'Falha no pagamento', pendente: 'Pendente', pausada: 'Pausada',
}
/** Acesso liberado pelo administrador, sem pagamento (não é uma assinatura). */
export const CORTESIA = 'Cortesia'
/** Acesso das contas de administrador (Tales, 03/11/2026): aparecem no painel como não assinantes, com este rótulo. */
export const CORTESIA_ADMIN = 'Cortesia de administrador'

export type Tom = 'ok' | 'aviso' | 'ruim' | 'neutro'
export type ChaveSituacao =
  | 'ativa' | 'cancelada_com_acesso' | 'cancelada' | 'expirada' | 'aguardando_renovacao'
  | 'primeira_cobranca' | 'pendente' | 'falha_pagamento' | 'recusado_ao_assinar' | 'reembolsada' | 'pausada' | 'outra'
export interface Situacao {
  chave: ChaveSituacao
  /** Nome curto, para o selo: "Ativa", "Renovação desligada", "Encerrada". */
  rotulo: string
  tom: Tom
  /** Uma frase sobre o que acontece a seguir. */
  detalhe: string
}

/** "03/11", no relógio de Brasília. */
export const diaMes = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }) : ''
/** "03/11" no ano corrente; "03/11/2027" em outro ano (o anual comprado hoje não pode parecer que acaba hoje). */
export const diaMesAno = (iso: string | null | undefined, agora = Date.now()) => {
  if (!iso) return ''
  const ano = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { year: 'numeric', timeZone: 'America/Sao_Paulo' })
  return ano(new Date(iso).getTime()) === ano(agora) ? diaMes(iso)
    : new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })
}

/**
 * Situação de uma assinatura em linguagem do dia a dia. Usa as mesmas regras de acesso do resto
 * do painel (`vigente` e `meioDe`, em receita.ts), só traduz:
 * - Ativa: cartão que renova sozinho, ou Pix dentro do período pago.
 * - Renovação desligada: só a renovação automática foi desligada; não haverá
 *   nova cobrança, sem reembolso, e o período pago ainda vale (29/10/2026: "Cancelada" confundia).
 * - Encerrada: renovação desligada e período pago acabado.
 * - Expirada: Pix que terminou, ou assinatura vencida.
 * - Aguardando renovação: cartão ativo cujo período acabou e a cobrança nova ainda não chegou.
 * - Pendente, Falha no pagamento, Reembolsada, Pausada: como o banco grava.
 */
/** Desligou só a renovação automática: continua assinante até o fim do que já pagou. */
const DESLIGADA = (ate: string): Situacao => ({
  // O selo fica curto (o nome da pessoa precisa caber no cartão); a data vai no "Acesso até" e no detalhe.
  chave: 'cancelada_com_acesso', rotulo: 'Renovação desligada', tom: 'aviso',
  detalhe: `Desligou só a renovação automática: não haverá nova cobrança e o acesso pago continua${ate ? ` até ${ate}` : ''}. Não houve reembolso.`,
})

export function situacaoAssinatura(a: AssinaturaBase, agora = Date.now()): Situacao {
  const ate = diaMesAno(a.fim_periodo, agora)
  const comAcesso = vigente(a, agora)
  const pix = meioDe(a) === 'pix'
  const acabou = !!a.fim_periodo && new Date(a.fim_periodo).getTime() <= agora
  switch (a.status) {
    case 'reembolsada': return { chave: 'reembolsada', rotulo: 'Reembolsada', tom: 'ruim', detalhe: 'Pagamento devolvido; o acesso pago foi encerrado.' }
    case 'pendente': return { chave: 'pendente', rotulo: 'Pendente', tom: 'aviso', detalhe: 'Aguardando o primeiro pagamento.' }
    // Sem nenhuma cobrança paga, a recusa foi na hora de assinar: a pessoa nunca teve acesso pago (revisão de 02/11/2026).
    case 'falha_pagamento': return a.ultima_cobranca_em
      ? { chave: 'falha_pagamento', rotulo: 'Renovação recusada', tom: 'ruim', detalhe: `O cartão foi recusado na renovação e a pessoa pode ficar sem acesso.${a.motivo_falha ? ` Motivo: ${motivoRecusa(a.motivo_falha).texto.toLowerCase()}.` : ''}` }
      : { chave: 'recusado_ao_assinar', rotulo: 'Cartão recusado ao assinar', tom: 'aviso', detalhe: `Tentou assinar e o cartão não passou. Nada foi cobrado e a pessoa nunca teve acesso pago.${a.motivo_falha ? ` Motivo: ${motivoRecusa(a.motivo_falha).texto.toLowerCase()}.` : ''}` }
    case 'pausada': return { chave: 'pausada', rotulo: 'Pausada', tom: 'neutro', detalhe: 'Pausada no Mercado Pago: não cobra nem libera acesso.' }
    case 'vencida': return { chave: 'expirada', rotulo: 'Expirada', tom: 'neutro', detalhe: acabou ? `O acesso terminou em ${ate}.` : 'O acesso terminou.' }
    case 'cancelada':
      return comAcesso
        ? DESLIGADA(ate)
        : { chave: 'cancelada', rotulo: 'Encerrada', tom: 'neutro', detalhe: acabou ? `A renovação foi desligada e o período pago terminou em ${ate}.` : 'Renovação desligada e sem acesso pago.' }
    case 'ativa':
      if (!pix && !a.cancelar_ao_fim && !a.ultima_cobranca_em) return {
        chave: 'primeira_cobranca', rotulo: 'Aguardando primeira cobrança', tom: 'aviso',
        detalhe: 'Cartão autorizado. O pagamento ainda não foi confirmado.',
      }
      if (!comAcesso) return pix
        ? { chave: 'expirada', rotulo: 'Expirada', tom: 'neutro', detalhe: ate ? `Pix: o acesso terminou em ${ate}.` : 'Pix: o acesso terminou.' }
        : { chave: 'aguardando_renovacao', rotulo: 'Aguardando renovação', tom: 'aviso', detalhe: 'O período acabou e a cobrança nova do cartão ainda não chegou.' }
      if (pix) return { chave: 'ativa', rotulo: 'Ativa', tom: 'ok', detalhe: ate ? `Pix: acesso até ${ate}, sem renovação automática.` : 'Pix: sem renovação automática.' }
      if (a.cancelar_ao_fim) return DESLIGADA(ate)
      return { chave: 'ativa', rotulo: 'Ativa', tom: 'ok', detalhe: ate ? `Cartão: renova sozinho em ${ate}.` : 'Cartão: renova sozinho.' }
    default: return { chave: 'outra', rotulo: STATUS_ASSINATURA[a.status] ?? a.status, tom: 'neutro', detalhe: '' }
  }
}

/** A data que importa no cartão da assinatura: quando cobra de novo, ou até quando vale o acesso. */
export function proximaData(a: AssinaturaBase & { proxima_cobranca?: string | null }, agora = Date.now()): { rotulo: string; valor: string | null } {
  const s = situacaoAssinatura(a, agora)
  if (s.chave === 'primeira_cobranca') return { rotulo: 'Primeira cobrança prevista', valor: a.proxima_cobranca ?? a.fim_periodo ?? null }
  if (s.chave === 'ativa' && meioDe(a) === 'cartao') return { rotulo: 'Próxima cobrança', valor: a.proxima_cobranca ?? a.fim_periodo ?? null }
  if (s.chave === 'pendente') return { rotulo: 'Acesso até', valor: null }
  if (s.chave === 'recusado_ao_assinar') return { rotulo: 'Tentou assinar em', valor: a.criada_em ?? a.inicio_periodo ?? null }
  if (s.chave === 'reembolsada') return { rotulo: 'Reembolsada em', valor: a.fim_periodo ?? a.cancelada_em ?? null }
  if (s.chave === 'ativa' || s.chave === 'cancelada_com_acesso') return { rotulo: 'Acesso até', valor: a.fim_periodo ?? null }
  const acabou = !!a.fim_periodo && new Date(a.fim_periodo).getTime() <= agora
  return { rotulo: acabou ? 'Acesso terminou em' : 'Fim do período', valor: a.fim_periodo ?? null }
}

/** Cobrança do Financeiro e da lista de Cobranças. */
export const SITUACAO_COBRANCA = { paga: 'Paga', estimada: 'Estimada', reembolsada: 'Reembolsada' } as const
export type SituacaoCobranca = keyof typeof SITUACAO_COBRANCA
/** "Compra no Pix", "Assinatura nova" (1ª cobrança do cartão) ou "Renovação automática". */
export const rotuloTipoCobranca = (c: Pick<Cobranca, 'meio' | 'tipo'>) =>
  c.tipo === 'nova' ? 'Assinatura nova' : c.tipo === 'volta' ? 'Voltou a assinar'
    : c.meio === 'pix' ? 'Renovação no Pix' : 'Renovação automática'

/** Pedido Pix (tabela pedidos_pix), com o status que o Mercado Pago devolve. */
export const STATUS_PIX: Record<string, string> = {
  criando: 'Gerando o código', pending: 'Aguardando pagamento', approved: 'Pago', cancelled: 'Cancelado',
  rejected: 'Recusado', refunded: 'Reembolsado', charged_back: 'Contestado (estorno)', expired: 'Expirou sem pagar',
}

/** Situação de um aviso do Mercado Pago depois de o site processar. */
export const STATUS_EVENTO: Record<string, string> = {
  recebido: 'Na fila', processado: 'Processado', ignorado: 'Ignorado (normal)', erro: 'Precisa de atenção',
}

/** Tipo de aviso que o Mercado Pago manda para o site. */
export const TIPOS_EVENTO: Record<string, string> = {
  payment: 'Pagamento (Pix ou cartão)',
  subscription_authorized_payment: 'Cobrança automática do cartão',
  subscription_preapproval: 'Assinatura no cartão criada ou alterada',
  subscription_preapproval_plan: 'Plano do Mercado Pago',
}

/**
 * Comparação com o mês anterior: diferença absoluta, porcentagem (null sem base) e o sentido.
 * "Bom" depende do número: mais receita é bom, mais cancelamento não; quem mostra decide a cor.
 */
export function compararMeses(atual: number, anterior: number) {
  const delta = atual - anterior
  const pct = anterior ? Math.round((delta / anterior) * 100) : null
  return { delta, pct, sentido: delta > 0 ? 'sobe' as const : delta < 0 ? 'desce' as const : 'igual' as const }
}

/**
 * Motivo da recusa do cartão em português (status_detail do Mercado Pago), com o que costuma resolver.
 * Gravado pelo webhook desde a parte 36 (02/11/2026); recusas anteriores ficam sem motivo.
 */
const MOTIVOS: Record<string, [string, string]> = {
  cc_rejected_insufficient_amount: ['Saldo ou limite insuficiente', 'Tentar outro cartão ou o Pix.'],
  cc_rejected_bad_filled_security_code: ['Código de segurança (CVV) digitado errado', 'Digitar o cartão de novo com calma.'],
  cc_rejected_bad_filled_date: ['Data de validade digitada errada', 'Digitar o cartão de novo com calma.'],
  cc_rejected_bad_filled_card_number: ['Número do cartão digitado errado', 'Digitar o cartão de novo com calma.'],
  cc_rejected_bad_filled_other: ['Algum dado do cartão digitado errado', 'Digitar o cartão de novo com calma.'],
  cc_rejected_call_for_authorize: ['O banco pediu para a pessoa autorizar a compra', 'Ligar para o banco (ou aprovar no app) e tentar de novo.'],
  cc_rejected_card_disabled: ['Cartão bloqueado ou ainda não ativado', 'Ativar o cartão no banco ou usar outro.'],
  cc_rejected_card_error: ['O cartão não respondeu', 'Tentar de novo em alguns minutos ou usar outro cartão.'],
  cc_rejected_duplicated_payment: ['Pagamento repetido (já havia um igual)', 'Conferir se a primeira compra passou.'],
  cc_rejected_high_risk: ['Recusado pelo antifraude do Mercado Pago', 'Usar o Pix ou outro cartão.'],
  cc_rejected_max_attempts: ['Tentativas demais com o mesmo cartão', 'Esperar um dia ou usar outro cartão.'],
  cc_rejected_blacklist: ['Cartão impedido pelo Mercado Pago', 'Usar o Pix ou outro cartão.'],
  cc_rejected_other_reason: ['O banco recusou sem dizer o motivo', 'Falar com o banco ou usar outro cartão.'],
  cc_rejected_card_type_not_allowed: ['Tipo de cartão não aceito', 'Usar outro cartão de crédito.'],
  cc_amount_rate_limit_exceeded: ['Passou do limite desse meio de pagamento', 'Usar o Pix ou outro cartão.'],
  cc_rejected_3ds_challenge: ['Faltou a verificação de segurança do banco', 'Tentar de novo e confirmar no app do banco.'],
  cc_rejected_3ds_mandatory: ['Faltou a verificação de segurança do banco', 'Tentar de novo e confirmar no app do banco.'],
  rejected_by_bank: ['O banco recusou', 'Falar com o banco ou usar outro cartão.'],
  rejected_by_regulations: ['Recusado por regra do banco ou do país', 'Usar o Pix.'],
  rejected_insufficient_data: ['Faltaram dados da pessoa no pagamento', 'Tentar de novo preenchendo tudo.'],
  sem_motivo: ['O Mercado Pago não informou o motivo', 'Ver o pagamento no Mercado Pago.'],
}
export function motivoRecusa(codigo: string | null | undefined): { texto: string; dica: string; codigo: string | null } {
  if (!codigo) return { texto: 'Motivo não registrado (recusa anterior a 02/11/2026)', dica: 'O motivo exato aparece no Mercado Pago.', codigo: null }
  const m = MOTIVOS[codigo]
  return m ? { texto: m[0], dica: m[1], codigo } : { texto: `Recusado (${codigo})`, dica: 'Ver o pagamento no Mercado Pago.', codigo }
}

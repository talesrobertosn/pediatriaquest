import { useEffect, useState } from 'react'
import { EVENTO_RECUSA, esperaDoCofre, type Recusa } from '../dados/cofre'
import { href } from '../util/rotas'
import { Icone } from './Icone'

const hora = (iso: string | null) => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isFinite(t) ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : null
}

/**
 * Quando o cofre de conteúdo recusa um pedido (src/dados/cofre.ts): limite de leitura atingido, conta
 * necessária ou acesso suspenso. Gentil e direto, sem acusar ninguém: quem estuda muito também pode
 * esbarrar no limite por hora.
 */
export function AvisoCofre() {
  const [recusa, definirRecusa] = useState<Recusa | null>(null)
  useEffect(() => {
    const aoRecusar = (e: Event) => definirRecusa((e as CustomEvent<Recusa>).detail)
    window.addEventListener(EVENTO_RECUSA, aoRecusar)
    return () => window.removeEventListener(EVENTO_RECUSA, aoRecusar)
  }, [])
  useEffect(() => {
    const espera = esperaDoCofre(recusa?.liberaEm)
    if (espera === null) return
    const timer = window.setTimeout(() => definirRecusa(null), espera)
    return () => window.clearTimeout(timer)
  }, [recusa])
  if (!recusa) return null
  const libera = hora(recusa.liberaEm)
  const texto = recusa.motivo === 'conta_necessaria'
    ? <>Para continuar estudando, entre na sua conta ou crie uma conta gratuita. <a href={href('/conta?modo=criar')}>Criar minha conta</a></>
    : recusa.motivo === 'conteudo_bloqueado'
      ? <>O acesso ao conteúdo desta conta está suspenso. Se acha que foi engano, fale com a gente pelo suporte e resolvemos.</>
      : recusa.motivo === 'limite_conteudo'
        ? <>O acervo está em pausa para novos conteúdos. {libera ? `Você pode tentar novamente às ${libera}.` : 'Tente novamente mais tarde.'} O que já está aberto continua disponível.</>
        : <>Não foi possível carregar este conteúdo agora. Tente de novo em instantes.</>
  return <div className="aviso-site aviso-site--alerta nao-imprime" role="alert">
    <div className="conteudo aviso-site__interno">
      <Icone nome="alerta" tamanho={16} />
      <p>{texto}</p>
      <button type="button" className="aviso-site__fechar" onClick={() => definirRecusa(null)} aria-label="Fechar aviso"><Icone nome="fechar" tamanho={16} /></button>
    </div>
  </div>
}

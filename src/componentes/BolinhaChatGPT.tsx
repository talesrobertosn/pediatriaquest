import { useEffect, useId, useRef, useState } from 'react'
import { usarConta } from '../conta/ContextoConta'
import { usarAdministrador } from '../conta/administrador'
import { CHATGPT_BOLINHA_PARA_TODOS } from '../config'
import { atalhos, contextoDaRota, linkChatGPT, usarBolinhaChatGPT, usarQuestaoNaTela } from '../chatgpt/bolinha'
import { href } from '../util/rotas'
import { Icone } from './Icone'
import '../estilos/componentes/BolinhaChatGPT.css'

/** Balão de conversa com brilho: o símbolo da bolinha (sem o logotipo da OpenAI). */
function SimboloConversa() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h8A2.5 2.5 0 0 1 17 5.5v5a2.5 2.5 0 0 1-2.5 2.5H10l-4 3.5V13h0a2 2 0 0 1-2-2z" />
      <path d="M19 12.5v2a2.5 2.5 0 0 1-2.5 2.5H15v3l-3.2-3" opacity=".55" />
      <path d="M20 3.2v2.6M18.7 4.5h2.6" />
    </svg>
  )
}

/**
 * Bolinha do ChatGPT (etapa 2, 11/12/2026; docs/chatgpt/BOLINHA.md). Aparece nas telas de estudo, depois
 * de responder; abre o quadro com os atalhos do que está na tela. Dá para esconder no próprio quadro e
 * ligar de novo em Minha conta → Preferências.
 */
export function BolinhaChatGPT({ primeiro }: { primeiro: string | undefined }) {
  const { sessao } = usarConta()
  const admin = usarAdministrador(sessao?.user.id)
  const { ligada, definirLigada } = usarBolinhaChatGPT()
  const questao = usarQuestaoNaTela()
  const [aberto, definirAberto] = useState(false)
  const [escondida, definirEscondida] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const idQuadro = useId()
  const contexto = contextoDaRota(primeiro, questao)

  useEffect(() => { definirAberto(false) }, [primeiro, questao?.id])
  // O aviso de "bolinha escondida" some sozinho, e na hora se ela for ligada de novo (na Conta).
  useEffect(() => {
    if (!escondida) return
    if (ligada) { definirEscondida(false); return }
    const t = setTimeout(() => definirEscondida(false), 8000)
    return () => clearTimeout(t)
  }, [escondida, ligada])
  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === 'Escape') { definirAberto(false); botao.current?.focus() } }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberto])

  if (!sessao || !(CHATGPT_BOLINHA_PARA_TODOS || admin)) return null
  if (escondida) {
    return <p className="bgpt-aviso" role="status">Bolinha escondida. Para trazer de volta: <a href={href('/conta?secao=preferencias')}>Minha conta → Preferências</a>. <button type="button" onClick={() => { definirLigada(true); definirEscondida(false) }}>Desfazer</button></p>
  }
  if (!ligada || !contexto) return null

  const lista = atalhos(contexto)
  return (
    <div className={'bgpt' + (aberto ? ' bgpt--aberto' : '')}>
      {aberto && (
        <section className="bgpt-quadro" id={idQuadro} aria-label="Estudar com o ChatGPT">
          <header className="bgpt-quadro__cabeca">
            <span className="bgpt-quadro__simbolo"><SimboloConversa /></span>
            <div>
              <h2>Estudar com o ChatGPT</h2>
              <p>{contexto.tipo === 'questao' ? `Questão ${contexto.questao.id}` : 'O ChatGPT busca as questões do Orto Questões para você.'}</p>
            </div>
            <button type="button" className="bgpt-quadro__fechar" aria-label="Fechar" onClick={() => { definirAberto(false); botao.current?.focus() }}><Icone nome="fechar" tamanho={16} /></button>
          </header>
          <ul className="bgpt-atalhos">
            {lista.map((a) => (
              <li key={a.rotulo}>
                <a href={linkChatGPT(a.pedido)} target="_blank" rel="noopener noreferrer" onClick={() => definirAberto(false)}>
                  <span>{a.rotulo}</span><Icone nome="link" tamanho={15} />
                </a>
              </li>
            ))}
          </ul>
          <footer className="bgpt-quadro__pe">
            <span>Abre no ChatGPT, com o app Orto Questões conectado.</span>
            <button type="button" className="bgpt-esconder" onClick={() => { definirLigada(false); definirAberto(false); definirEscondida(true) }}>
              <Icone nome="olho" tamanho={15} /> Esconder a bolinha
            </button>
          </footer>
        </section>
      )}
      <button ref={botao} type="button" className="bgpt-botao" aria-expanded={aberto} aria-controls={aberto ? idQuadro : undefined}
        aria-label="Estudar com o ChatGPT" title="Estudar com o ChatGPT" onClick={() => definirAberto((a) => !a)}>
        {aberto ? <Icone nome="fechar" tamanho={22} /> : <SimboloConversa />}
      </button>
    </div>
  )
}

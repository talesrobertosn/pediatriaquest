import { useEffect, useState } from 'react'
import { ExigeConta } from '../componentes/ExigeConta'
import { Icone } from '../componentes/Icone'
import { Simbolo } from '../marca/Simbolo'
import { usarConta } from '../conta/ContextoConta'
import { supabase } from '../conta/supabase'
import { href } from '../util/rotas'

/**
 * Orto Questões no ChatGPT, etapa 1 (11/12/2026): a tela de consentimento do login.
 * O ChatGPT manda o aluno ao servidor OAuth do Supabase, que redireciona para /conectar-chatgpt/
 * (página estática que repassa para cá) com `authorization_id`. Aqui a pessoa entra, vê o que o
 * ChatGPT vai poder fazer e autoriza ou recusa. Plano em docs/chatgpt/BRAINSTORM.md.
 */
type Estado =
  | { fase: 'carregando' }
  | { fase: 'pedido'; cliente: string; email: string }
  | { fase: 'enviando' }
  | { fase: 'erro'; mensagem: string }

function Consentimento({ idAutorizacao }: { idAutorizacao: string }) {
  const [estado, definir] = useState<Estado>({ fase: 'carregando' })

  useEffect(() => {
    let vivo = true
    if (!supabase) { definir({ fase: 'erro', mensagem: 'O login está indisponível agora.' }); return }
    supabase.auth.oauth.getAuthorizationDetails(idAutorizacao).then(({ data, error }) => {
      if (!vivo) return
      if (error || !data) { definir({ fase: 'erro', mensagem: 'Este pedido de conexão expirou. Volte ao ChatGPT e clique em conectar de novo.' }); return }
      // Já autorizado antes: volta direto para o ChatGPT.
      if (!('authorization_id' in data)) { window.location.href = data.redirect_url; return }
      definir({ fase: 'pedido', cliente: data.client.name || 'ChatGPT', email: data.user.email })
    })
    return () => { vivo = false }
  }, [idAutorizacao])

  async function decidir(autorizar: boolean) {
    if (!supabase) return
    definir({ fase: 'enviando' })
    const pedido = autorizar
      ? supabase.auth.oauth.approveAuthorization(idAutorizacao, { skipBrowserRedirect: true })
      : supabase.auth.oauth.denyAuthorization(idAutorizacao, { skipBrowserRedirect: true })
    const { data, error } = await pedido
    if (error || !data?.redirect_url) { definir({ fase: 'erro', mensagem: 'Não foi possível concluir. Volte ao ChatGPT e tente de novo.' }); return }
    window.location.href = data.redirect_url
  }

  return (
    <section className="exige-conta" aria-labelledby="conectar-titulo">
      <span className="exige-conta__simbolo"><Simbolo tamanho={56} /></span>
      {estado.fase === 'pedido' ? (
        <>
          <h1 id="conectar-titulo">Conectar o {estado.cliente} ao Orto Questões</h1>
          <p>Conta: <strong>{estado.email}</strong></p>
          <p>Com a conexão, o ChatGPT pode, só quando você pedir:</p>
          <ul className="exige-conta__lista">
            <li><Icone nome="alvo" tamanho={18} /> Trazer questões das provas oficiais para você responder na conversa</li>
            <li><Icone nome="grafico" tamanho={18} /> Mostrar o gabarito e o comentário revisado, se você assina</li>
            <li><Icone nome="calendario" tamanho={18} /> Usar os limites da sua conta do ChatGPT: não há custo extra</li>
          </ul>
          <p className="exige-conta__gratis">Ele não vê seus dados de pagamento e você pode desconectar quando quiser, no próprio ChatGPT.</p>
          <div className="exige-conta__acoes">
            <button type="button" className="botao botao--principal botao--grande" onClick={() => decidir(true)}>Autorizar</button>
            <button type="button" className="botao botao--fantasma botao--grande" onClick={() => decidir(false)}>Agora não</button>
          </div>
        </>
      ) : estado.fase === 'erro' ? (
        <>
          <h1 id="conectar-titulo">Conexão com o ChatGPT</h1>
          <p>{estado.mensagem}</p>
          <div className="exige-conta__acoes"><a className="botao botao--fantasma botao--grande" href={href('/')}>Ir para o início</a></div>
        </>
      ) : (
        <>
          <h1 id="conectar-titulo">Conexão com o ChatGPT</h1>
          <p>{estado.fase === 'enviando' ? 'Voltando para o ChatGPT…' : 'Carregando o pedido…'}</p>
        </>
      )}
    </section>
  )
}

export function ConectarChatGPT({ consulta }: { consulta?: URLSearchParams }) {
  const id = consulta?.get('authorization_id') ?? ''
  const { sessao } = usarConta()
  if (!/^[A-Za-z0-9-]{8,128}$/.test(id)) {
    return (
      <section className="exige-conta">
        <h1>Conexão com o ChatGPT</h1>
        <p>Este endereço só abre a partir do botão de conectar, no ChatGPT.</p>
      </section>
    )
  }
  return (
    <ExigeConta caminho={`/conectar-chatgpt?authorization_id=${id}`} sobre="chatgpt">
      {sessao && <Consentimento idAutorizacao={id} />}
    </ExigeConta>
  )
}

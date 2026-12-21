import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  conferirImagem, difereDoPlano, digestoImagem, lerPlano, marcosDoPlano, montarPlano, nomeArquivoPlano, novoSal, serializarPlano,
  type EsperadoPlano, type PlanoBancada, type ValoresPlano,
} from '../nucleo/planoBancada'
import { gravarPendencia, lerPendencia } from '../nucleo/pendenciaPlano'
import type { Anexo } from '../nucleo/historicoMarcos'

type Valores = Pick<ValoresPlano, 'numeros' | 'opcoes'>
/** o que um passo de abertura guarda além dos marcos: valores e a pendência de conferência */
type AnexoPlano = Valores & { pendente: boolean }
const armazem = () => { try { return sessionStorage } catch { return null } }

/**
 * "Salvar plano" e "Abrir plano" de um módulo da bancada. O arquivo fica no aparelho (download e
 * seletor de arquivo; nada vai a servidor) e leva só marcos, números e opções.
 * - Abrir um plano que mudaria o trabalho atual pede confirmação (foco inicial em Cancelar);
 *   cancelar ou falhar não muda nada.
 * - Aceito, vira UM passo do histórico: Desfazer volta marcos, escala, parâmetros, opções e a
 *   pendência de conferência juntos (o caso e o lado nunca mudam: outro caso ou lado é recusado).
 * - Radiografia aberta do aparelho: o plano só volta para a mesma imagem (verificador com sal).
 *   Outra imagem é recusada; sem como verificar, os pontos entram PENDENTES de conferência. A
 *   pendência fica na sessão (chave dos marcos), aparece numa faixa fora do painel, vai junto em
 *   PNG e relatório, e um plano salvo nesse estado sai marcado como pendente, nunca verificado.
 */
export function BarraPlano({ esperado, valores, padrao, aplicarValores, marcos, bytesImagem, chaveSessao, conteudo = 'marcos, escala e parâmetros' }: {
  esperado: EsperadoPlano
  valores: () => ValoresPlano
  /** valores do exemplo: se o trabalho atual difere dele, abrir outro plano pede confirmação */
  padrao: ValoresPlano
  /** aplica números e opções (os marcos vão por `marcos`) */
  aplicarValores: (v: Valores) => void
  /** histórico dos marcos do módulo (useArraste); módulos sem marcos não passam */
  marcos?: { substituir: (p: never, anexo?: Anexo) => void; registrarAnexo: (f: ((v: unknown) => void) | null) => void }
  /** bytes da radiografia aberta do aparelho (só quando esperado.imagemLocal) */
  bytesImagem?: () => Promise<ArrayBuffer | null>
  /** chave de sessão dos marcos (a mesma do useArraste): guarda a pendência com eles */
  chaveSessao: string
  /** o que o arquivo leva e o que Desfazer devolve, nas palavras do módulo (ex.: "espessuras dos cortes e componentes" no 3D) */
  conteudo?: string
}) {
  const raiz = useRef<HTMLDivElement>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const botaoAbrir = useRef<HTMLButtonElement>(null)
  const botaoCancelar = useRef<HTMLButtonElement>(null)
  const caixaConfirmar = useRef<HTMLDivElement>(null)
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [confirmar, setConfirmar] = useState<{ plano: PlanoBancada; conferir: boolean; assinatura: string } | null>(null)
  // leitura e verificação são assíncronas: só a última solicitação vale, e só se nada mudou no meio
  const pedido = useRef(0)
  // confirmação aberta: foco em Cancelar (também depois do seletor de arquivo devolver o foco à página),
  // Escape cancela de qualquer ponto; ao fechar, o foco volta para "Abrir plano"
  const aberta = confirmar !== null
  const fecharConfirmacao = (texto: string | null) => {
    setConfirmar(null)
    if (texto) setMsg({ tipo: 'ok', texto })
    requestAnimationFrame(() => botaoAbrir.current?.focus())
  }
  const fecharRef = useRef(fecharConfirmacao); fecharRef.current = fecharConfirmacao
  useEffect(() => {
    if (!aberta) return
    // a confirmação inteira fica visível no painel quando cabe; se não cabe (zoom de 200%), o topo dela
    // (pergunta e Cancelar) fica visível e o resto rola no próprio painel
    const mostrar = () => {
      const c = caixaConfirmar.current; if (!c) return
      let pai = c.parentElement
      while (pai && pai !== document.body && !/(auto|scroll)/.test(getComputedStyle(pai).overflowY)) pai = pai.parentElement
      const alturaVisivel = pai && pai !== document.body ? pai.clientHeight : window.innerHeight
      c.scrollIntoView({ block: c.offsetHeight + 16 <= alturaVisivel ? 'nearest' : 'start', inline: 'nearest' })
    }
    const focar = () => { const b = botaoCancelar.current; if (b && document.activeElement !== b && !b.parentElement?.contains(document.activeElement)) { b.focus({ preventScroll: true }); mostrar() } }
    focar(); const t = requestAnimationFrame(focar)
    const aoVoltar = () => requestAnimationFrame(focar)
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); fecharRef.current('Nada foi alterado.') } }
    window.addEventListener('focus', aoVoltar); document.addEventListener('keydown', tecla)
    return () => { cancelAnimationFrame(t); window.removeEventListener('focus', aoVoltar); document.removeEventListener('keydown', tecla) }
  }, [aberta])
  const valoresRef = useRef(valores); valoresRef.current = valores
  const [pendente, setPendenteEstado] = useState(() => lerPendencia(armazem(), chaveSessao))
  const setPendente = (v: boolean) => { gravarPendencia(armazem(), chaveSessao, v); setPendenteEstado(v) }
  const pendenteRef = useRef(pendente); pendenteRef.current = pendente
  // módulos sem marcos: desfazer a abertura enquanto nada mudou depois dela
  const [semMarcosAntes, setSemMarcosAntes] = useState<{ antes: AnexoPlano; depois: PlanoBancada } | null>(null)
  const aplicarRef = useRef(aplicarValores); aplicarRef.current = aplicarValores
  const chaveRef = useRef(chaveSessao); chaveRef.current = chaveSessao

  useEffect(() => { setPendenteEstado(lerPendencia(armazem(), chaveSessao)); setConfirmar(null); pedido.current++ }, [chaveSessao])
  useEffect(() => () => { pedido.current++ }, [])
  /** estado atual do trabalho (marcos, números, opções, pendência e caso/imagem) para detectar mudança */
  const assinatura = () => { const v = valoresRef.current(); return JSON.stringify([chaveRef.current, pendenteRef.current, montarPlano(esperado, v).marcos, v.numeros, v.opcoes]) }
  useEffect(() => {
    if (!marcos) return
    marcos.registrarAnexo((v) => {
      const a = v as AnexoPlano
      aplicarRef.current(a)
      gravarPendencia(armazem(), chaveRef.current, a.pendente); setPendenteEstado(a.pendente)
    })
    return () => marcos.registrarAnexo(null)
  }, [marcos])
  // a pendência marca o módulo (a exportação lê daqui) e a página (some o aviso de celular, que ocuparia o lugar da faixa)
  useEffect(() => {
    const m = raiz.current?.closest('.modulo')
    if (pendente) { m?.setAttribute('data-plano-pendente', '1'); document.documentElement.setAttribute('data-plano-pendente', '') }
    else { m?.removeAttribute('data-plano-pendente'); document.documentElement.removeAttribute('data-plano-pendente') }
    return () => { m?.removeAttribute('data-plano-pendente'); document.documentElement.removeAttribute('data-plano-pendente') }
  }, [pendente])

  const salvar = async () => {
    let verificador: PlanoBancada['verificador']
    if (esperado.imagemLocal && !pendente) {
      const bytes = await bytesImagem?.()
      const sal = novoSal(); const d = bytes ? await digestoImagem(sal, bytes) : null
      if (d) verificador = { sal, sha256: d }
    }
    const p = montarPlano(esperado, valoresRef.current(), new Date(), verificador, pendenteRef.current)
    const url = URL.createObjectURL(new Blob([serializarPlano(p)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = nomeArquivoPlano(p)
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setMsg({ tipo: 'ok', texto: pendente
      ? `Plano salvo como PENDENTE de conferência: ${a.download}. Ao reabrir, os pontos continuarão pendentes.`
      : `Plano salvo neste aparelho: ${a.download}${esperado.imagemLocal && !verificador ? ' (sem verificador de imagem: ao reabrir, os pontos ficarão pendentes de conferência)' : ''}` })
  }

  const aceitar = (p: PlanoBancada, conferir: boolean) => {
    const v = valoresRef.current() // estado de AGORA: Desfazer volta exatamente a ele
    const antes: AnexoPlano = { numeros: v.numeros, opcoes: v.opcoes, pendente: pendenteRef.current }
    const depois: AnexoPlano = { numeros: p.numeros, opcoes: p.opcoes, pendente: conferir }
    if (marcos) marcos.substituir(marcosDoPlano(p) as never, { antes, depois })
    else setSemMarcosAntes({ antes, depois: p })
    aplicarValores(depois)
    setPendente(conferir)
    const data = p.salvoEm.split('-').reverse().join('/')
    setMsg({ tipo: 'ok', texto: conferir ? `Plano de ${data} aberto com os pontos PENDENTES de conferência.` : `Plano de ${data} aberto. Desfazer volta ${conteudo} de antes.` })
  }

  const abrir = async (f: File) => {
    setConfirmar(null)
    const meu = ++pedido.current
    const antes = assinatura()
    // depois de cada espera: descarta se veio outra abertura, se mudou caso ou imagem, ou se a pessoa editou
    const obsoleto = () => {
      if (meu !== pedido.current) return true
      if (assinatura() !== antes) { pedido.current++; setMsg({ tipo: 'erro', texto: 'O trabalho mudou enquanto o plano era lido ou verificado. Nada foi aplicado; abra o plano de novo se ainda quiser.' }); return true }
      return false
    }
    setMsg({ tipo: 'ok', texto: 'Lendo o plano…' })
    const texto = await f.text()
    if (obsoleto()) return
    const r = lerPlano(texto, esperado)
    if (!r.ok) { setMsg({ tipo: 'erro', texto: r.erro }); return }
    let conferir = r.plano.pendente === true
    if (esperado.imagemLocal && !conferir) {
      setMsg({ tipo: 'ok', texto: 'Verificando se a radiografia é a do plano…' })
      const bytes = (await bytesImagem?.()) ?? null
      if (obsoleto()) return
      const c = await conferirImagem(r.plano, bytes)
      if (obsoleto()) return
      if (c === 'outra') { setMsg({ tipo: 'erro', texto: 'Este plano foi salvo com outra radiografia (mesmo tamanho, imagem diferente). Nada foi aplicado.' }); return }
      conferir = c === 'nao-verificavel'
    }
    const v = valoresRef.current()
    const modificado = pendenteRef.current || difereDoPlano(esperado, v, montarPlano(esperado, padrao))
    if (conferir || (modificado && difereDoPlano(esperado, v, r.plano))) { setMsg(null); setConfirmar({ plano: r.plano, conferir, assinatura: antes }); return }
    setMsg(null); aceitar(r.plano, false)
  }
  /** confirmar revalida: se algo mudou desde a pergunta, não aplica */
  const confirmarAgora = () => {
    const c = confirmar; fecharConfirmacao(null)
    if (!c) return
    if (assinatura() !== c.assinatura) { setMsg({ tipo: 'erro', texto: 'O trabalho mudou depois da pergunta. Nada foi aplicado; abra o plano de novo para confirmar.' }); return }
    aceitar(c.plano, c.conferir)
  }

  const desfazerSemMarcos = semMarcosAntes && !difereDoPlano(esperado, valoresRef.current(), semMarcosAntes.depois)
  const data = (p: PlanoBancada) => p.salvoEm.split('-').reverse().join('/')

  return (
    <div className="barra-plano" role="group" aria-label="Plano salvo" ref={raiz}>
      <button type="button" onClick={() => void salvar()} title={pendente ? 'Salva marcado como pendente de conferência (nunca como verificado)' : `Baixa um arquivo com ${conteudo} (sem imagem e sem dados pessoais)`}>{pendente ? 'Salvar plano (pendente)' : 'Salvar plano'}</button>
      <button type="button" ref={botaoAbrir} onClick={() => entrada.current?.click()} title="Abre um plano salvo deste módulo e caso">Abrir plano</button>
      {desfazerSemMarcos && <button type="button" onClick={() => { aplicarValores(semMarcosAntes!.antes); setPendente(semMarcosAntes!.antes.pendente); setSemMarcosAntes(null); setMsg({ tipo: 'ok', texto: 'Abertura desfeita: valores de antes restaurados.' }) }}>Desfazer a abertura</button>}
      <input ref={entrada} type="file" accept="application/json,.json" hidden aria-hidden="true" tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void abrir(f) }} />
      {confirmar && (
        <div className="confirmar-plano" ref={caixaConfirmar} role="alertdialog" aria-modal="false" aria-labelledby="titulo-confirmar-plano">
          <p id="titulo-confirmar-plano">
            {confirmar.conferir
              ? `Não dá para verificar se esta é a mesma radiografia do plano de ${data(confirmar.plano)}. Se abrir, os marcos e valores atuais serão trocados e os pontos entram como pendentes de conferência: confira cada um nesta imagem antes de usar as medidas.`
              : `Substituir o trabalho atual pelo plano de ${data(confirmar.plano)}? Desfazer volta tudo junto.`}
          </p>
          {/* foco inicial em Cancelar: um Enter acidental não sobrescreve o trabalho */}
          <button type="button" ref={botaoCancelar} className="cancelar-plano" onClick={() => fecharConfirmacao('Nada foi alterado.')}>Cancelar</button>
          <button type="button" className="primario" onClick={confirmarAgora}>{confirmar.conferir ? 'Abrir para conferir' : 'Substituir'}</button>
        </div>
      )}
      {pendente && (
        <div className="plano-pendente" role="alert">
          <b>Pontos pendentes de conferência.</b> A imagem não pôde ser verificada como a do plano: confira cada marco nesta radiografia. PNG e relatório saem com este aviso.
          <button type="button" onClick={() => { setPendente(false); setMsg({ tipo: 'ok', texto: 'Pontos conferidos por você nesta imagem.' }) }}>Conferi os pontos</button>
        </div>
      )}
      {msg && <small role={msg.tipo === 'erro' ? 'alert' : 'status'} className={msg.tipo === 'erro' ? 'erro' : ''}>{msg.texto}</small>}
      {/* faixa fora do painel: continua visível com o painel recolhido (celular) ou rolado */}
      {pendente && createPortal(
        <div className="faixa-pendente" role="status" aria-label="Pontos pendentes de conferência">
          ⚠ Pontos pendentes de conferência: confira os marcos antes de usar as medidas.
        </div>, document.body)}
    </div>
  )
}

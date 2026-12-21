import { useEffect, useRef, useState } from 'react'
import { usarIndice } from '../dados/usarIndice'
import { carregarQuestoes } from '../dados/acervo'
import { urlImagem } from '../dados/edicoes'
import type { Letra, Questao } from '../dados/tipos'
import { usarConta } from '../conta/ContextoConta'
import { contasDisponiveis } from '../conta/supabase'
import { EXIGIR_CONTA_PARA_QUESTOES } from '../config'
import { registrarResposta } from '../estado/sessao'
import { erroDeConexao, usarLimiteDiario } from '../estado/limiteDiario'
import { AvisoLimite, PainelLimite } from '../componentes/LimiteRespostas'
import { PortaoConta } from '../componentes/PortaoConta'
import { CorujaPixel } from '../biblioteca/sala/CorujaPixel'
import { gerarId } from '../util/id'
import { href } from '../util/rotas'
import { relogio, type Aula, type Capitulo } from './catalogo'
import { FiguraAmpliavel } from '../componentes/FiguraAmpliavel'

/** Prova e ano como na sessão: "TARO 2017". */
const origem = (q: Questao) => [q.prova, q.ano].filter(Boolean).join(' ')

/**
 * A questão do capítulo: as questões reais do acervo que o capítulo explica, com o gabarito do acervo. Responder
 * aqui conta como qualquer outra resposta do site (histórico, desempenho, revisão e limite do plano), pelo mesmo
 * caminho da questão aberta por link direto.
 */
export function QuestaoCapitulo({ aula, cap, aoRever, pedido, aoResponder, aoFocar, aoAbrirQuestoes }: {
  aula: Aula; cap: Capitulo; aoRever: (id: string) => void
  aoFocar: (id?: string) => void
  aoAbrirQuestoes: (c: Capitulo) => void
  /** O vídeo parou num "Pausa e responde": abre a questão de índice `i` (o `n` muda a cada pedido). */
  pedido?: { i: number; n: number } | null
  /** Depois de responder, a página oferece voltar ao vídeo. */
  aoResponder?: (acertou: boolean) => void
}) {
  const { indice, erro } = usarIndice(cap.questoes.length > 0)
  const [questoes, definirQuestoes] = useState<Questao[] | null>(null)
  const [tentativa, tentar] = useState(0)
  const [posicao, definirPosicao] = useState(0)
  const [respostas, definirRespostas] = useState<Record<string, Letra>>({})
  const { sessao: conta } = usarConta()
  const { estado: estadoLimite, autorizar } = usarLimiteDiario()
  const [limiteAberto, definirLimiteAberto] = useState(false)
  const [portaoAberto, definirPortaoAberto] = useState(false)
  const [semConexao, definirSemConexao] = useState(false)
  const autorizando = useRef(false)
  const chaves = useRef<Record<string, string>>({})
  useEffect(() => { if (pedido) definirPosicao(pedido.i) }, [pedido?.n]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!indice || !cap.questoes.length) return
    let vivo = true
    carregarQuestoes(indice, cap.questoes).then((lista) => {
      if (!vivo) return
      // Na ordem do capítulo (a mesma em que o vídeo as explica).
      const porId = new Map(lista.map((q) => [q.id, q]))
      definirQuestoes(cap.questoes.map((id) => porId.get(id)).filter((q): q is Questao => !!q))
    }).catch(() => vivo && definirQuestoes([]))
    return () => { vivo = false }
  }, [indice, cap.questoes, tentativa])
  const atual = questoes?.length ? questoes[posicao % questoes.length].id : cap.questoes[posicao]
  useEffect(()=>aoFocar(atual),[atual,aoFocar])

  const cabecalho = (direita: string) => (
    <div className="va-painel__topo">
      <h2 id="va-questao">Questão do capítulo</h2>
      <span className="va-rotulo">{direita}</span>
    </div>
  )

  if (!cap.questoes.length) {
    const disponiveis = aula.capitulos.filter(c=>c.questoes.length && !c.emProducao)
    const proximos = [...disponiveis.filter(c=>c.n>cap.n), ...disponiveis.filter(c=>c.n<cap.n)].slice(0,3)
    return (
      <section className="va-painel va-questao" aria-labelledby="va-questao">
        <div className="va-painel__topo"><h2 id="va-questao">Questões do vídeo</h2></div>
        <p className="va-vazio">{cap.emProducao ? 'Este capítulo ainda está sendo gravado.' : 'Este capítulo não tem questões.'}{proximos.length>0 && ' Escolha um trecho para praticar.'}</p>
        {proximos.map(c=><button key={c.n} type="button" className="va-praticar" onClick={()=>aoAbrirQuestoes(c)}>
          <span>{relogio(c.inicio)}</span><strong>{c.n}. {c.titulo}</strong>
          <small>{c.questoes.length} {c.questoes.length===1?'questão':'questões'}</small>
        </button>)}
      </section>
    )
  }

  if (erro || (questoes && !questoes.length)) {
    return (
      <section className="va-painel va-questao" aria-labelledby="va-questao">
        {cabecalho(`Capítulo ${cap.n}`)}
        <p className="va-vazio">Não deu para abrir as questões agora. Confira a conexão.</p>
        <button type="button" className="va-botao" onClick={() => {
          if (erro) { window.location.reload(); return }
          definirQuestoes(null)
          tentar(k=>k+1)
        }}>Tentar de novo</button>
      </section>
    )
  }

  if (!questoes) {
    return (
      <section className="va-painel va-questao" aria-labelledby="va-questao" aria-busy="true">
        {cabecalho(`Capítulo ${cap.n}`)}
        <div className="va-questao__carregando"><span /><span /><span /><span /></div>
      </section>
    )
  }

  const i = posicao % questoes.length
  const q = questoes[i]
  const marcada = respostas[q.id]
  const certa = q.gabarito
  const acertou = !!marcada && marcada === certa

  async function responder(letra: Letra) {
    if (marcada || autorizando.current) return
    if (EXIGIR_CONTA_PARA_QUESTOES && contasDisponiveis && !conta) { definirPortaoAberto(true); return }
    autorizando.current = true
    definirSemConexao(false)
    try {
      chaves.current[q.id] ??= gerarId()
      const permissao = await autorizar(q.id, chaves.current[q.id])
      if (permissao.falhaValidacao) throw erroDeConexao()
      if (!permissao.permitido) { definirLimiteAberto(true); return }
      definirRespostas((r) => ({ ...r, [q.id]: letra }))
      registrarResposta(q.id, certa ? letra === certa : null, 'seguro', letra)
      aoResponder?.(!!certa && letra === certa)
    } catch {
      // Sem conexão para validar o limite: a resposta não conta e a pessoa pode tentar de novo.
      definirSemConexao(true)
    } finally { autorizando.current = false }
  }

  return (
    <section className="va-painel va-questao" aria-labelledby="va-questao">
      {cabecalho(questoes.length > 1 ? `${i + 1} de ${questoes.length}` : `Capítulo ${cap.n}`)}
      <AvisoLimite estado={estadoLimite} />
      <div className="va-questao__cab">
        <span className="va-selo">{origem(q)}</span>
        <small>Capítulo {cap.n} · {cap.titulo}</small>
      </div>
      <p className="va-questao__enunciado">{q.enunciado}</p>
      {q.imagens.map(im=><FiguraAmpliavel key={im.arquivo} imagem={im} src={urlImagem(im.arquivo)}
        alt={im.legenda ?? 'Imagem da questão'} largura={im.largura} altura={im.altura}/>)}
      <div className="va-alternativas" role="group" aria-label="Alternativas">
        {q.alternativas.map((a) => {
          const estado = marcada ? (a.letra === certa ? ' va-alt--certa' : a.letra === marcada ? ' va-alt--errada' : '') : ''
          return (
            <button key={a.letra} type="button" className={`va-alt${estado}`} disabled={!!marcada} onClick={() => void responder(a.letra)}
              aria-label={`${a.letra}: ${a.texto}${marcada && a.letra === certa ? ' (resposta certa)' : marcada && a.letra === marcada ? ' (sua resposta)' : ''}`}>
              <span className="va-alt__letra">{a.letra}</span><span>{a.texto}{marcada && a.letra===marcada && <small> · Sua resposta</small>}{marcada && a.letra===certa && <small> · Correta</small>}</span>
            </button>
          )
        })}
      </div>
      {semConexao && !marcada && <p className="va-vazio" role="alert">Sem conexão para registrar a resposta. Toque de novo quando a internet voltar.</p>}
      {marcada && (
        <div className="va-retorno" role="status">
          <CorujaPixel estado={acertou ? 'voando' : 'olhando'} natal={false} />
          <p>{!certa ? <>Esta questão não tem gabarito oficial. O comentário explica cada alternativa.</>
            : acertou ? <><b className="va-retorno__certo">Acertou.</b> O comentário completo mostra o porquê de cada alternativa.</>
              : <><b className="va-retorno__errado">Resposta: letra {certa}.</b> Volte ao trecho do capítulo para rever o raciocínio.</>}</p>
        </div>
      )}
      <div className="va-questao__acoes">
        {marcada && <button type="button" className="va-botao va-botao--contorno" onClick={()=>aoRever(q.id)}>Rever no vídeo</button>}
        {marcada && <a className="va-botao va-botao--verde" href={href(`/questao/${q.id}`)}>Ver o comentário</a>}
        {questoes.length > 1 && <div className="va-itens" role="group" aria-label="Questões do capítulo">
          {questoes.map((item,j)=><button key={item.id} type="button" aria-pressed={i===j} onClick={()=>definirPosicao(j)}
            aria-label={`Questão ${j+1}${respostas[item.id]?', respondida':''}`}>{j+1}{respostas[item.id] && ' ✓'}</button>)}
          <button type="button" onClick={() => definirPosicao((i+1)%questoes.length)}>{i+1===questoes.length?'Voltar à primeira':'Próxima questão'}</button>
        </div>}
      </div>
      <PortaoConta aberto={portaoAberto} aoFechar={() => definirPortaoAberto(false)} />
      <PainelLimite estado={estadoLimite} aberto={limiteAberto} aoFechar={() => definirLimiteAberto(false)} />
    </section>
  )
}

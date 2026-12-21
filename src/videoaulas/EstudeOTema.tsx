import { useEffect, useMemo, useState } from 'react'
import { AREAS_TREINO, FILTROS_VAZIOS } from '../dados/tipos'
import { usarSessao } from '../estado/sessao'
import { usarConta } from '../conta/ContextoConta'
import { contasDisponiveis } from '../conta/supabase'
import { EXIGIR_CONTA_PARA_QUESTOES } from '../config'
import { PortaoConta } from '../componentes/PortaoConta'
import { CorujaPixel } from '../biblioteca/sala/CorujaPixel'
import { nomeCurtoDoLivro, trechoQueEnsina, type Destino } from '../biblioteca/EstudarAssunto'
import { resumosDosSubtemas, usarIndiceBiblioteca } from '../biblioteca/recomendar'
import { href, navegar } from '../util/rotas'
import type { Aula, Capitulo } from './catalogo'
import { CORUJAS_PAINEL, usarSorteio } from './sorteio'

/** "Capítulo 49 · ..." → "49"; "Capítulo 3.3.3 · ..." → "3.3.3". */
const numeroDoCapitulo = (texto: string) => texto.match(/\d+(?:\.\d+)*/)?.[0] ?? ''

/** Todas as questões do vídeo, na ordem em que os capítulos as explicam (sem repetir). */
export const questoesDoVideo = (aula: Aula) => [...new Set(aula.capitulos.flatMap((c) => c.questoes))]

/** Abre uma sessão do Treinar com estas questões, na ordem do vídeo (a mesma do "Treinar o capítulo" da Biblioteca). */
export function usarTreinarQuestoes() {
  const { iniciarComAviso } = usarSessao()
  const { sessao: conta } = usarConta()
  const [portao, definirPortao] = useState(false)
  const pedeConta = EXIGIR_CONTA_PARA_QUESTOES && contasDisponiveis && !conta
  async function treinar(ids: string[]) {
    if (!ids.length) return
    if (pedeConta) { definirPortao(true); return }
    if (!(await iniciarComAviso({ ...FILTROS_VAZIOS, areas: AREAS_TREINO, embaralhar: false, limite: ids.length }, ids))) return
    navegar('/sessao')
  }
  const portaoConta = <PortaoConta aberto={portao} aoFechar={() => definirPortao(false)} />
  return { treinar, portaoConta }
}

/**
 * "Estude o tema" (pedido do Tales, 01/12/2026: no lugar da transcrição, um botão para abrir as questões e o vídeo
 * ligado aos resumos). Três caminhos a partir do vídeo: as questões do vídeo inteiro (ou só as do capítulo) numa
 * sessão do Treinar, o trecho do resumo que ensina a questão do capítulo atual e os resumos da Biblioteca que ensinam
 * o mesmo tema (pelos subtemas do acervo; sem subtema em comum, nada é sugerido).
 */
export function EstudeOTema({ aula, cap, questao }: { aula: Aula; cap: Capitulo; questao?: string }) {
  const todas = useMemo(() => questoesDoVideo(aula), [aula])
  const { treinar, portaoConta } = usarTreinarQuestoes()
  const biblioteca = usarIndiceBiblioteca()
  const resumos = useMemo(() => resumosDosSubtemas(biblioteca, aula.subtemas ?? []).slice(0, 3), [biblioteca, aula.subtemas])
  const coruja = usarSorteio('coruja-painel', CORUJAS_PAINEL)

  // A revisão acompanha a questão escolhida quando há um trecho vinculado.
  const [trecho, definirTrecho] = useState<Destino | null>(null)
  useEffect(() => {
    let vivo = true
    definirTrecho(null)
    ;(async () => {
      for (const id of questao && cap.questoes.includes(questao) ? [questao] : cap.questoes) {
        const d = await trechoQueEnsina(id)
        if (!vivo) return
        if (d) { definirTrecho(d); return }
      }
    })().catch(() => undefined)
    return () => { vivo = false }
  }, [cap.questoes, questao])
  const resumoDoTrecho = trecho && biblioteca?.capitulos.find((c) => c.id === trecho.c)

  return (
    <section id="va-estude" className="va-painel va-estude" aria-labelledby="va-estude-titulo">
      <div className="va-estude__cab">
        <div>
          <span className="va-rotulo">Revisão</span>
          <h2 id="va-estude-titulo">Estude o tema</h2>

        </div>
        <CorujaPixel estado={coruja} natal={false} className="va-estude__coruja" />
      </div>

      {todas.length > 0 && (
        <div className="va-estude__bloco">
          <h3>As questões da prova</h3>
          <p className="va-estude__linha">Treine na ordem dos capítulos, com o comentário de cada questão.</p>
          <div className="va-estude__acoes">
            <button type="button" className="va-botao va-botao--verde" onClick={() => void treinar(todas)}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              Fazer as {todas.length} questões
            </button>
            {cap.questoes.length > 0 && cap.questoes.length < todas.length && (
              <button type="button" className="va-botao va-botao--contorno" onClick={() => void treinar(cap.questoes)}>
                Só as do capítulo {cap.n} ({cap.questoes.length})
              </button>
            )}
          </div>
        </div>
      )}

      {(resumoDoTrecho || resumos.length > 0) && (
        <div className="va-estude__bloco">
          <h3>O resumo do tema</h3>
          {resumoDoTrecho && trecho && (
            <a className="va-trecho" href={href(`/resumos/${trecho.c}?bloco=${encodeURIComponent(trecho.b)}`)}>
              <span className="va-trecho__marca" aria-hidden="true">{cap.n}</span>
              <span className="va-trecho__texto">
                <small>O capítulo {cap.n} no resumo</small>
                <b>{trecho.s}</b>
                <span>{resumoDoTrecho.titulo} · abre no parágrafo que explica a questão</span>
              </span>
              <span className="va-trecho__ir" aria-hidden="true">Ler</span>
            </a>
          )}
          <ul className="va-resumos">
            {resumos.map((r) => (
              <li key={r.id}>
                <a className="va-resumo" href={href(`/resumos/${r.id}`)}>
                  <span className="va-resumo__livro" aria-hidden="true"><i />{numeroDoCapitulo(r.capitulo)}</span>
                  <span className="va-resumo__texto">
                    <small>{nomeCurtoDoLivro(r.livro).replace(/\s*\(.*$/, '').replace(/:.*$/, '')}{numeroDoCapitulo(r.capitulo) ? ` · cap. ${numeroDoCapitulo(r.capitulo)}` : ''}</small>
                    <b>{r.titulo}</b>
                    <span>{r.minutos} min de leitura</span>
                  </span>
                  <span className="va-botao va-botao--contorno va-resumo__ir">Ler o resumo</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {portaoConta}
    </section>
  )
}

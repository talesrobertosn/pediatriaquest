import { useEffect, useState } from 'react'
import dia from '../especialidade/arte-ped/dia.webp'
import noite from '../especialidade/arte-ped/noite.webp'
import gigi from '../especialidade/arte-ped/gigi-quadros.webp'
import pepe from '../especialidade/arte-ped/pepe-quadros.webp'
import tata from '../especialidade/arte-ped/tata-quadros.webp'
import roteiros from '../especialidade/arte-ped/movimentos/animacoes.json'
import './turma.css'

/**
 * O quarto da Turma (docs/DIRECAO-DE-ARTE.md): o cenário ilustrado com Gigi, Pepê e Tatá, cada um no seu tempo.
 * De manhã a luz entra pela janela; à noite o abajur acende. O quarto acompanha o tema do site (claro = dia,
 * escuro = noite) e o abajur deixa espiar a outra luz sem mudar o tema.
 *
 * Trazido do site antigo (pediatriaquest, src/componentes/Quarto.tsx). Cada personagem é uma folha de 12 quadros
 * (4 x 3) e o roteiro de cada gesto vem de animacoes.json. Com "menos movimento" no aparelho, o quarto abre pausado.
 */
const folhas = { gigi, pepe, tata }
const nomes = { gigi: 'Gigi', pepe: 'Pepê', tata: 'Tatá' }
type Bicho = keyof typeof folhas
const ordem: Bicho[] = ['gigi', 'pepe', 'tata']
const menosMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const temaEscuro = () => document.documentElement.dataset.tema === 'escuro'

function Ator({ quem, pausa, escuro, rodada }: { quem: Bicho; pausa: boolean; escuro: boolean; rodada: number }) {
  const [toque, tocar] = useState(0)
  const [quadro, mostrar] = useState(0)
  const [acao, nomear] = useState('Em repouso')
  useEffect(() => {
    if (pausa) return
    const lista = roteiros[quem]
    const indice = ordem.indexOf(quem)
    let tempo: number
    let vez = 0
    const tocarCena = () => {
      // De dia a turma acorda acenando e mexendo as orelhas; à noite, lê e cochila.
      const inicial = escuro ? [3, 4, 3] : [2, 0, 0]
      const id = toque ? (toque - 1) % lista.length : rodada ? (rodada - 1) % lista.length : inicial[indice]
      const cena = lista[(id + vez) % lista.length]
      nomear(cena.nome)
      let pos = 0
      function avancar() {
        if (pos < cena.quadros.length) {
          mostrar(cena.quadros[pos])
          tempo = window.setTimeout(avancar, cena.quadros[pos + 1])
          pos += 2
        } else {
          vez++
          mostrar(0)
          nomear('Em repouso')
          tempo = window.setTimeout(tocarCena, 950 + indice * 360 + Math.random() * 1450)
        }
      }
      avancar()
    }
    mostrar(0)
    tempo = window.setTimeout(tocarCena, toque || rodada ? 0 : 360 + indice * 450)
    return () => window.clearTimeout(tempo)
  }, [escuro, pausa, quem, rodada, toque])

  return (
    <button
      type="button"
      className={'ator ator-' + quem}
      aria-label={nomes[quem] + ': próximo gesto'}
      title={nomes[quem] + ': ' + acao}
      onClick={() => {
        if (pausa) mostrar((q) => (q + 1) % 12)
        else tocar((t) => t + 1)
      }}
    >
      <span
        className="desenho"
        style={{
          backgroundImage: 'url(' + folhas[quem] + ')',
          backgroundPosition: ((quadro % 4) * 100) / 3 + '% ' + Math.floor(quadro / 4) * 50 + '%',
        }}
      />
    </button>
  )
}

export function QuartoDaTurma() {
  const [escuro, mudarLuz] = useState(temaEscuro)
  const [pausa, pausar] = useState(menosMovimento)
  const [rodada, proxima] = useState(0)
  // O tema do site manda: trocar o tema no cabeçalho troca a luz do quarto.
  useEffect(() => {
    const raiz = document.documentElement
    const olhar = new MutationObserver(() => mudarLuz(temaEscuro()))
    olhar.observe(raiz, { attributes: true, attributeFilter: ['data-tema'] })
    mudarLuz(temaEscuro())
    return () => olhar.disconnect()
  }, [])
  const luz = escuro ? 'Ver o quarto de dia' : 'Ver o quarto à noite'
  return (
    <div className="quarto-turma" role="group" aria-label="Quarto da Turma: Gigi, Pepê e Tatá" data-noite={escuro} data-pausa={pausa}>
      <img className="cenario" src={dia} alt="" decoding="async" />
      <img className="cenario lunar" src={noite} alt="" decoding="async" />
      <button type="button" title={luz} aria-label={luz + ' (abajur)'} className="abajur" onClick={() => mudarLuz(!escuro)} />
      {ordem.map((quem) => <Ator key={quem + rodada} quem={quem} escuro={escuro} pausa={pausa} rodada={rodada} />)}
      <div className="controle-quarto">
        <button type="button" aria-label={luz} title={luz} onClick={() => mudarLuz(!escuro)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{escuro
            ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></>
            : <path d="M20.5 14a9 9 0 1 1-10-11 8 8 0 0 0 10 11Z" />}</svg>
        </button>
        <button type="button" aria-label="Próxima reação da turma" title="Próxima reação da turma" onClick={() => { pausar(false); proxima((r) => r + 1) }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v14l10-7zM19 5v14" /></svg>
        </button>
        <button type="button" aria-label={pausa ? 'Reproduzir' : 'Pausar'} title={pausa ? 'Reproduzir' : 'Pausar'} onClick={() => pausar(!pausa)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={pausa ? 'M6 4v16l14-8z' : 'M8 5v14m8-14v14'} /></svg>
        </button>
      </div>
    </div>
  )
}

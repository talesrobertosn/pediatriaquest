import { useEffect, useState } from 'react'

/**
 * Tour da primeira vez (Etapa A, 04/12/2026): três passos curtos, cada um com a parte da tela em destaque. Aparece
 * uma vez por aparelho; o botão "?" do topo abre de novo.
 */
const PASSOS = [
  {
    alvo: '.us__palco',
    titulo: 'Mexa o transdutor',
    texto: 'Arraste o transdutor no 3D ou arraste a própria imagem. A roda do mouse, ou dois dedos na imagem, gira. Os botões de Transdutor fazem o mesmo, um passo de cada vez.',
  },
  {
    alvo: '.us__monitor',
    titulo: 'Veja o que é cada coisa',
    texto: 'Toque numa estrutura para ver o nome e o valor normal, com a fonte. Ilustração, Contorno e Juntos mostram a anatomia do mesmo plano, com os nomes escritos.',
  },
  {
    alvo: '.us__cortes',
    titulo: 'Treine os cortes clássicos',
    texto: 'Escolha um corte. "Me leva ao corte" mostra o caminho até ele; "Desafio" coloca o transdutor longe e dá uma nota de 0 a 100 quando você achar o plano.',
  },
] as const

export function Tour({ aoFechar }: { aoFechar: () => void }) {
  const [passo, definirPasso] = useState(0)
  const atual = PASSOS[passo]
  useEffect(() => {
    const el = document.querySelector(atual.alvo)
    el?.classList.add('us-tour-alvo')
    // No celular a parte em destaque pode estar fora da tela.
    if (el && window.matchMedia('(max-width: 55.99rem)').matches) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return () => el?.classList.remove('us-tour-alvo')
  }, [atual])
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); aoFechar() } }
    window.addEventListener('keydown', tecla, true)
    return () => window.removeEventListener('keydown', tecla, true)
  }, [aoFechar])
  const ultimo = passo === PASSOS.length - 1
  return (
    <div className="us-tour" role="dialog" aria-modal="false" aria-label="Como usar o ultrassom">
      <div className="us-vidro us-tour__cartao">
        <span className="us-tour__passo">{passo + 1} de {PASSOS.length}</span>
        <strong>{atual.titulo}</strong>
        <p>{atual.texto}</p>
        <div className="us-tour__acoes">
          <button type="button" className="us-tour__pular" onClick={aoFechar}>Pular</button>
          {passo > 0 && <button type="button" className="us-tour__voltar" onClick={() => definirPasso(passo - 1)}>Voltar</button>}
          <button type="button" className="us-tour__seguir" onClick={() => (ultimo ? aoFechar() : definirPasso(passo + 1))} autoFocus>{ultimo ? 'Começar' : 'Próximo'}</button>
        </div>
      </div>
    </div>
  )
}

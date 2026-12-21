import { useState } from 'react'
import { movimentosDe, Personagem, type QuemPersonagem } from '../especialidade/Personagem'
import './turma.css'

const turma: { quem: QuemPersonagem; nome: string; papel: string }[] = [
  { quem: 'pepe', nome: 'Pepê', papel: 'O bebê. Comemora cada acerto com você.' },
  { quem: 'gigi', nome: 'Gigi', papel: 'A girafa de óculos. Gosta de estudar e de explicar.' },
  { quem: 'tata', nome: 'Tatá', papel: 'O tatu-bola socorrista. Fica de patrulha enquanto você estuda.' },
]

function Cartao({ quem, nome, papel }: { quem: QuemPersonagem; nome: string; papel: string }) {
  const movimentos = movimentosDe(quem)
  const [escolhido, setEscolhido] = useState(movimentos[0].id)
  return (
    <article>
      <Personagem quem={quem} movimento={escolhido} tamanho={200} descrever />
      <h3>{nome}</h3>
      <p>{papel}</p>
      <div className="ped-conheca__movimentos" role="group" aria-label={`Movimentos de ${nome}`}>
        {movimentos.map((m) => (
          <button key={m.id} type="button" aria-pressed={m.id === escolhido} onClick={() => setEscolhido(m.id)}>{m.nome}</button>
        ))}
      </div>
    </article>
  )
}

/** Os três da Turma, cada um com os botões dos seus movimentos. Trazido do site antigo (pediatriaquest). */
export function ConhecaATurma() {
  return (
    <div className="ped-conheca">
      {turma.map((t) => <Cartao key={t.quem} {...t} />)}
    </div>
  )
}

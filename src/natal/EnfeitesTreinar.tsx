import { useEffect, useState } from 'react'
import type { Periodo } from '../estado/aparencia'
import { modoNatalAtivo } from './modoNatal'
import '../estilos/natal/NatalTreinar.css'

/*
 * Os enfeites de Natal do Treinar (refeitos em 01/12/2026, pedido do Tales: "mudar quase toda a página, principalmente
 * os efeitos de Natal"). No lugar dos três adesivos soltos entre as seções (festão, lanternas e presentes, só no
 * celular), as peças agora moram nas próprias partes da página, como na inicial, e conversam entre si:
 * - o topo é o acampamento de Natal (árvore e pisca-pisca já pintados na cena), com neve caindo, o fio de lâmpadas
 *   na borda e a guirlanda pendurada no canto; à noite, um trenó atravessa o céu uma vez por visita;
 * - a neve que cai em cima se acumula na borda de cima dos recortes e da "Sua sessão";
 * - a "Sua sessão" ganha o laço de presente (o que você vai abrir) e o "Montar do seu jeito" o ramo com o sino;
 * - no computador, o boneco de neve com a caneca de chocolate fecha a coluna da direita.
 * Tudo decorativo (aria-hidden, sem clique); some sozinho fora do modo Natal; com "menos movimento", aceso e parado.
 */

/** O fio de lâmpadas, a guirlanda e o trenó, por cima da moldura do topo. */
export function EnfeitesPalcoTreinar({ periodo }: { periodo: Periodo }) {
  const [treno, definirTreno] = useState(false)
  useEffect(() => {
    if (periodo !== 'noite' || !modoNatalAtivo()) return
    const id = window.setTimeout(() => definirTreno(true), 2600)
    return () => window.clearTimeout(id)
  }, [periodo])
  if (!modoNatalAtivo()) return null
  return (
    <>
      <span className="tnn-fio" aria-hidden="true">
        <span className="tnn-fio__luz tnn-fio__luz--a" />
        <span className="tnn-fio__luz tnn-fio__luz--b" />
      </span>
      {treno && <span className="tnn-treno" aria-hidden="true" onAnimationEnd={() => definirTreno(false)} />}
    </>
  )
}

/** A guirlanda pendurada no canto de cima à direita da moldura, metade para fora. */
export function GuirlandaTreinar() {
  if (!modoNatalAtivo()) return null
  return <span className="tnn-guirlanda" aria-hidden="true"><span className="tnn-guirlanda__luz" /></span>
}

/** Neve acumulada na borda de cima de uma caixa (a que caiu no topo). */
export function NeveNaBorda() {
  if (!modoNatalAtivo()) return null
  return <span className="tnn-neve" aria-hidden="true" />
}

/** O laço de presente no canto da "Sua sessão". */
export function LacoSessao() {
  if (!modoNatalAtivo()) return null
  return <span className="tnn-laco" aria-hidden="true" />
}

/** O ramo de pinheiro com o sino, no canto do "Montar do seu jeito". */
export function RamoMontagem() {
  if (!modoNatalAtivo()) return null
  return <span className="tnn-ramo" aria-hidden="true" />
}

/** O boneco de neve com a caneca de chocolate quente, no pé da coluna da direita (só no computador). */
export function BonecoTreinar() {
  if (!modoNatalAtivo()) return null
  return (
    <span className="tnn-boneco" aria-hidden="true">
      <span className="tnn-boneco__luz" />
      <span className="tnn-boneco__vapor" />
      <span className="tnn-boneco__vapor tnn-boneco__vapor--2" />
    </span>
  )
}

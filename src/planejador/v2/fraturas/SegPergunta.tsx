/**
 * Seletor de duas ou mais opções com a PERGUNTA escrita acima (UX2-07): "Não | Sim" sem pergunta deixa a pessoa
 * sem saber o que está escolhendo. A pergunta também é o nome do grupo para o leitor de tela. A opção ativa aparece
 * preenchida (classe v-seg-p, em v2.css). Só interface: nada muda nas contas.
 */
import type { ComponentProps } from 'react'
import { Seg } from '../Tela'

export function SegP<T extends string | number>({ pergunta, ...resto }: Omit<ComponentProps<typeof Seg<T>>, 'rotulo'> & { pergunta: string }) {
  return <div className="v-seg-p">
    <span className="v-seg-pergunta" aria-hidden="true">{pergunta}</span>
    <Seg<T> {...resto} rotulo={pergunta} />
  </div>
}

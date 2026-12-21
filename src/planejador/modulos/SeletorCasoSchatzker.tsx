import { rotuloCasoSchatzker } from '../ui/dadosExportacao'

/** Os dois casos reais do módulo Placa e parafusos (o caso simulado sobre joelho normal foi aposentado). */
export type CasoSchatzker = 'real' | 'afundamento'

/**
 * Seletor de caso do módulo Placa e parafusos, com o tipo de caso em destaque (o mesmo texto vai
 * para o PNG e o relatório). Trocar de caso troca de componente: escala, lado e desenho recomeçam.
 */
export function SeletorCasoSchatzker({ caso, aoMudar, lateralidade, nome }: { caso: CasoSchatzker; aoMudar: (c: CasoSchatzker) => void; lateralidade: string; nome: string }) {
  return (
    <>
      <div className="seg" role="group" aria-label="Caso">
        <button aria-pressed={caso === 'real'} className={caso === 'real' ? 'on' : ''} onClick={() => aoMudar('real')}>Caso 1: Schatzker II (antes e depois)</button>
        <button aria-pressed={caso === 'afundamento'} className={caso === 'afundamento' ? 'on' : ''} onClick={() => aoMudar('afundamento')}>Caso 2: planalto lateral com afundamento</button>
      </div>
      <p className="selo-caso real" role="status">{rotuloCasoSchatzker(true, nome)} · joelho {lateralidade} · escala estimada</p>
    </>
  )
}

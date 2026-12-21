import { linhasDoRotulo, rotulosCupula } from '../laudo/referenciaRotulo'

/** No celular algumas etiquetas não cabem entre os marcos e os controles da imagem. */
export function MedidasImplante({ nome, cupula, inclinacao, haste }: {
  nome: string; cupula: string; inclinacao: number; haste: string
}) {
  const r = rotulosCupula(cupula, inclinacao)
  const linhas = [r.inclinacao, r.tamanho, { texto: `Haste ${haste}`, ref: 'sem' as const }]
  return <details className="v-mais v-atq-medidas">
    <summary>Medidas do implante · {nome}</summary>
    <div>
      {linhas.map(l => <p className="v-nota" key={l.texto}>
        <b>{l.texto}</b><br />{linhasDoRotulo(l.ref).join(' ')}
      </p>)}
    </div>
  </details>
}

/** O id é a chave estável do item no catálogo, nunca o índice visível no seletor. */
export interface ItemSeletorImplante {
  id: number
  fabricante: string
  linha: string
  tamanho: string
}

interface Props {
  itens: readonly ItemSeletorImplante[]
  valor: number
  aoMudar: (id: number) => void
  titulo?: string
}

export function SeletorImplante({ itens, valor, aoMudar, titulo = 'Implante' }: Props) {
  const atual = itens.find(i => i.id === valor)
  if (!atual) return <p className="v-nota">Modelo indisponível no catálogo. Confira a seleção.</p>
  const empresa = itens.filter(i => i.fabricante === atual.fabricante)
  const tamanhos = empresa.filter(i => i.linha === atual.linha)
  const selecionar = (rotulo: string, opcoes: readonly ItemSeletorImplante[], campo: keyof Pick<ItemSeletorImplante, 'fabricante' | 'linha' | 'tamanho'>) => {
    const unicas = campo === 'tamanho' ? opcoes : opcoes.filter((o, i) => opcoes.findIndex(x => x[campo] === o[campo]) === i)
    const chave = campo === 'tamanho' ? atual.id : unicas.find(i => i[campo] === atual[campo])?.id
    return <label style={{ display: 'grid', gap: 3, minWidth: 0, fontSize: 13, fontWeight: 600 }}>
      {rotulo}
      <select value={chave} onChange={e => aoMudar(Number(e.currentTarget.value))}
        style={{ width: '100%', minWidth: 0, fontSize: 14, color: 'inherit', background: '#fff', padding: '7px 8px', border: '1px solid #94a3b8', borderRadius: 6 }}>
        {unicas.map(i => <option key={i.id} value={i.id}>{i[campo]}</option>)}
      </select>
    </label>
  }
  return <div role="group" aria-label={titulo} style={{ display: 'grid', gap: 7, marginBlock: 8, minWidth: 0 }}>
    {selecionar('Fabricante', itens, 'fabricante')}
    {selecionar('Linha', empresa, 'linha')}
    {selecionar('Tamanho', tamanhos, 'tamanho')}
  </div>
}

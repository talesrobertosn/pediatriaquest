import { DHS, modeloTT, modelosTT, padraoTT, trocarModeloTT } from '../../nucleo/implantes/catalogo/transtrocanterica'
import { SeletorImplante } from '../moldes/SeletorImplante'

type Opcoes = Record<string, number>

export function CatalogoTT({ o, set }: { o: Opcoes; set: (v: Opcoes) => void }) {
  const m = modeloTT(o.modeloTT)
  const mudar = (id: number) => set(trocarModeloTT(o, id))
  if (!m) return <div className="v-nota">Genérico (forma aproximada) · sem fabricante confirmado.
    <button type="button" onClick={() => mudar(padraoTT(o.tipo))}>Escolher no catálogo</button>
  </div>
  return <>
    <SeletorImplante itens={modelosTT.filter(i => i.tipo === o.tipo)} valor={m.id} aoMudar={mudar} />
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 14 }}>
      <label>Cefálico Ø {String(m.diametroParafusoMm).replace('.', ',')} mm{' '}
        <select value={o.cefalicoMm || 0} onChange={e => set({ ...o, cefalicoMm: Number(e.currentTarget.value) })}>
          <option value={0}>Pela AP</option>
          {m.parafusos.map(mm => <option key={mm} value={mm}>{mm} mm</option>)}
        </select>
      </label>
      {m.tipo === 1 && <label>Rosca{' '}
        <select value={o.roscaTT} onChange={e => set({ ...o, roscaTT: Number(e.currentTarget.value) })}>
          <option value={20}>20 mm</option><option value={30}>30 mm</option>
        </select>
      </label>}
    </div>
    <details className="v-nota"><summary>Conferir medidas e fontes</summary>
      <p>O tamanho manual mantém a ponta marcada. Confira a cortical lateral e o perfil. A opção “Pela AP” estima o comprimento, que pode ficar fora da tabela.</p>
      <a href={m.url} target="_blank" rel="noreferrer">Catálogo Traumédica, p. 5 e {m.tipo === 0 ? '9' : '7–9'}</a>
      {m.tipo === 0 ? <p>Deslizante Lock com rosca de 20 mm. Bloqueio Ø 4,5 mm de 30 a 80 mm a cada 5 mm. A posição é esquemática. Exibimos um bloqueio e um cefálico.</p>
        : <p><a href={DHS.placa} target="_blank" rel="noreferrer">Placa, p. 9</a> · largura 19 mm, espessura 7 mm, passo 19 mm. Corticais Ø 4,5 mm de 28 a 54 mm a cada 2 mm. <a href={DHS.parafuso} target="_blank" rel="noreferrer">Deslizante, p. 1</a> · corpo Ø 8 mm, passo 3,25 mm.</p>}
    </details>
  </>
}

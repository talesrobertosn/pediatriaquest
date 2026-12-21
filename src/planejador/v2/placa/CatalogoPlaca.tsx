import { useEffect, useState } from 'react'
import { avisoTrauLocking, comprimentosTrauLocking35, linhasPlaca, placaPorCodigo, placasTibiais, primeiraPlaca, type PlacaTibial } from '../../nucleo/implantes/placasPlanalto'
import { SeletorImplante } from '../moldes/SeletorImplante'

export { placasTibiais }

/** Esquema em unidades gráficas da foto do catálogo, p. 14. Não participa das medidas. */
function FacePlaca({ p }: { p: PlacaTibial }) {
  const l = p.linha.nome === 'TrauLocking L'
  const altura = 37 + p.furos * 10
  return <svg width="76" height="108" viewBox={`0 0 64 ${altura}`} role="img" aria-label={`Face sem escala, ${p.rotulo}`}>
    <g transform={p.lado === 'direita' ? 'translate(64 0) scale(-1 1)' : undefined} fill="#e0f2fe" stroke="#03618b" strokeWidth="1.4">
      <path d={`M27 ${altura - 10} L27 40 Q27 33 21 19 L33 19 Q39 33 37 40 L37 ${altura - 10} Q32 ${altura + 2} 27 ${altura - 10}Z`} />
      <path d={l ? 'M21 32 Q9 18 29 8 Q41 2 54 4 A8 8 0 0 1 54 20 Q31 18 35 32' : 'M21 32 Q17 21 10 21 A8 8 0 0 1 10 5 Q30 1 49 5 A8 8 0 0 1 49 21 Q32 20 35 32'} />
      <g fill="white">
        {(l ? [[24, 19], [38, 13], [53, 12]] : [[10, 13], [29, 11], [49, 13]]).map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.6" />)}
        {Array.from({ length: p.furos }, (_, i) => <rect key={i} x="29.5" y={34 + 10 * i} width="5" height={i % 2 ? 7 : 5} rx="2.5" />)}
      </g>
    </g>
  </svg>
}

export function useCatalogoPlaca(caso: string, ativo: boolean, lado?: 'Esquerdo' | 'Direito', aoTrocar?: () => void) {
  const [escolha, definir] = useState<{ caso: string; id: number }>()
  useEffect(() => { definir(undefined) }, [caso, ativo])
  const mudar = (id: number) => { definir({ caso, id }); aoTrocar?.() }
  const padrao = lado ? primeiraPlaca(lado) : 0
  const valor = ativo && escolha?.caso === caso ? escolha.id : padrao
  const p = ativo ? placaPorCodigo(valor) : undefined
  const divergente = (t: PlacaTibial) => lado && (lado === 'Esquerdo') !== (t.lado === 'esquerda')
  const ordem = (t: PlacaTibial) => (divergente(t) ? 2 : 0) + Number(t.sobConsulta)
  const itens = [...placasTibiais].sort((a, b) => ordem(a) - ordem(b)).map(t => ({
    id: Number(t.codigo), fabricante: t.linha.fabricante, linha: t.linha.nome,
    tamanho: `${t.lado} · ${t.furos} furos · ${t.comprimentoMm} mm · ${t.codigo}${t.sobConsulta ? '*' : ''}`,
  }))
  itens.push({ id: 0, fabricante: 'Genérico (forma aproximada)', linha: 'Placa de suporte', tamanho: 'Sem referência comercial' })
  const aviso = p && divergente(p) ? `Confira o lado. A placa é ${p.lado} e o joelho do exemplo é ${lado?.toLowerCase()}.` : ''
  const linhas = ativo ? [...linhasPlaca(p), ...(aviso ? [aviso] : [])] : []
  const painel = ativo && <section>
    <SeletorImplante titulo="Placa tibial" itens={itens} valor={valor} aoMudar={mudar} />
    {aviso && <p role="alert" className="v-aviso">{aviso}</p>}
    {p && <>
      <div className="v-nota" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <div><FacePlaca p={p} /><div style={{ textAlign: 'center' }}>Sem escala</div></div>
        <div><b>{p.linha.nome} · {p.codigo}</b><br />{p.comprimentoMm} mm de comprimento · {p.linha.espessuraMm} mm de espessura<br />
          <a href={p.linha.url} target="_blank" rel="noreferrer">Catálogo p. {p.linha.pagina}</a> · <a href={p.linha.urlMaterial} target="_blank" rel="noreferrer">Instruções p. 43</a><br />
          {avisoTrauLocking} <span className="v-semfonte">conferir</span></div>
      </div>
      <details className="v-mais"><summary>Material, parafusos e disponibilidade</summary><div>
        <p className="v-nota">{p.linha.material} (instruções p. {p.linha.paginaMaterial}) · Anvisa {p.linha.anvisa}. Distribuidora <a href={p.linha.urlDistribuidora} target="_blank" rel="noreferrer">{p.linha.distribuidora}</a>. * Venda sob consulta.</p>
        <p className="v-nota">TrauLocking Ø 3,50 T10 (instruções p. 54) em mm — {comprimentosTrauLocking35.join(', ')}. A lista não confirma a compatibilidade por furo. Os parafusos do plano são genéricos.</p>
      </div></details>
    </>}
  </section>
  return { painel, linhas, referencia: p, limpar: () => mudar(padrao) }
}

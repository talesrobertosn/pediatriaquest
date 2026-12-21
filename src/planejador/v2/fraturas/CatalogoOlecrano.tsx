import { CATALOGO_OLE, PLACA_OLE_INICIAL, SITE_OLE, parafusosOleMm, placaOle, placasOlecrano, type PlacaOle } from '../../nucleo/implantes/placasOlecrano'
import { dist, ponto, sub, vec, type Vec } from '../../nucleo/geometria'
import { Etiqueta, MOLDE, Molde } from '../VisorSvg'
import { SeletorImplante } from '../moldes/SeletorImplante'
import { facesOlecrano, perfil66 } from '../moldes/olecranoFormas'

export function CatalogoOlecrano({ valor, aoMudar }: { valor: number; aoMudar: (id: number) => void }) {
  const item = placaOle(valor)
  if (!item) return <button type="button" onClick={() => aoMudar(PLACA_OLE_INICIAL)}>
    Código ausente do catálogo. Abrir a placa do exemplo
  </button>
  const face = facesOlecrano[item.id]
  return <div>
    <SeletorImplante titulo="Placa dorsal do olécrano" itens={placasOlecrano} valor={valor} aoMudar={aoMudar} />
    {face && <>
      <svg width="100%" height="52" viewBox={`0 0 ${face.h} ${face.w}`} role="img" aria-label={`Vista dorsal de catálogo, ${item.codigo}, sem escala`}>
        <path transform={`translate(0 ${face.w}) rotate(-90)`} d={face.d} fill="#376f83" fillRule="evenodd" />
      </svg>
      <p className="v-nota"><b>{item.codigo}</b> · Vista dorsal sem escala. {item.perfil
        ? <>Na imagem, perfil do <a href={SITE_OLE} target="_blank" rel="noreferrer">modelo 3D da Medartis</a>.</>
        : 'Na imagem, só o comprimento nominal. Perfil desta peça indisponível.'}</p>
      <p className="v-nota">Confirme o lado da ulna e a escala. <a href={`${CATALOGO_OLE}#page=${item.pagina}`} target="_blank" rel="noreferrer">Catálogo APTUS, p. {item.pagina}</a>.</p>
      <details className="v-nota"><summary>Placa e parafusos da linha</summary>
        <p>Espessura de 1,6 a 3,75 mm e largura de 10,5 a 12,5 mm. As faixas descrevem a linha.</p>
        <p>Corticais A-5800 e TriLock A-5850 de 2,8 mm. Comprimentos em mm segundo o <a href={`${CATALOGO_OLE}#page=89`} target="_blank" rel="noreferrer">catálogo, p. 89</a>.</p>
        <p>{parafusosOleMm.join(' · ')}</p>
        <p>Os três furos do coronoide têm trajetórias próprias. Sem ângulos numéricos confirmados, o molde omite os parafusos. Medartis, Dorsal Olecranon System 2.8, p. 5.</p>
      </details>
    </>}
  </div>
}

/** A fixa o início e B dá a direção. A cortical anterior define a face interna mesmo com a imagem espelhada. */
export function geometriaPlacaOle(a: Vec, b: Vec, anterior: Vec, mmPx: number, item: PlacaOle) {
  const n = dist(a, b)
  if (!(n > 0 && mmPx > 0 && Number.isFinite(n) && Number.isFinite(mmPx))) return null
  const u = vec((b.x - a.x) / n, (b.y - a.y) / n)
  const v = vec(-u.y, u.x)
  const sinal = Math.sign(ponto(v, sub(a, anterior)))
  if (!sinal) return null
  return { comprimentoPx: item.comprimento / mmPx, transform: `matrix(${u.x} ${u.y} ${sinal * v.x} ${sinal * v.y} ${a.x} ${a.y})` }
}

export function DesenhoPlacaOle({ p, id, mmPx, k }: { p: Record<string, Vec>; id: number; mmPx: number; k: number }) {
  const item = placaOle(id)
  const g = item && geometriaPlacaOle(p.placaA, p.placaB, p.cantA, mmPx, item)
  if (!item || !g) return null
  const escala = 1 / (16 * mmPx)
  return <>
    <g transform={g.transform}>
      {item.perfil
        ? <g transform={`scale(${escala}) translate(-11 -106)`}><Molde d={perfil66} k={k / escala} cor={MOLDE.ciano} /></g>
        : <Molde d={`M0 0H${g.comprimentoPx} M0 ${-5 * k}v${10 * k} M${g.comprimentoPx} ${-5 * k}v${10 * k}`} k={k} cor={MOLDE.ciano} tracejado veu={0} />}
    </g>
    <Etiqueta referencia={['olecrano', item.codigo]} p={vec(p.placaA.x, p.placaA.y + 35 * k)} k={k} cor={MOLDE.ciano}>
      {item.codigo} · {item.comprimento} mm{item.perfil ? '' : ' · só comprimento'}
    </Etiqueta>
  </>
}

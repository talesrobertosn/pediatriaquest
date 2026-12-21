import { medio, vec, type Vec } from '../../nucleo/geometria'
import { fimPhilos, PDF_PHILOS, PLACAS_UMERO, placaPhilos, type PlacaPhilos } from '../../nucleo/philos'
import { Etiqueta, MOLDE } from '../VisorSvg'
import { SeletorImplante } from './SeletorImplante'

/** Miniatura sem escala, redesenhada na projeção oblíqua da foto da família na p. 1.
 * As coordenadas abaixo pertencem à ilustração. Não entram na geometria da AP. */
function PerfilCatalogo({ longa }: { longa: boolean }) {
  const contorno = longa
    ? 'M19 60 Q19 38 65 38 H413 Q461 38 576 15 C690 -8 719 12 722 70 Q724 90 697 90 C615 81 589 118 470 104 L401 98 H83 Q19 94 19 60 Z'
    : 'M24 93 Q22 62 89 63 H237 Q300 63 433 38 C547 17 572 39 575 98 Q576 132 540 123 C475 113 411 157 287 133 L224 123 H91 Q22 120 24 93 Z'
  const aberturas = longa
    ? [[103, 57, 33], [205, 57, 33], [306, 57, 33], [407, 57, 33], [506, 73, 12], [544, 51, 19], [589, 73, 13], [651, 58, 16], [690, 62, 15]]
    : [[82, 84, 23], [155, 84, 23], [242, 84, 37], [334, 100, 14], [383, 78, 22], [425, 102, 14], [498, 84, 16], [540, 92, 15]]
  return <figure style={{ margin: '8px 0' }}>
    <svg aria-hidden="true" viewBox={longa ? '0 0 744 120' : '0 18 598 135'} style={{ width: '100%', maxHeight: 58 }}>
      <path d={contorno} fill="#cfdee6" stroke="#345469" strokeWidth={5} />
      {aberturas.map(([cx, cy, rx]) => <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={10} fill="#fff" stroke="#345469" strokeWidth={4} />)}
    </svg>
    <figcaption>Exemplo da linha no catálogo, sem escala. Veja o número de furos no tamanho escolhido.</figcaption>
  </figure>
}

export function SeletorPhilos({ valor, aoMudar }: { valor: number; aoMudar: (id: number) => void }) {
  const placa = placaPhilos(valor)
  return <>
    <SeletorImplante titulo="Placa proximal do úmero" itens={PLACAS_UMERO} valor={valor} aoMudar={aoMudar} />
    {placa ? <div style={{ fontSize: 13, lineHeight: 1.45, marginBlock: 8 }}>
      <strong>{placa.codigo} · {placa.furos} furos diafisários</strong>
      <div><a href={PDF_PHILOS + '#page=1'} target="_blank" rel="noreferrer">DePuy Synthes · L182.660S, p. 1 (PDF)</a></div>
      <PerfilCatalogo longa={placa.linha.includes('Long')} />
      <p>Na AP, a linha mede o comprimento de catálogo. Confira a escala. A espessura, as posições dos furos e as trajetórias dos parafusos não estão cotadas nesta fonte.</p>
      <details><summary>Parafusos do conjunto</summary>
        Stardrive de bloqueio Ø 3,5 mm, de 10 a 60 mm, em passos de 2 mm. Consulte os itens 10 e 11 e 30 a 53 nas páginas 1 a 3. O catálogo não determina o comprimento para este caso.
      </details>
    </div> : <p className="v-aviso">Genérico (forma aproximada). Os furos e trajetórias simulados são uma regra do modelo, sem fonte. <span className="v-conferir">conferir</span></p>}
  </>
}

/** Linha de extensão longitudinal em AP. Traço e batentes são tamanhos de tela, sem cotas transversais. */
export function ExtensaoPhilos({ placa, a, b, mmPx, k }: { placa: PlacaPhilos; a: Vec; b: Vec; mmPx: number; k: number }) {
  const fim = fimPhilos(a, b, mmPx, placa)
  if (!fim) return null
  const centro = medio(a, fim)
  const angulo = Math.atan2(fim.y - a.y, fim.x - a.x) * 180 / Math.PI
  const cota = placa.linha + ' · ' + placa.comprimento + ' mm'
  return <g aria-label={'Comprimento de catálogo · ' + cota}>
    {[MOLDE.halo, MOLDE.ciano].map((cor, i) => <g key={cor} stroke={cor} strokeWidth={(i ? 3 : 6) * k} strokeLinecap="round">
      <line x1={a.x} y1={a.y} x2={fim.x} y2={fim.y} />
      {[a, fim].map((p, j) => <line key={j} x1={p.x} y1={p.y - 9 * k} x2={p.x} y2={p.y + 9 * k} transform={`rotate(${angulo} ${p.x} ${p.y})`} />)}
    </g>)}
    <Etiqueta referencia={null} fim p={vec(centro.x - 12 * k, centro.y - 17 * k)} k={k} cor={MOLDE.ciano}>{placa.fabricante} · {placa.codigo}</Etiqueta>
    <Etiqueta referencia={['umero-proximal', placa.linha.includes('Long') ? 'philos-long' : 'philos']} fim p={vec(centro.x - 12 * k, centro.y)} k={k} cor={MOLDE.ciano}>{cota}</Etiqueta>
  </g>
}

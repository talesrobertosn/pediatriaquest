import { Ladrilho } from '../casca/Marca'
import { NOME_METODO } from '../nucleo/calibracao'
import { haste as modeloHaste } from '../nucleo/implantes'
import type { Avaliacao, Plano } from '../nucleo/plano'

/** Versão do motor citada no relatório (muda quando uma conta muda). */
export const VERSAO_MOTOR = 'quadril-2d 1.0 (dez/2026)'

const arred = (v: number, casas: number) => { const r = Number(v.toFixed(casas)); return Object.is(r, -0) ? 0 : r }
const num = (v: number | undefined, casas = 1, suf = '') =>
  v === undefined || Number.isNaN(v) ? '—' : `${arred(v, casas) < 0 ? '−' : ''}${Math.abs(arred(v, casas)).toFixed(casas).replace('.', ',')}${suf}`
const sinal = (v: number | undefined, suf = ' mm') =>
  v === undefined || Number.isNaN(v) ? '—' : `${arred(v, 1) > 0 ? '+' : arred(v, 1) < 0 ? '−' : ''}${Math.abs(arred(v, 1)).toFixed(1).replace('.', ',')}${suf}`

interface Props {
  planos: { id: string; plano: Plano; av: Avaliacao }[]
  ativo: string
  imagemUrl: string | null
  nomeImagem: string
  aoFechar: () => void
}

/** Relatório do planejamento para imprimir ou salvar em PDF (pelo diálogo de impressão do navegador). */
export function Relatorio({ planos, ativo, imagemUrl, nomeImagem, aoFechar }: Props) {
  const atual = planos.find((p) => p.id === ativo)!
  const { plano, av } = atual
  const op = plano.lado, contra = op === 'D' ? 'E' : 'D'
  const u = av.calibrada ? ' mm' : ' px'
  const linhas: [string, string, string][] = [
    ['Offset femoral', num(av.pre[op].offsetFemoralMm, 1, u), num(av.pre[contra].offsetFemoralMm, 1, u)],
    ['Offset acetabular', num(av.pre[op].offsetAcetabularMm, 1, u), num(av.pre[contra].offsetAcetabularMm, 1, u)],
    ['Offset global', num(av.pre[op].offsetGlobalMm, 1, u), num(av.pre[contra].offsetGlobalMm, 1, u)],
    ['Diâmetro da cabeça', num(av.pre[op].raioMm !== undefined ? av.pre[op].raioMm! * 2 : undefined, 1, u), num(av.pre[contra].raioMm !== undefined ? av.pre[contra].raioMm! * 2 : undefined, 1, u)],
    ['Ângulo cervicodiafisário', num(av.pre[op].ccdGraus, 0, '°'), num(av.pre[contra].ccdGraus, 0, '°')],
    ['Sharp', num(av.pre[op].sharpGraus, 0, '°'), num(av.pre[contra].sharpGraus, 0, '°')],
    ['Centro-borda (Wiberg)', num(av.pre[op].wibergGraus, 0, '°'), num(av.pre[contra].wibergGraus, 0, '°')],
    ['Altura do centro de rotação (acima da linha interlágrimas)', num(av.pre[op].alturaCentroMm, 1, u), num(av.pre[contra].alturaCentroMm, 1, u)],
    ['Distância horizontal do centro à lágrima', num(av.pre[op].offsetAcetabularMm, 1, u), num(av.pre[contra].offsetAcetabularMm, 1, u)],
    ['Canal Flare Index (Noble 1988)', num(av.pre[op].canal?.cfi, 1), num(av.pre[contra].canal?.cfi, 1)],
    ['Razão canal-calcar (Dorr 1993)', num(av.pre[op].canal?.razaoCanalCalcar, 2), num(av.pre[contra].canal?.razaoCanalCalcar, 2)],
    ['Tipo de Dorr (educacional)', av.pre[op].canal?.dorr ?? '—', av.pre[contra].canal?.dorr ?? '—'],
  ]
  const h = plano.haste ? modeloHaste(plano.haste.modelo) : undefined
  return (
    <div className="relatorio-fundo" role="dialog" aria-modal="true" aria-label="Relatório do planejamento">
      <div className="relatorio-acoes">
        <button className="primario" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
        <button onClick={aoFechar}>Fechar</button>
      </div>
      <article className="relatorio">
        <header>
          <div className="relatorio-marca"><Ladrilho tamanho={32} /><div><b>OrtoQuestões Surgical Planner</b><span>Planejamento de artroplastia total do quadril · relatório educacional</span></div></div>
          <dl>
            <div><dt>Plano</dt><dd>{plano.nome}</dd></div>
            <div><dt>Lado operado</dt><dd>{op === 'D' ? 'Direito' : 'Esquerdo'}</dd></div>
            <div><dt>Imagem</dt><dd>{nomeImagem || '—'}</dd></div>
            <div><dt>Gerado em</dt><dd>{new Date().toLocaleString('pt-BR')}</dd></div>
          </dl>
        </header>

        {imagemUrl && <figure><img src={imagemUrl} alt="Radiografia com o plano desenhado" /><figcaption>Plano desenhado sobre a imagem. Implantes genéricos educacionais.</figcaption></figure>}

        <section>
          <h2>Calibração</h2>
          <p><b>{av.calibrada ? `Por ${NOME_METODO[plano.calibracao.metodo]}` : 'Sem calibração'}</b>{av.calibrada && ` · ${plano.calibracao.mmPorPx.toFixed(3).replace('.', ',')} mm/px · confiança ${plano.calibracao.confianca}`}</p>
          <p className="relatorio-nota">{plano.calibracao.descricao}</p>
        </section>

        <section>
          <h2>Medidas pré-operatórias</h2>
          <table>
            <thead><tr><th /><th>{op === 'D' ? 'Direito' : 'Esquerdo'} (operado)</th><th>{contra === 'D' ? 'Direito' : 'Esquerdo'}</th></tr></thead>
            <tbody>{linhas.map(([n, a, b]) => <tr key={n}><td>{n}</td><td>{a}</td><td>{b}</td></tr>)}</tbody>
          </table>
          <p className="relatorio-nota">Dorr: A &lt; 0,5; B 0,5 a 0,75; C &gt; 0,75 (razão canal-calcar; classificação educacional, não indica a haste). Noble: CFI normal 3,0 a 4,7; &lt; 3,0 cano de chaminé; &gt; 4,7 taça de champanhe.</p>
          <p>Discrepância pré-operatória: <b>{sinal(av.discrepanciaPreMm, u)}</b> <span className="relatorio-nota">(+ = lado operado mais longo)</span></p>
        </section>

        <section>
          <h2>Componentes (genéricos, educacionais)</h2>
          <table>
            <tbody>
              <tr><td>Cúpula</td><td>{plano.cupula ? `${plano.cupula.tamanho}, inclinação ${plano.cupula.inclinacao}°` : '—'}</td></tr>
              <tr><td>Haste</td><td>{plano.haste && h ? `${h.nome}, tamanho ${plano.haste.tamanho}, ${plano.haste.variante === 'ho' ? 'high offset' : 'standard'}` : '—'}</td></tr>
              <tr><td>Colo e cabeça</td><td>{plano.haste ? `colo ${sinal(plano.haste.colo)}, cabeça ${plano.haste.cabecaMm} mm` : '—'}</td></tr>
              <tr><td>Centro de rotação após a cúpula</td><td>{av.cupula ? `${num(av.cupula.alturaCentroMm, 1, u)} acima da linha; ${num(av.cupula.distanciaLagrimaMm, 1, u)} da lágrima (antes: ${num(av.pre[op].alturaCentroMm, 1, u)} e ${num(av.pre[op].offsetAcetabularMm, 1, u)})` : '—'}</td></tr>
              <tr><td>Corte do colo</td><td>{av.haste?.distanciaCorteTrocanterMm !== undefined ? `${num(av.haste.distanciaCorteTrocanterMm, 1, ' mm')} acima do trocânter menor` : '—'}</td></tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2>Resultado previsto</h2>
          <table>
            <thead><tr><th>Plano</th><th>Δ comprimento</th><th>Discrepância residual</th><th>Offset global</th></tr></thead>
            <tbody>{planos.map((p) => (
              <tr key={p.id} className={p.id === ativo ? 'ativo' : ''}><td>{p.plano.nome}</td><td>{sinal(p.av.reducao?.deltaComprimentoMm, u)}</td><td>{sinal(p.av.reducao?.discrepanciaResidualMm, u)}</td><td>{num(p.av.reducao?.offsetGlobalMm, 1, u)}</td></tr>
            ))}</tbody>
          </table>
          {av.alertas.length > 0 && <><h3>Alertas</h3><ul>{av.alertas.map((a) => <li key={a}>{a}</li>)}</ul></>}
        </section>

        <section className="relatorio-limites">
          <h2>Limitações</h2>
          <ul>
            <li>Ferramenta educacional: não é dispositivo médico e não foi validada clinicamente.</li>
            <li>Implantes paramétricos genéricos; não correspondem a nenhum produto comercial nem servem para escolher implante real.</li>
            <li>Planejamento 2D numa projeção AP: rotação do fêmur, anteversão e inclinação pélvica alteram as medidas.</li>
            <li>Não prevê estabilidade, tensão de partes moles, impacto ou resultado funcional.</li>
            <li>As medidas em milímetros dependem da calibração descrita acima.</li>
          </ul>
          <p className="relatorio-nota">Referências: Meermans G et al., 2011 (discrepância pelo centro da cabeça); Lewinnek GE et al., 1978; Dorr LD et al., 1993; Noble PC et al., 1988. Motor de cálculo: {VERSAO_MOTOR}.</p>
        </section>
      </article>
    </div>
  )
}

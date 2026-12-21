import type { PlanoATJ } from '../../nucleo/atj'
import { avaliarCriterios } from '../laudo/criterios'
import { compararRKA, CRITERIOS_HTO, EIXO_JOELHO } from '../laudo/criteriosJoelho'

const numero = (v: number) => v.toFixed(2).replace('.', ',').replace('-', '−')

export function EvidenciaEixo() {
  const { fonte, faixa, acordo, medidas } = EIXO_JOELHO
  return <div className="v-nota">
    <strong>Panorâmica AP em carga · conferir</strong>
    <p>Inclua quadril, joelho e tornozelo. Confira se a patela está centralizada entre os côndilos e se o joelho está estendido.</p>
    <details>
      <summary>Referências e variação entre leitores</summary>
      <p>Para mLDFA e mMPTA, a faixa anatômica usada é {faixa.join(' a ')}° (<a href={fonte.url} target="_blank" rel="noreferrer">{fonte.titulo}</a>).</p>
      <p>Dois leitores discordaram do tipo CPAK em 20% dos casos. Confira os pontos perto das divisões. Os limites de concordância de 95% no estudo foram</p>
      <ul>{medidas.map(m => <li key={m.nome}>{m.nome} de {numero(m.minimo)}° a {numero(m.maximo)}°</li>)}</ul>
      <p>O estudo usou centros subcondrais tibiais. Aqui, alinhe as bordas à tangente articular para medir também a linha de carga. Não aplique essas diferenças como correção.</p>
      <a href={acordo.url} target="_blank" rel="noreferrer">{acordo.titulo}, {acordo.pagina}</a>
    </details>
  </div>
}

export function EvidenciaHTO({ mpta }: { mpta: number }) {
  const r = avaliarCriterios(CRITERIOS_HTO, { mpta })
  const { fonte, aplicacao } = r.conjunto
  return <p className={r.fora.length ? 'v-aviso' : 'v-nota'}>
    {r.fora.length > 0 && <strong>mMPTA previsto acima de 95°. Confira a contribuição femoral e a interlinha. </strong>}
    {aplicacao} <a href={fonte.url} target="_blank" rel="noreferrer">Feucht, tabelas 4–5</a> · conferir
  </p>
}

export function EvidenciaATJ({ plano }: { plano: PlanoATJ }) {
  const r = compararRKA(plano)
  return <div className="v-nota">
    <p>O eixo previsto supõe JLCA de 0°. A imagem não avalia a estabilidade ligamentar. Espessuras iniciais do molde · regra do modelo, sem fonte · conferir.</p>
    {r && <details>
      <summary>Limites do alinhamento restrito · conferir</summary>
      <ul>{r.linhas.map(l => <li key={l.criterio.id}>{l.criterio.rotulo} · {l.valor === undefined ? 'pendente' : numero(l.valor) + '°'} ({l.criterio.limiteTexto}){l.fora && ' · fora do limite'}</li>)}</ul>
      <a href={r.conjunto.fonte.url} target="_blank" rel="noreferrer">{r.conjunto.fonte.titulo}, {r.conjunto.fonte.pagina}</a>
    </details>}
  </div>
}

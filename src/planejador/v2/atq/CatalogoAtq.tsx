import { useState } from 'react'
import {
  AVISO_CATALOGO, DISTRIBUIDORA, daEmpresa, LINHAS, NAO_PUBLICADO, PECAS, ROTULO, avisosCatalogo, fonteRegistro, fontes, linhaDa,
  linhasCatalogo, mm, referencia, resolver, type Peca, type Selecao,
} from '../../nucleo/implantes/catalogo'
import './catalogoAtq.css'

function Dados({ tipo, selecao }: { tipo: Peca; selecao: Selecao }) {
  const escolhido = resolver(tipo, selecao[tipo])
  if (!escolhido) return null
  const { linha: l, tamanho: t } = escolhido
  const pares: [string, string][] = [
    ['Código', t.codigo ?? NAO_PUBLICADO],
    ...(tipo === 'haste' || tipo === 'cúpula' ? [['Fixação', l.fixacao ?? NAO_PUBLICADO] as [string, string]] : []),
  ]
  if (tipo === 'haste') {
    pares.push(['Comprimento', mm(t.comprimentoMm)], ['Offset', t.conflito ? 'conferir' : mm(t.offsetMm)],
      ['Ângulo colo-diáfise', t.anguloColoDiafiseGraus ? t.anguloColoDiafiseGraus + '°' : NAO_PUBLICADO],
      ['Largura proximal', mm(t.larguraProximalMm)], ['Largura distal', mm(t.larguraDistalMm)],
      ['Comprimento do colo', mm(t.comprimentoColoMm)], ['Altura do colo', mm(t.alturaColoMm)])
    if (t.diametroMm) pares.push(['Diâmetro nominal', mm(t.diametroMm)])
    if (t.offsetVerticalMm != null) pares.push(['Offset vertical', mm(t.offsetVerticalMm)])
    if (t.ajusteComprimentoMm != null) pares.push(['Ajuste de comprimento', mm(t.ajusteComprimentoMm)])
  } else if (tipo === 'cabeça') {
    pares.push(['Diâmetro', mm(t.diametroMm)], ['Colo', t.tamanho.includes('Std') ? 'Std' : mm(t.offsetCabecaMm)])
    if (t.comSaia != null) pares.push(['Saia', t.comSaia ? 'Sim' : 'Não'])
  } else {
    pares.push(['Diâmetro externo', mm(t.diametroExternoMm)], ['Diâmetro interno', mm(t.diametroInternoMm)])
    if (t.grupo) pares.push(['Grupo', t.grupo])
    if (t.cabecasPolietilenoMm) pares.push(['Cabeças com polietileno', t.cabecasPolietilenoMm.map(mm).join(' / ')])
  }
  if (l.cone) pares.push(['Cone', l.cone])
  if (l.anvisa) pares.push(['Anvisa', l.anvisa])
  return <>
    <dl>{pares.map(([nome, valor]) => <div key={nome}><dt>{nome}</dt><dd>{valor}</dd></div>)}</dl>
    {l.observacao && <p className="v-nota">{l.observacao}</p>}
    <div className="cat-fontes">{fontes(l).map(f => <a key={f.assunto} href={f.url + '#page=' + f.pagina} target="_blank" rel="noreferrer">{f.assunto} · p. {f.pagina}</a>)}
      {l.baseDados && <a href={fonteRegistro(l, t)} target="_blank" rel="noreferrer">{l.baseDados}{t.udi ? ' ' + t.udi : ' (CSV grande)'}</a>}
      {l.urlCodigos && <a href={l.urlCodigos} target="_blank" rel="noreferrer">Códigos da Anvisa (CSV grande)</a>}
      <span>Consulta em {l.data.split('-').reverse().join('/')}</span></div>
  </>
}

interface Props { selecao: Selecao; mudar: (s: Selecao) => void; escala: boolean }

export function SeletorCatalogo({ selecao, mudar, escala }: Props) {
  const [tipo, setTipo] = useState<Peca>('haste')
  const escolha = selecao[tipo], linha = linhaDa(tipo, escolha)
  const linhas = LINHAS.filter(l => l.tipo === tipo)
  const empresas = [...new Set(linhas.map(l => l.fabricante))]
  const opcoes = linhas.filter(l => daEmpresa(l, escolha?.empresa))
  const viaSuprimed = escolha?.empresa === DISTRIBUIDORA.nome
  const tamanho = linha?.tamanhos.find(t => referencia(t) === escolha?.referencia)
  const avisos = avisosCatalogo(selecao)
  return <section className="cat-atq" aria-label="Catálogo de fabricantes">
    <div className="cat-tipos">{PECAS.map(p => <button type="button" key={p} aria-pressed={tipo === p} onClick={() => setTipo(p)}>
      {ROTULO[p]}{resolver(p, selecao[p]) && <small>{selecao[p]?.empresa} · {resolver(p, selecao[p])?.tamanho.tamanho}</small>}
    </button>)}</div>
    <label>Empresa<select value={escolha?.empresa ?? ''} onChange={e => mudar({ ...selecao, [tipo]: e.target.value ? { empresa: e.target.value } : undefined })}>
      <option value="">Sem seleção</option>
      <option value={DISTRIBUIDORA.nome}>{DISTRIBUIDORA.nome} · distribuidora</option>{empresas.map(e => <option key={e}>{e}</option>)}
    </select></label>
    {viaSuprimed && <p className="v-nota"><a href={DISTRIBUIDORA.url} target="_blank" rel="noreferrer">Catálogo Suprimed</a> · {opcoes.length
      ? 'A distribuidora cita a família. Confira a versão e o código da Víncula no rótulo.'
      : 'Modelo de cúpula não publicado. Consulte a empresa indicada no rótulo.'}</p>}
    <label>Linha<select disabled={!opcoes.length} value={linha?.id ?? ''} onChange={e => mudar({ ...selecao, [tipo]: { empresa: escolha?.empresa, linha: e.target.value } })}>
      <option value="">{viaSuprimed && !opcoes.length ? NAO_PUBLICADO : 'Escolha a linha'}</option>{opcoes.map(l =>
        <option key={l.id} value={l.id}>{viaSuprimed && l.fabricante + ' · '}{l.nome}</option>)}
    </select></label>
    <label>Tamanho<select disabled={!linha} value={escolha?.referencia ?? ''} onChange={e =>
      mudar({ ...selecao, [tipo]: { empresa: escolha?.empresa, linha: linha?.id, referencia: e.target.value } })}>
      <option value="">Escolha o tamanho</option>{linha?.tamanhos.map(t =>
        <option key={referencia(t)} value={referencia(t)}>{t.tamanho}{t.codigo && ' · ' + t.codigo}</option>)}
    </select></label>
    {tamanho?.colos?.length && <label>Variação de colo<select value={escolha?.colo ?? ''} onChange={e =>
      mudar({ ...selecao, [tipo]: { ...escolha, colo: e.target.value === '' ? undefined : Number(e.target.value) } })}>
      <option value="">Escolha o colo</option>{tamanho.colos.map(c =>
        <option key={c.variacaoMm} value={c.variacaoMm}>{c.variacaoMm > 0 && '+'}{mm(c.variacaoMm)}</option>)}
    </select></label>}
    {!escala && <p className="v-aviso">Calibre com uma referência real para sobrepor o molde.</p>}
    {avisos.length > 0 && <ul role="status" className="v-aviso">{avisos.map(a => <li key={a}>{a}</li>)}</ul>}
    <Dados tipo={tipo} selecao={selecao} />
    <p className="v-nota">{AVISO_CATALOGO} Os traços mostram apenas as cotas disponíveis. A cabeça usa o centro da cúpula como referência. Confira a compatibilidade dos componentes.</p>
  </section>
}

export function LaudoCatalogo({ selecao }: Pick<Props, 'selecao'>) {
  return <section className="cat-atq"><h3>Componentes planejados · conferir</h3>
    {linhasCatalogo(selecao).map(l => <p className="v-nota" key={l}>{l}</p>)}
  </section>
}

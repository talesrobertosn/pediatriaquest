/**
 * O laudo do passo final (DIRETOR, seção 3): Síntese → Resultados (régua de faixa, cor sempre com a palavra) →
 * Classificação sugerida → O que os livros descrevem (fonte ao toque, nunca ordem) → Termos → Copiar para o
 * prontuário. No pós-operatório, a "Avaliação pós-operatória" do implante vem antes de tudo.
 * Em Só medir os cartões aparecem primeiro, antes dos critérios de comparação.
 * Só lê os cartões que a tela já calculou; nada é recalculado.
 */
import { isValidElement, useState, type ReactNode } from 'react'
import { alertaGota, avaliarLaudo, regua, rotStatus, fmt, unidade, type ClassifAvaliada, type FonteCitada, type ItemAvaliado, type LinhaLaudo, type ResultadoLaudo } from './avaliar'
import { textoReferencia } from './referencias'
import { podeCompararLinha, referenciaLinha, textoProntuario } from './prontuario'
import { BotaoProntuario } from './CopiarProntuario'
import { apresentarMedida, AVISO_CRITERIOS, linhaProntuarioCriterios, type ResultadoCriterios } from './criterios'
import { contextoDe, ehPosOp, laudoDe } from './dados'
import { TERMOS } from './glossario'
import { ComTermos, TermoG } from './Termo'
import { Figura, figuraDaClasse, fonteDaFigura } from './figuras'
import { PREFIXO, useEstadoSessao } from '../salvos'
import type { MedidaLida, Status } from './tipos'
import { ReferenciasTratamento } from './ReferenciasTratamento'
import './laudo.css'

/** o cartão da tela (rótulo pode ser um nó: <Termo t="Offset" />) → o que o laudo lê */
interface CartaoTela { valorExato?: number; faixa?: string; rot: ReactNode; val: string; un?: string; nota?: string; ajuda?: { id: string } }
function textoDe(n: ReactNode): string {
  if (typeof n === 'string' || typeof n === 'number') return String(n)
  if (Array.isArray(n)) return n.map(textoDe).join('')
  if (isValidElement(n)) { const p = n.props as { t?: string; children?: ReactNode }; return p.t ?? textoDe(p.children) }
  return ''
}
/** "Rótulo: 12,3 mm" de cada cartão com valor, para o texto do prontuário dos módulos sem laudo com faixas. */
export function medidasEmTexto(chave: string, ms: CartaoTela[], exemplo = false): string[] {
  return lerCartoes(ms).filter((m) => m.val && m.val !== '—').map((m) =>
    `${m.rot}: ${m.val}${unidade(m.un ?? '')} · ${textoReferencia(chave, m, exemplo)}`)
}
export const lerCartoes = (ms: CartaoTela[]): MedidaLida[] => ms.map((m) => ({ id: m.ajuda?.id, faixa: m.faixa, rot: textoDe(m.rot), val: m.val, valorExato: m.valorExato, un: m.un, nota: m.nota }))

interface EstadoLaudo { contexto: Record<string, string>; escolhas: Record<string, string>; lado: '' | 'D' | 'E'; completo: boolean }
const chaveEstado = (chave: string) => `v2:${chave}:laudo`
function criteriosAplicaveis(e: EstadoLaudo, criterios?: ResultadoCriterios | null) {
  return e.escolhas['ao-ota'] === 'A3' && criterios?.conjunto.id === 'tt-parede-lateral' ? null : criterios
}
const inicialDe = (chave: string, lado: '' | 'D' | 'E' = ''): EstadoLaudo => ({ contexto: contextoDe(chave), escolhas: {}, lado, completo: false })

function resultado(chave: string, medidas: MedidaLida[], escalaExemplo: boolean, e: EstadoLaudo): ResultadoLaudo | null {
  const d = laudoDe(chave)
  return d && avaliarLaudo(d, medidas, { contexto: e.contexto, escolhas: e.escolhas, escalaExemplo, posOp: ehPosOp(chave) })
}

/** Texto do laudo para o relatório e o PDF (mesmas escolhas que a pessoa fez na tela). */
export function linhasDoLaudo(chave: string, cartoes: CartaoTela[], escalaExemplo: boolean, completo = true): string[] {
  let e = inicialDe(chave)
  try { const s = sessionStorage.getItem(PREFIXO + chaveEstado(chave)); if (s) e = { ...e, ...JSON.parse(s) } } catch { /* sem sessão */ }
  const r = resultado(chave, lerCartoes(cartoes), escalaExemplo, e)
  if (!r) return []
  const t = textoProntuario(r, { data: new Date(), lado: e.lado, completo, pos: ehPosOp(chave) })
  return completo ? ['', 'Laudo (a conferir):', ...t.split('\n')] : [`Laudo (a conferir): ${t}`]
}

/** O texto curto do prontuário com as escolhas já feitas na tela (lado, contexto), para o menu Salvar e exportar. */
export function textoDoLaudo(chave: string, cartoes: CartaoTela[], escalaExemplo: boolean, o: { ladoPadrao?: '' | 'D' | 'E'; incidencia?: string; implantes?: string[]; extras?: string[]; criterios?: ResultadoCriterios | null } = {}): string {
  let e = inicialDe(chave, o.ladoPadrao ?? '')
  try { const s = sessionStorage.getItem(PREFIXO + chaveEstado(chave)); if (s) e = { ...e, ...JSON.parse(s) } } catch { /* sem sessão */ }
  const r = resultado(chave, lerCartoes(cartoes), escalaExemplo, e)
  if (!r) return ''
  return textoProntuario(r, { data: new Date(), incidencia: o.incidencia, lado: e.lado, completo: e.completo, pos: ehPosOp(chave), implantes: o.implantes, extras: o.extras, criterios: linhaProntuarioCriterios(criteriosAplicaveis(e, o.criterios)) })
}

export const temLaudo = (chave: string) => !!laudoDe(chave)

const ROT: Record<Status, string> = { normal: 'normal', limitrofe: 'limítrofe', alterado: 'alterado', 'sem-referencia': 'sem referência' }

/** `semMedidas`: o que falta para o laudo ter o que avaliar (ex.: calibrar), dito no lugar da síntese */
export function Laudo({ chave, cartoes, escalaExemplo = false, ladoPadrao = '', incidencia, semMedidas, criterios, implantes, extras, exibirReferencias = false }: { chave: string; cartoes: CartaoTela[]; escalaExemplo?: boolean; ladoPadrao?: '' | 'D' | 'E'; incidencia?: string; semMedidas?: string
  /** Comparações independentes do modo Só medir. Não geram uma indicação para o prontuário. */
  exibirReferencias?: boolean
  /** orientação pelos critérios (criterios.ts): a caixa e a linha do prontuário; ausente = módulo sem critério com fonte */
  criterios?: ResultadoCriterios | null
  /** implantes e tamanhos do modo Planejar, em texto */
  implantes?: string[]
  /** linhas já prontas para o prontuário (planejado × realizado da ATQ) */
  extras?: string[] }) {
  const [e, setE] = useEstadoSessao<EstadoLaudo>(chaveEstado(chave), inicialDe(chave, ladoPadrao))
  const r = resultado(chave, lerCartoes(cartoes), escalaExemplo, e)
  if (!r) return null
  criterios = criteriosAplicaveis(e, criterios)
  const d = r.dados, pos = !!r.posOp
  const tituloPos = d.posOperatorio?.titulo ?? 'Avaliação pós-operatória', ehPos = /pós/i.test(tituloPos)
  // a síntese da fratura só aparece no pós quando diz algo além da do implante
  const vazio = !r.linhas.some((l) => l.def)
  const mostraSintese = !pos || (r.sintese.frase !== r.posOp!.sintese.frase && r.linhas.some((l) => l.primaria && !l.posOp && l.def))
  const ja = new Set<string>() // cada termo vira link só na primeira vez em que aparece no laudo
  const termos = d.termos ?? []
  const principais = r.linhas.filter((l) => l.def && (chave.startsWith('quadril:') || l.primaria || l.status === 'alterado' || l.status === 'limitrofe'))
  if (!principais.length) principais.push(...r.linhas.slice(0, 3))
  const resto = r.linhas.filter((l) => !principais.includes(l))
  const casou = r.conduta.filter((g) => g.casou && g.itens.length)
  const outras = r.conduta.filter((g) => !g.casou && g.itens.length)
  const medindo = exibirReferencias && !pos
  const resultados = r.linhas.length > 0 && <Secao titulo="Resultado" cls="l-res">
    <div className="l-medidas">{principais.map((l, i) => <CartaoMedida key={`${l.id}-${l.lado}-${i}`} l={l} chave={d.ferramenta} termos={termos} ja={ja} />)}</div>
    {resto.length > 0 && <details className="l-mais" open><summary>+ {resto.length} {resto.length === 1 ? 'medida' : 'medidas'}</summary>
      <div className="l-medidas">{resto.map((l, i) => <CartaoMedida key={`r-${l.rot}-${i}`} l={l} chave={d.ferramenta} termos={termos} ja={ja} compacto />)}</div></details>}
  </Secao>
  return (
    <section className="l-laudo" aria-label="Laudo">
      <header className="l-cab">
        <span className="l-rot">Laudo</span>
        <span className="l-selos">
          {pos && <span className="l-selo pos">{ehPos ? 'Pós-op' : 'Fixação'}</span>}
          {r.aproximado && <span className="l-selo aprox" title="Escala de exemplo: os milímetros são aproximados">≈ aproximado</span>}
          {d.conferir && <span className="l-selo conferir" title="Confira os pontos, a escala e as referências dos livros antes de usar o laudo.">Confira os pontos</span>}
        </span>
      </header>

      {medindo && resultados}
      <Prontuario r={r} e={e} setE={setE} incidencia={incidencia} pos={pos} implantes={implantes} extras={extras} criterios={criterios} />

      {d.contexto.length > 0 && <div className="l-contexto">
        {d.contexto.map((c) => <div key={c.id} className="l-ctx">
          <span className="l-ctx-rot">{c.pergunta}</span>
          <div className="l-chips" role="group" aria-label={c.pergunta}>
            {c.opcoes.map((o) => { const on = e.contexto[c.id] === o
              return <button key={o} type="button" className={`l-chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setE({ ...e, contexto: { ...e.contexto, [c.id]: on ? '' : o } })}>{o}</button> })}
          </div>
          {!e.contexto[c.id] && (c.semResposta || c.nota) && <p className="l-ctx-nota">{c.semResposta ?? `Informe para afinar: ${c.nota}`}</p>}
        </div>)}
      </div>}

      {medindo && !criterios && !vazio && <ReferenciasTratamento key={JSON.stringify([chave, e.contexto, r.linhas.map(l => [l.id, l.val, l.aproximado])])}
        resultado={r} contexto={e.contexto} />}
      {vazio && <div className="l-sintese sem-referencia"><p className="l-frase">{semMedidas ?? 'Marque as medidas para o laudo avaliar.'}</p></div>}
      {!vazio && pos && <div className={`l-sintese ${r.posOp!.sintese.status}`}>
        <span className="l-sec-mini">{tituloPos}</span>
        <p className="l-frase"><ComTermos texto={r.posOp!.sintese.frase} ids={termos} ja={ja} /></p>
        {r.posOp!.sintese.porque && <p className="l-porque">{r.posOp!.sintese.porque}</p>}
      </div>}
      {!vazio && mostraSintese && <div className={`l-sintese${pos ? ' sec' : ''} ${r.sintese.status}`}>
        {pos && <span className="l-sec-mini">Fratura e alinhamento</span>}
        <p className="l-frase"><ComTermos texto={r.sintese.frase} ids={termos} ja={ja} /></p>
        {r.sintese.porque && <p className="l-porque">{r.sintese.porque}</p>}
      </div>}

      {!vazio && semMedidas && <p className="l-ctx-nota">{semMedidas}</p>}

      {!medindo && resultados}

      {r.classificacoes.length > 0 && <Secao titulo="Classificação sugerida" cls="l-classif">
        {r.classificacoes.map((c) => <Classificacao key={c.def.id} c={c} termos={termos} ja={ja}
          aoEscolher={(id) => setE({ ...e, escolhas: { ...e.escolhas, [c.def.id]: e.escolhas[c.def.id] === id ? '' : id } })} />)}
      </Secao>}

      {criterios && <CaixaCriterios r={criterios} />}

      {(casou.length > 0 || outras.length > 0 || (pos && r.posOp!.conduta.length > 0)) && <Secao titulo="O que os livros descrevem" cls="l-livros">
        {pos && r.posOp!.conduta.length > 0 && <Grupo titulo={ehPos ? 'Depois da cirurgia' : 'Na fixação'} itens={r.posOp!.conduta} termos={termos} />}
        {casou.map((g) => <Grupo key={g.chave} titulo={casou.length > 1 || g.chave !== 'todas' ? g.titulo : undefined} itens={g.itens} termos={termos} />)}
        {outras.length > 0 && <details className="l-mais" open><summary>{casou.length ? 'Outras situações' : 'Por situação'} ({outras.length})</summary>
          {outras.map((g) => <Grupo key={g.chave} titulo={g.titulo} itens={g.itens} termos={termos} />)}</details>}
        <p className="l-rodape">{d.rodape ?? 'A decisão é clínica: a radiografia não substitui o exame.'}</p>
      </Secao>}

      {termos.length > 0 && <Secao titulo="Termos" cls="l-termos-sec">
        <div className="l-termos">{termos.filter((t) => TERMOS[t]).map((t) => <TermoG key={t} id={t}>{TERMOS[t].nome.replace(/\s*\(.*\)$/, '')}</TermoG>)}</div>
      </Secao>}

    </section>
  )
}

function Secao({ titulo, children, cls }: { titulo: string; children: ReactNode; cls?: string }) {
  return <div className={`l-sec${cls ? ` ${cls}` : ''}`}><h3>{titulo}</h3>{children}</div>
}

function CartaoMedida({ l, chave, termos, ja, compacto }: { l: LinhaLaudo; chave: string; termos: string[]; ja: Set<string>; compacto?: boolean }) {
  const nome = l.rot
  const idTermo = l.id && TERMOS[l.id] ? l.id : null
  const comparar = podeCompararLinha(chave, l)
  const semFaixa = l.num !== null && !comparar
  const status = semFaixa ? 'sem-referencia' : l.status
  const g = l.def && l.num !== null && comparar ? regua(l.def, l.num, l.def.erroMedida?.valor) : null
  const un = l.un.startsWith('°') ? '°' : l.un
  const sufixo = l.un.startsWith('° ') ? l.un.slice(2) : ''
  return (
    <div className={`l-med ${status}${compacto ? ' compacto' : ''}`}>
      <div className="l-med-topo">
        <span className="l-med-nome">{idTermo && !ja.has(idTermo) ? (ja.add(idTermo), <TermoG id={idTermo}>{nome}</TermoG>) : <ComTermos texto={nome} ids={termos} ja={ja} />}</span>
        <span className={`l-pill ${status}`}>{l.aproximado ? 'calibre para classificar' : alertaGota(l) ? 'conferir' : semFaixa ? 'sem classificação' : l.limitrofe ? 'perto do corte' : l.status === 'alterado' && l.grau && l.grau !== l.val && !/^(varo|valgo|alta|baixa)$/.test(l.grau) ? l.grau : ROT[l.status]}</span>
      </div>
      <div className="l-med-meio">
        <span className="l-med-val" style={l.aproximado ? { color: 'var(--v-suave)' } : undefined}>{l.texto || l.val}{!l.texto && (un === '°' ? <>°{sufixo && <small>{sufixo}</small>}</> : un && <small>{un}</small>)}{l.aproximado && <i className="l-aprox" title="mm aproximados: escala de exemplo">≈</i>}</span>
        {g && <ReguaFaixa g={g} v={l.num!} erro={l.def?.erroMedida?.valor} />}
      </div>
      <p className="l-med-frase l-med-ref">{referenciaLinha(chave, l)}</p>
      {!compacto && (!semFaixa || l.emDiametros || l.status === 'sem-referencia') && l.frase && <p className="l-med-frase">{l.frase.replace(/\.$/, '')}.</p>}
      {compacto && !semFaixa && l.faixaTexto && <p className="l-med-frase">{l.faixaTexto}</p>}
    </div>
  )
}

const COR: Record<Status, string> = { normal: '#cfe7df', limitrofe: '#f6e1b0', alterado: '#f1cbbf', 'sem-referencia': '#e3e8e6' }
function ReguaFaixa({ g, v, erro }: { g: NonNullable<ReturnType<typeof regua>>; v: number; erro?: number }) {
  const W = 120, x = (t: number) => Math.max(0, Math.min(W, ((t - g.min) / (g.max - g.min)) * W))
  return (
    <svg className="l-regua" viewBox={`0 0 ${W} 14`} width={W} height={14} aria-hidden="true">
      {g.trechos.map((t, i) => <rect key={i} x={x(t.de)} y={3} width={Math.max(0, x(t.ate) - x(t.de))} height={8} fill={COR[t.status]} rx={i === 0 || i === g.trechos.length - 1 ? 2 : 0} />)}
      {g.trechos.slice(0, -1).map((t, i) => <line key={`c${i}`} x1={x(t.ate)} x2={x(t.ate)} y1={2} y2={12} stroke="#fff" strokeWidth={1.5} />)}
      {erro ? <line x1={x(v - erro)} x2={x(v + erro)} y1={7} y2={7} stroke="#12181a" strokeOpacity={0.45} strokeWidth={1.4} /> : null}
      <path d={`M${x(v)} 1.5 L${x(v) + 5} 7 L${x(v)} 12.5 L${x(v) - 5} 7 Z`} fill="#12181a" stroke="#fff" strokeWidth={1.2} />
    </svg>
  )
}

function Classificacao({ c, termos, ja, aoEscolher }: { c: ClassifAvaliada; termos: string[]; ja: Set<string>; aoEscolher: (id: string) => void }) {
  const atual = c.def.classes.find((k) => k.id === c.valor)
  const visual = c.def.regra === 'escolha-visual'
  const figs = c.def.classes.map((k) => figuraDaClasse(c.def.id, k.id))
  const temFig = figs.some(Boolean)
  // sem fonte no critério: a figura vem do livro ou diz só "esquema OrtoQuestões"
  const fonteCrit = c.fontes?.[0]?.curta ?? 'o critério da classificação'
  const fontesFig = [...new Set(figs.filter((f): f is NonNullable<typeof f> => !!f).map((f) => fonteDaFigura(f, fonteCrit)))]
  const figAtual = atual ? figuraDaClasse(c.def.id, atual.id) : null
  return (
    <div className="l-classif">
      <div className="l-classif-cab"><b><ComTermos texto={c.def.nome} ids={termos} ja={ja} /></b>
        {c.escolhida ? <span className="l-pill voce">escolhida por você</span> : c.sugerida ? <span className="l-pill sug">sugerida</span> : visual ? <span className="l-pill neutro">escolha pela imagem</span> : null}</div>
      <div className={`l-segs${temFig ? ' com-fig' : ''}`} role="group" aria-label={c.def.nome}>
        {c.def.classes.map((k, i) => {
          const f = figs[i]
          const meio = i >= c.def.classes.length / 2
          return <div key={k.id} className="l-seg">
            <button type="button" aria-pressed={c.valor === k.id} title={f ? undefined : k.criterio}
              className={`${c.valor === k.id ? 'on' : ''}${c.sugerida === k.id ? ' sug' : ''}${c.escolhida && c.sugerida === k.id && c.escolhida !== k.id ? ' antes' : ''}`} onClick={() => aoEscolher(k.id)}>
              {f && <span className="l-seg-fig"><Figura f={f} alt={`${c.def.nome}, ${k.rotulo}`} /></span>}
              <span className="l-seg-rot">{k.rotulo}</span>
            </button>
            {f && <div className={`l-pop${meio ? ' dir' : ''}`} role="tooltip">
              <span className="l-pop-fig"><Figura f={f} alt="" /></span>
              <b>{k.rotulo}</b>{k.criterio && <span className="l-pop-crit">{k.criterio}</span>}
              <small>{fonteDaFigura(f, fonteCrit)}</small>
            </div>}
          </div>
        })}
      </div>
      {fontesFig.length > 0 && <p className="l-fig-fonte">Figuras: {fontesFig.join(' · ')}</p>}
      {atual ? <>
        {figAtual && <div className="l-fig-atual"><span className="l-fig-atual-fig"><Figura f={figAtual} alt={`${c.def.nome}, ${atual.rotulo}`} /></span></div>}
        <p className="l-crit"><b>Critério:</b> {atual.criterio}{!c.escolhida && c.sugerida && c.motivo !== `critério: ${atual.criterio}` ? <span className="l-motivo"> · {c.motivo}</span> : null}</p>
        {atual.criterio && c.fontes && c.fontes.length > 0 && <p className="l-fig-fonte">Fonte do critério: {c.fontes.map((f) => f.curta).join(' · ')}</p>}
      </>
        : <p className="l-crit">{visual ? 'Clique na classe que a imagem mostra; o critério aparece aqui.' : c.motivo}</p>}
      {c.referencias && c.referencias.length > 0 && <div className="l-ref">
        <b>Valores de referência</b>
        {c.referencias.map((r) => <p key={r.nome} className="l-fig-fonte">{r.nome}: {r.doCriterio ? '' : r.normal ? `normal ${r.normal} · ` : 'sem faixa normal cadastrada · '}{r.fontes.length ? r.fontes.join(' · ') : 'referência: sem fonte cadastrada'}</p>)}
      </div>}
      {c.discordante && c.def.discordancia && <p className="l-crit">{c.def.discordancia}</p>}
      {c.perto && <p className="l-crit">Uma medida do critério está perto do corte: confira os pontos.</p>}
    </div>
  )
}

function Grupo({ titulo, itens, termos }: { titulo?: string; itens: ItemAvaliado[]; termos: string[] }) {
  return <div className="l-grupo">
    {titulo && <h4>{titulo}</h4>}
    <ul>{itens.map((i, k) => <li key={k}><ComTermos texto={i.texto} ids={termos} />{i.fonte && <> <SeloFonte f={i.fonte} /></>}</li>)}</ul>
  </div>
}

function SeloFonte({ f }: { f: FonteCitada }) {
  const [aberto, setAberto] = useState(false)
  return <span className="l-fonte">
    <button type="button" className="l-fonte-btn" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>{f.curta}</button>
    {aberto && <span className="l-fonte-det" role="note">
      {f.livro}, {f.edicao} ed. · {f.capitulo}{f.secao ? ` · ${f.secao}` : ''}{f.pagLivro ? ` · página ${f.pagLivro}` : ' · sem página impressa (achar pelo capítulo)'}
      {f.apoia && <em>Apoia: {f.apoia}</em>}{f.conferir && <span className="v-conferir">conferir</span>}</span>}
  </span>
}

function Prontuario({ r, e, setE, incidencia, pos, implantes, extras, criterios }: { r: ResultadoLaudo; e: EstadoLaudo; setE: (e: EstadoLaudo) => void; incidencia?: string; pos: boolean; implantes?: string[]; extras?: string[]; criterios?: ResultadoCriterios | null }) {
  const texto = textoProntuario(r, { data: new Date(), incidencia, lado: e.lado, completo: e.completo, pos, implantes, extras, criterios: linhaProntuarioCriterios(criterios) })
  const opcoes = <div className="l-pront-opc">
    <div className="l-chips" role="group" aria-label="Lado">{([['D', 'Direito'], ['E', 'Esquerdo'], ['', 'Sem lado']] as const).map(([v, rot]) =>
      <button key={v} type="button" className={`l-chip${e.lado === v ? ' on' : ''}`} aria-pressed={e.lado === v} onClick={() => setE({ ...e, lado: v })}>{rot}</button>)}</div>
    <div className="l-chips" role="group" aria-label="Tamanho do texto">{([[false, 'Curto'], [true, 'Completo']] as const).map(([v, rot]) =>
      <button key={rot} type="button" className={`l-chip${e.completo === v ? ' on' : ''}`} aria-pressed={e.completo === v} onClick={() => setE({ ...e, completo: v })}>{rot}</button>)}</div>
  </div>
  return <BotaoProntuario texto={texto} opcoes={opcoes} />
}

/** "Orientação pelos critérios": comparação radiográfica, critérios um a um e o aviso (sempre à vista). */
export function CaixaCriterios({ r }: { r: ResultadoCriterios }) {
  const c = r.conjunto
  return <section className={`l-criterios ${r.tendencia}`} aria-label="Orientação pelos critérios">
    <h3>Orientação pelos critérios</h3>
    {r.tendencia === 'incompleta'
      ? <p className="l-crit-frase">{r.frase}.</p>
      : <p className="l-crit-frase">Pelos valores medidos e pelos critérios de {c.nome}: {r.frase}.</p>}
    <ul className="l-crit-lista">{r.linhas.map((l) => {
      const marca = !l.avaliado ? '–' : l.fora ? '✗' : '✓'
      const medida = apresentarMedida(l)
      const sinal = medida.valor !== undefined && fmt(medida.valor) === fmt(l.criterio.limite) && medida.valor !== l.criterio.limite && l.criterio.medida !== 'tilt-dorsal'
        ? (medida.valor > l.criterio.limite ? '>' : '<') : ''
      const valor = !l.avaliado ? (l.criterio.opcional ? 'não avaliado (não se mede pelos pontos)' : 'não marcado') : `${sinal}${fmt(medida.valor!)}${l.criterio.unidade === 'mm' ? ' mm' : l.criterio.unidade}`
      return <li key={l.criterio.id} className={!l.avaliado ? 'sem' : l.fora ? 'fora' : 'dentro'}><span className="l-crit-marca" aria-hidden="true">{marca}</span>
        <span><b>{medida.rotulo}</b>: {valor} <small>(limite: {l.criterio.limiteTexto}{!l.avaliado ? '' : l.fora ? ', fora' : ', dentro'} · {c.nome}, p. {l.criterio.fonte.pagina})</small></span></li> })}</ul>
    {r.semOpcionais.length > 0 && <p className="l-crit-nota">Sem {r.semOpcionais.map((x) => x.rotulo.toLowerCase()).join(' e ')}, que não se medem pelos pontos: a frase acima vale só para o que foi medido.</p>}
    <p className="l-crit-nota">{c.aplicacao} Fonte: {c.fonte.titulo}, p. {c.fonte.pagina}.</p>
    <p className="l-crit-aviso" role="note"><b>Isto não tem valor de indicação.</b> {AVISO_CRITERIOS.replace('Isto não tem valor de indicação. ', '')}</p>
  </section>
}

export { fmt, rotStatus }

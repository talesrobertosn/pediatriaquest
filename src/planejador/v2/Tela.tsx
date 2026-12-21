import { modalAberto, valorFalado } from './acessibilidade'
import { textoReferencia } from './laudo/referencias'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ordenarPorPrioridade, type Prioridade } from './prioridadeCartao'
import { createPortal } from 'react-dom'
import { FaixaCartao, expandirLivros, referenciaCartao } from './laudo/FaixaCartao'
import { MarcacaoAtiva } from './motor/ContornoMedSam'
import { Icone } from './icones'
import { Checklist } from './checklist/Checklist'
import type { ChecklistPlano } from './checklist/plano'
import { ROTAS, areaDaRota, type CasoV2 } from './areas'
import { casoDe, hrefCaso, vizinho } from './catalogo/casos'
import { prepararEnvioRx, segundaDoPunho, tomarArquivo } from './catalogo/entrega'
import type { DadosImagem } from './catalogo/qualidade'
import { QualidadeImagem } from './QualidadeImagem'
import { SetasCaso, TiraCasos } from './TrocaCaso'
import { fotografarSessao, guardarUltimo, salvar } from './salvos'
import { chavesDaRota, montarLink, tomarAvisoLink } from './link'
import { AVISO_ANONIMIZAR, avisoRecarga } from './arquivo'
import { RotAjuda, type ItemAjuda } from './ajuda'
import { ajudaDoCartao } from './ajudaCartao'
import { ExplicaTamanho } from './ExplicaTamanho'
import type { IdTamanho } from './ensino/explicaTamanhos'
import { BotaoProntuario, copiarTexto } from './laudo/CopiarProntuario'
import { BarraVoltar, ListaPontos, avisoDeVolta, type PontosVoltar } from './voltarMarcacao'
import { AvisoComputador, CabecaPainel, Divisor, FaixaRecolhida, PAINEL_RECOLHIDO, faixaDe, useAvisos, useCliqueNoMouse, useDetalhes, usePainel } from './Painel'

/** Termo técnico com explicação no hover, no foco ou no toque. */
export function Termo({ t, dica }: { t: string; dica: string }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const ref = useRef<HTMLButtonElement>(null)
  const abrir = () => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ x: Math.max(8, Math.min(window.innerWidth - 268, r.left)), y: r.bottom + 6 })
  }
  useEffect(() => {
    if (!pos) return
    const fechar = (e: Event) => { if (e.target !== ref.current) setPos(null) }
    addEventListener('pointerdown', fechar); addEventListener('scroll', fechar, true)
    return () => { removeEventListener('pointerdown', fechar); removeEventListener('scroll', fechar, true) }
  }, [pos])
  return (
    <>
      <button ref={ref} type="button" className="v-termo" aria-label={`${t}: ${dica}`} onMouseEnter={abrir} onMouseLeave={() => setPos(null)} onFocus={abrir} onBlur={() => setPos(null)} onClick={() => (pos ? setPos(null) : abrir())}>{t}</button>
      {pos && <span className="v-balao" role="tooltip" style={{ left: pos.x, top: Math.min(pos.y, window.innerHeight - 90) }}>{dica}</span>}
    </>
  )
}

/**
 * Medida num cartão. `nota` é UMA linha curta (regra do Tales: pouco texto); o resto (fonte, sinal, conduta citada,
 * "conferir") vai em `mais`, aberto pelo ícone de informação do cartão e levado inteiro ao relatório.
 */
export interface Medida { valorExato?: number; rot: ReactNode; val: string; un?: string; nota?: string; mais?: string; destaque?: boolean; /** texto de ajuda do PC, aberto no nome da medida */ ajuda?: ItemAjuda; /** valor fora da referência com fonte (vira o status "alterado": cor e palavra; nunca conduta) */ atencao?: boolean
  /** Identifica a convenção usada quando o cartão não tem id de ajuda. */
  faixa?: string
  /** é um tamanho calculado de implante: a frase que explica o número (v2/ensino/explicaTamanhos.ts) sai logo abaixo dele */
  tamanho?: IdTamanho
  /** 1 decide conduta ou implante, 2 secundário, 3 escala e informação; sem ela vale a regra de prioridadeCartao.ts */
  prioridade?: Prioridade
  /** status da medida contra a faixa com fonte (DIRETOR 6.1): a cor vem sempre com a palavra */
  status?: StatusMedida
  /** Linhas de uma série em ordem visual. val mantém a versão textual para exportação. */
  serie?: string[]
  /** cor da linha desta medida na imagem (passo Marcar): a bolinha ao lado do nome */
  cor?: string
  /** faixa de referência e fonte (regra do Tales: toda medida mostra a referência; sem fonte no código, o cartão escreve isso) */
  ref?: string; fonte?: string }
export type StatusMedida = 'normal' | 'limitrofe' | 'alterado'
const PALAVRA_STATUS: Record<StatusMedida, string> = { normal: 'normal', limitrofe: 'limítrofe', alterado: 'alterado' }
export function referenciaDoCartao(m: Pick<Medida, 'ref' | 'fonte'>, _nota?: string, _mais?: string): string {
  return textoReferencia('', m)
}
export function Cartoes({ itens: recebidos, escalaExemplo = false, chave = '' }: { itens: Medida[]; chave?: string; escalaExemplo?: boolean }) {
  const itens = ordenarPorPrioridade(recebidos)
  const rotaAjuda = chave.split(':')[0] || (typeof location !== 'undefined' ? location.hash.split('?')[0].slice(2) : '')
  const faixas = itens.map(m => referenciaCartao(m, escalaExemplo, chave))
  return (
    <div className="v-cartoes">
      {itens.map((m, i) => { const ref = faixas[i]
        const ajuda = m.ajuda ?? (typeof m.rot === 'string' ? ajudaDoCartao(rotaAjuda, m.rot) : undefined)
        const original = notaCurta(m.nota, m.mais)
        const conferir = original.conferir
        const nota = expandirLivros(ref?.fonte && /^(normal ≈|ref\.:)/.test(original.nota) ? '' : original.nota)
        const mais = expandirLivros(original.mais)
        const st = ref?.estado
        return (
        <div key={i} className={`v-med${m.destaque ? ' destaque' : ''}${m.tamanho ? ' c-expl' : ''}${st ? ` st-${st}` : ''}`}>
          <div className="v-med-rot">{m.cor && <i className="v-med-cor" style={{ background: m.cor }} aria-hidden="true" />}{ajuda ? <RotAjuda item={ajuda} referencia={ref ?? undefined}>{m.rot}</RotAjuda> : m.rot}{mais && <MaisNota texto={mais} nome={typeof m.rot === 'string' ? m.rot : 'medida'} />}</div>
          {/* vários valores ("12 · 10"): no número grande o ponto médio parecia vírgula decimal; aqui vira uma barra clara */}
          {m.serie?.length ? <ol style={{ margin: '6px 0', paddingLeft: '2em', fontVariantNumeric: 'tabular-nums' }}>
            {m.serie.map((linha, j) => <li key={j} style={{ padding: '3px 0', fontWeight: 700 }}>{linha}</li>)}
          </ol> : <>
          <div aria-hidden="true" className="v-med-val">{m.val.includes(' · ') ? m.val.split(' · ').map((v, j) => <span key={j}>{j > 0 && <span className="v-med-sep" aria-label=" e ">/</span>}{v}</span>) : m.val}{m.un && m.val !== '—' && <small>{m.un}</small>}</div>
          <span className="v-leitor">{valorFalado(m.val, m.un)}</span>
          </>}
          {m.tamanho && m.val !== '—' && /\d/.test(m.val) && <ExplicaTamanho id={m.tamanho} val={m.val} unidade={m.un} />}
          {(nota || conferir || (st && m.val !== '—')) && <div className="v-med-nota">{st && m.val !== '—' && <span className={`v-med-status ${st}`}>{PALAVRA_STATUS[st]}</span>}{nota}{conferir && <> <span className="v-conferir">conferir</span></>}</div>}
          {ref && <FaixaCartao refMedida={ref} />}
        </div>
      ) })}
      {(faixas.some(r => r?.fonte) || itens.some(m => m.nota?.includes('conferir'))) && <p className="v-rodape-fontes">Conferir · fontes ainda não revisadas.</p>}
    </div>
  )
}

/**
 * Nota do cartão em UMA linha curta (regra do Tales): a referência não revisada vai ao rodapé; uma nota longa ("medido 371,7 mm
 * (vizinhos 360 e 380) · istmo 15,7 mm …") fica só com a primeira parte e o resto vai para o ícone de informação.
 * Só a tela muda: o relatório leva `nota` e `mais` inteiros.
 */
export function notaCurta(nota?: string, mais?: string): { nota: string; mais: string; conferir: boolean } {
  const partes = (nota ?? '').split(' · ').filter(Boolean)
  const conferir = partes.includes('conferir')
  let vis = partes.filter((x) => x !== 'conferir'), resto: string[] = []
  if (vis.join(' · ').length > 44 && vis.length > 1) { resto = vis.slice(1); vis = vis.slice(0, 1) }
  const extra = [...resto, ...(mais ? [mais] : [])]
  return { nota: vis.join(' · '), mais: extra.length ? [...extra, ...(conferir ? ['conferir'] : [])].join(' · ') : '', conferir }
}

/** Ícone de informação do cartão: abre (toque, foco ou hover) o detalhe que não cabe na linha curta. */
function MaisNota({ texto, nome }: { texto: string; nome: string }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [fixo, setFixo] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const abrir = () => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ x: Math.max(8, Math.min(window.innerWidth - 300, r.left - 120)), y: r.bottom + 6 })
  }
  const fechar = () => { setPos(null); setFixo(false) }
  useEffect(() => {
    if (!pos) return
    const fora = (e: Event) => { if (!ref.current?.contains(e.target as Node)) fechar() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    addEventListener('pointerdown', fora); addEventListener('scroll', fechar, true); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', fora); removeEventListener('scroll', fechar, true); removeEventListener('keydown', esc) }
  }, [pos])
  const alto = pos && pos.y > window.innerHeight - 180
  // "conferir" vira o selo do balão (o mesmo da ajuda), e o texto fica limpo
  const conferir = /(^| · )conferir( · |$)/.test(texto)
  const partes = texto.split(' · ').filter((x) => x !== 'conferir')
  return (
    <>
      <button ref={ref} type="button" className="v-med-mais" aria-expanded={!!pos} aria-label={`${nome}: detalhes e fonte`}
        onMouseEnter={() => { if (!fixo) abrir() }} onMouseLeave={() => { if (!fixo) setPos(null) }}
        onClick={() => { if (pos && fixo) fechar(); else { abrir(); setFixo(true) } }}><Icone nome="info" tam={15} /></button>
      {pos && <div className="v-balao v-ajuda" role="dialog" aria-label={`${nome}: detalhes`} style={alto ? { left: pos.x, bottom: window.innerHeight - pos.y + 30 } : { left: pos.x, top: pos.y }}>
        {conferir && <b><span className="v-conferir">conferir</span></b>}
        {partes.map((x, i) => <p key={i}>{x}</p>)}
      </div>}
    </>
  )
}

export function Passo({ rot, val, menos, mais }: { rot: ReactNode; val: string; menos: () => void; mais: () => void }) {
  return (
    <div className="v-linha">
      <span>{rot}</span>
      <span className="v-passo-mm">
        <button type="button" onClick={menos} aria-label="Menor"><Icone nome="menos" tam={18} /></button>
        <b>{val}</b>
        <button type="button" onClick={mais} aria-label="Maior"><Icone nome="mais" tam={18} /></button>
      </span>
    </div>
  )
}

export function Seg<T extends string | number>({ opcoes, valor, aoMudar, cheio, grade, rotulo }: { opcoes: { v: T; r: ReactNode }[]; valor: T; aoMudar: (v: T) => void; cheio?: boolean; grade?: boolean; rotulo?: string }) {
  return (
    <div className={`v-seg${cheio ? ' cheio' : ''}${grade ? ' grade' : ''}`} role="group" aria-label={rotulo}>
      {opcoes.map((o) => <button key={String(o.v)} type="button" className={o.v === valor ? 'on' : ''} aria-pressed={o.v === valor} onClick={() => aoMudar(o.v)}>{o.r}</button>)}
    </div>
  )
}

export interface PassoTela { rot: string; feito?: boolean; bloqueado?: boolean
  /** passo que vale, mas ainda com pendência (ex.: Calibrar com a escala de exemplo): ponto laranja ao lado do número */
  pendente?: boolean }
/**
 * Passo do padrão (Calibrar, Marcar, Implante ou Plano, Conferir) que este módulo não tem: aparece desativado, com a
 * razão curta, e ocupa o seu lugar na numeração. `antes` é o índice do passo real diante do qual ele entra.
 */
export interface LacunaPasso { antes: number; rot: string; motivo: string }
interface PassoVisto { rot: string; feito?: boolean; bloqueado?: boolean; pendente?: boolean; real?: number; motivo?: string }
/** número que a barra mostra para cada passo real (muda só quando há lacunas): a Instrucao do painel usa o mesmo */
const NumerosPasso = createContext<{ numeros: number[]; laudo: boolean } | null>(null)
/** o bloco "Voltar ponto + lista de pontos" que a Instrucao do passo Marcar mostra logo abaixo do título (null nos outros passos) */
const VoltarNoPasso = createContext<{ passo: number; marcar: boolean; bloco: ReactNode } | null>(null)

/**
 * Modo do módulo: "Só medir e classificar" (sem o passo de implante) ou "Planejar a cirurgia". A escolha fica salva
 * por módulo neste aparelho e trocar não mexe nas marcações (elas são do módulo, não do modo).
 */
export type ModoTrabalho = 'medir' | 'planejar'
export function useModo(rota: string, padrao: ModoTrabalho): [ModoTrabalho, (m: ModoTrabalho) => void] {
  const chave = `oq-planejador-modo:${rota}`
  const [m, setM] = useState<ModoTrabalho>(() => { try { const v = localStorage.getItem(chave); return v === 'medir' || v === 'planejar' ? v : padrao } catch { return padrao } })
  const mudar = useCallback((v: ModoTrabalho) => { setM(v); try { localStorage.setItem(chave, v) } catch { /* sem armazenamento */ } }, [chave])
  return [m, mudar]
}
/** próximo passo do módulo que não está oculto pelo modo */
export const proximoVisivel = (passo: number, ocultos: number[]) => { let q = passo + 1; while (ocultos.includes(q)) q++; return q }

/**
 * Passos feitos de verdade: um passo só ganha ✓ quando a pessoa sai dele pelo botão de avançar (ou quando o
 * módulo marca, por exemplo ao calibrar). Pular direto para um passo pela barra não marca os anteriores.
 */
export function useFeitos() {
  const [feitos, setFeitos] = useState<Set<number>>(() => new Set())
  const marcar = useCallback((i: number) => setFeitos((f) => (f.has(i) ? f : new Set(f).add(i))), [])
  return { feito: (i: number) => feitos.has(i), marcar }
}

/** Aviso de exemplo pronto: o caso abre com marcos e escala já postos, num passo adiantado. */
export function AvisoExemplo({ texto = 'Exemplo pronto: marcos e escala já postos. Confira cada passo antes de usar os números.' }: { texto?: string }) {
  // no celular fica numa linha só (a primeira frase), para a instrução do passo continuar à vista
  const i = texto.indexOf('. ')
  return <p className="v-exemplo"><i aria-hidden="true" /><span>{i > 0 ? texto.slice(0, i + 1) : texto}{i > 0 && <span className="v-exemplo-resto">{texto.slice(i + 1)}</span>}</span></p>
}
export interface Ferramenta { id: string; rot: string; icone: string; feito?: boolean; desligada?: boolean; dica?: string; /** botão principal do passo (o Medir sozinho): destaque na barra */ destaque?: boolean; /** selo curto no botão ("em treino") */ selo?: string; /** cor da medida (etapa do Marcar), a mesma do traço na imagem */ cor?: string
  /** nome completo (a barra abrevia), uma frase de "onde marcar" e a mini-figura da dica ao passar o mouse (UX2-04 a 06) */
  nome?: string; frase?: string; figura?: 'ponto' | 'circulo' | 'linha' | 'lagrimas'
  /** esquema maior da dica (no lugar da mini-figura), para o marco que precisa de um desenho (ex.: a gota de lágrima) */
  figuraNode?: ReactNode
  /** pontos postos e pedidos neste marco: vira "1/2" no botão e o ✓ ao completar */
  pontos?: [number, number] }

/** Jargão da barra de marcos, explicado na hora (UX2-06). A chave é o rótulo do botão em minúsculas. */
type DicaDaBarra = { nome: string; frase: string; figura?: Ferramenta['figura'] }
// O mesmo rótulo pode representar outra estrutura em outro módulo (por exemplo, Eixo na tíbia).
const DICA_ATQ: Record<string, DicaDaBarra> = {
  'lágrimas': { nome: 'Lágrimas (gota pélvica)', frase: '2 pontos: o ponto mais baixo de cada "gota" em U, uma de cada lado da pelve. Ligados, dão a horizontal da bacia.', figura: 'lagrimas' },
  'cabeça': { nome: 'Cabeça femoral', frase: '3 a 8 pontos ao longo da borda da cabeça. O programa ajusta o círculo e acha o centro.', figura: 'circulo' },
  'trocânter': { nome: 'Trocânter menor', frase: '1 ponto na ponta do trocânter menor, na face medial do fêmur proximal.', figura: 'ponto' },
  'eixo': { nome: 'Eixo do fêmur', frase: '2 pontos no centro do canal: um logo abaixo do trocânter menor e outro mais embaixo na diáfise.', figura: 'linha' },
  'colo': { nome: 'Meio do colo femoral', frase: '1 ponto no centro do colo, entre a cabeça e o trocânter.', figura: 'ponto' },
  'teto': { nome: 'Teto do acetábulo', frase: '1 ponto na borda lateral do teto (sourcil) do acetábulo, onde ele termina.', figura: 'ponto' },
}
const DICA_MARCO: Record<string, DicaDaBarra> = {
  'gota': { nome: 'Gota de lágrima (rádio, perfil)', frase: 'A base e a ponta da gota, o lábio volar do rádio distal, pelo eixo dela.', figura: 'linha' },
  'istmo': { nome: 'Istmo do canal', frase: 'A parte mais estreita do canal medular da diáfise: marque as duas paredes internas ali.', figura: 'linha' },
  'medir sozinho': { nome: 'Medir sozinho', frase: 'O programa lê a radiografia e propõe os pontos. Pode errar: você confere cada um.' },
  'reconhecer': { nome: 'Medir sozinho', frase: 'O programa lê a radiografia e propõe os pontos. Pode errar: você confere cada um.' },
  'mover': { nome: 'Mover', frase: 'Arrasta a radiografia e os pontos já marcados, sem pôr ponto novo.' },
}
const FIGURAS: Record<NonNullable<Ferramenta['figura']>, ReactNode> = {
  ponto: <><circle cx="40" cy="26" r="5" fill="#f4cf7c" stroke="#1d2426" strokeWidth="1.5" /><path d="M40 8v12M40 32v12M22 26h12M46 26h12" stroke="#f4cf7c" strokeWidth="1.5" /></>,
  circulo: <><circle cx="40" cy="26" r="17" fill="none" stroke="#9fb2ae" strokeDasharray="3 3" />{[[40, 9], [57, 26], [23, 26], [48, 40]].map(([x, y]) => <circle key={x + '' + y} cx={x} cy={y} r="3.2" fill="#f4cf7c" stroke="#1d2426" strokeWidth="1.2" />)}</>,
  linha: <><path d="M26 6v40M54 6v40" stroke="#9fb2ae" strokeWidth="2" /><path d="M40 8v36" stroke="#f4cf7c" strokeDasharray="4 3" /><circle cx="40" cy="12" r="3.4" fill="#f4cf7c" stroke="#1d2426" strokeWidth="1.2" /><circle cx="40" cy="40" r="3.4" fill="#f4cf7c" stroke="#1d2426" strokeWidth="1.2" /></>,
  lagrimas: <><path d="M10 30h60" stroke="#f4cf7c" strokeDasharray="4 3" /><path d="M19 10v12a7 7 0 0 0 14 0V10M47 10v12a7 7 0 0 0 14 0V10" fill="none" stroke="#9fb2ae" strokeWidth="2" /><circle cx="26" cy="30" r="3.4" fill="#f4cf7c" stroke="#1d2426" strokeWidth="1.2" /><circle cx="54" cy="30" r="3.4" fill="#f4cf7c" stroke="#1d2426" strokeWidth="1.2" /></>,
}
/** Mini-figura de um marco (a mesma da dica da barra), para o bloco "Agora" do painel. */
export function FiguraMarco({ tipo }: { tipo: NonNullable<Ferramenta['figura']> }) { return <svg className="v-agora-fig" viewBox="0 0 80 52" width="80" height="52" aria-hidden="true">{FIGURAS[tipo]}</svg> }
export const textoDoMarco = (rot: string) => DICA_ATQ[rot.toLowerCase()]
const figuraDe = (f: Ferramenta, g?: Ferramenta['figura']) => f.figura ?? g ?? (f.icone === 'circulo' ? 'circulo' : f.icone === 'ponto' ? 'ponto' : f.icone === 'linha' ? 'linha' : undefined)

/** Dica de um botão da barra: nome completo, a frase e a mini-figura, ao passar o mouse ou focar. */
function DicaMarco({ f, x, y }: { f: Ferramenta; x: number; y: number }) {
  const g = DICA_MARCO[f.rot.toLowerCase().replace(/[….]+$/, '')]
  const nome = f.nome ?? g?.nome ?? f.rot, frase = f.frase ?? g?.frase ?? f.dica
  if (!frase && nome === f.rot) return null
  const fig = figuraDe(f, g?.figura)
  return <span className="v-balao v-dica-marco" role="tooltip" style={{ left: x, top: y }}>
    {f.figuraNode ?? (fig && f.id !== 'mover' && <svg viewBox="0 0 80 52" width="80" height="52" aria-hidden="true">{FIGURAS[fig]}</svg>)}
    <b>{nome}</b>{f.pontos && <span className="v-dica-conta">{f.pontos[0]} de {f.pontos[1]} {f.pontos[1] === 1 ? 'ponto' : 'pontos'}</span>}{frase && <span>{frase}</span>}
  </span>
}

/** Barra de ferramentas flutuante sobre a radiografia: só as do passo atual. */
export function Dock({ itens, ativa, aoEscolher }: { itens: (Ferramenta | '|')[]; ativa?: string; aoEscolher: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [rola, setRola] = useState<'' | ' rola' | ' rola fim'>('')
  const [dica, setDica] = useState<{ id: string; x: number; y: number } | null>(null)
  const mostrar = (id: string, el: HTMLElement) => { const r = el.getBoundingClientRect(); setDica({ id, x: Math.max(8, Math.min(window.innerWidth - 270, r.left + r.width / 2 - 130)), y: Math.max(8, r.top - 8) }) }
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => setRola(el.scrollWidth <= el.clientWidth + 2 ? '' : el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 ? ' rola fim' : ' rola')
    medir(); el.addEventListener('scroll', medir, { passive: true })
    const ro = new ResizeObserver(medir); ro.observe(el)
    return () => { el.removeEventListener('scroll', medir); ro.disconnect() }
  }, [itens.length])
  if (!itens.length) return null
  const com = dica ? itens.find((f): f is Ferramenta => f !== '|' && f.id === dica.id) : undefined
  return (
    <div ref={ref} className={`v-dock${rola}`} role="toolbar" aria-label="Ferramentas do passo">
      {itens.map((f, i) => f === '|' ? <span key={i} className="v-dock-sep" /> : (
        <button key={f.id} type="button" className={`v-ferr${ativa === f.id ? ' on' : ''}${f.feito ? ' feito' : ''}${f.destaque ? ' destaque' : ''}`} aria-pressed={ativa === f.id} disabled={f.desligada} aria-label={f.nome && f.nome !== f.rot ? `${f.rot}: ${f.nome}` : undefined} onClick={() => aoEscolher(f.id)} style={f.cor ? { ['--cor-etapa' as string]: f.cor } : undefined}
          onMouseEnter={(e) => mostrar(f.id, e.currentTarget)} onMouseLeave={() => setDica(null)} onFocus={(e) => mostrar(f.id, e.currentTarget)} onBlur={() => setDica(null)}>
          <Icone nome={f.icone} tam={21} />{f.rot}{f.selo && <i className="selo">{f.selo}</i>}{f.feito ? <i className="ok" aria-label="feito">✓</i> : f.pontos && f.pontos[0] > 0 ? <i className="ok parcial" aria-label={`${f.pontos[0]} de ${f.pontos[1]}`}>{f.pontos[0]}/{f.pontos[1]}</i> : null}{f.cor && <i className="cor" aria-hidden="true" />}
        </button>
      ))}
      {com && dica && createPortal(<DicaMarco f={com} x={dica.x} y={dica.y} />, document.body)}
    </div>
  )
}

const ALTURAS = { peek: 172, meio: 0.5, cheio: 0.86 }
type Estado = keyof typeof ALTURAS

/**
 * A tela de trabalho, igual em todos os módulos: topo fino, barra de passos, visor grande e o painel de
 * controles (à direita no computador; folha inferior arrastável no celular). Sem menu de navegação.
 */
export function Tela({ qualidade, exemplo: _exemplo, rota, casoAtual, tituloProprio, passos, passo, aoPasso, visor, painel, rodape, resumo, desfazer, refazer, podeDesfazer, podeRefazer, exportar, checklist, abrirArquivo, aoEscolherCaso, atalhos, recolher, linkProprio, passoMarcar = 1, acoesExtras, aoTeclaT, lacunas, recomecar, modo, prontuario, pontos, passosMarcar, abrirPainelInteiro }: {
  /**
   * o caso abriu num passo adiantado com os marcos já postos. Não vira mais caixa no painel (DIRETOR 6.5, um aviso
   * por tela): o selo da escala no visor já diz que é exemplo, e o botão "Refazer as marcações" leva ao começo.
   */
  exemplo?: boolean
  /** o passo em que se marca (o "Refazer as marcações" do último passo leva a ele) */
  passoMarcar?: number
  rota: string
  casoAtual?: string
  /** título no topo quando o usuário abriu a própria radiografia */
  tituloProprio?: string
  qualidade?: DadosImagem
  passos: PassoTela[]
  passo: number
  aoPasso: (i: number) => void
  visor: ReactNode
  painel: ReactNode
  rodape?: ReactNode
  /** a medida principal do passo, em uma linha: no celular fica à vista com a folha recolhida */
  resumo?: string
  /** Na tela estreita, abre na altura máxima ao tocar a alça. */
  abrirPainelInteiro?: boolean
  /** passos em que se marca, quando é mais de um (o Perfil: patela e tíbia); sem isto, só `passoMarcar` */
  passosMarcar?: number[]
  /** os pontos do passo Marcar (usePontosVoltar): a lista com "Remarcar", o ponto ativo e o aviso de "Ponto N desfeito" */
  pontos?: PontosVoltar
  desfazer?: () => void
  refazer?: () => void
  podeDesfazer?: boolean
  podeRefazer?: boolean
  checklist?: () => ChecklistPlano
  exportar?: { rot: string; acao: () => void }[]
  /** texto do prontuário (função pura do módulo): vira o item "Copiar para o prontuário" do menu e, com `botao`, o botão do último passo */
  prontuario?: { texto: () => string; botao?: boolean }
  abrirArquivo?: (f: File) => void | Promise<void>
  aoEscolherCaso?: (c: CasoV2) => void
  /** atalhos de teclado próprios do módulo, para a folha de atalhos ("?") */
  atalhos?: Atalho[]
  /** celular: cada valor novo recolhe a folha (o módulo quer o visor livre, ex.: conferir um marco por vez) */
  recolher?: number
  /**
   * com a radiografia do usuário: o que o link do plano leva (marcos e implantes em fração da imagem, nunca a
   * imagem); sem esta função, a tela com imagem própria não oferece link
   */
  linkProprio?: () => Record<string, string>
  /** slot do cabeçalho, ao lado de desfazer (o botão "Como marcar" do tutorial) */
  acoesExtras?: ReactNode
  /** a tecla T abre o tutorial "Como marcar" (a tela cheia passa para Shift T) */
  aoTeclaT?: () => void
  /** passos do padrão que o módulo não tem: entram desativados, com a razão (a numeração fica igual em todos os módulos) */
  lacunas?: LacunaPasso[]
  /** "Recomeçar marcações" do último passo: `aplicar` devolve os pontos ao exemplo; `desfazer` volta ao que estava */
  recomecar?: { aplicar: () => void; desfazer: () => void }
  /** seletor de modo no alto do painel; `ocultar` são os passos do módulo que só existem ao planejar */
  modo?: { valor: ModoTrabalho; aoMudar: (m: ModoTrabalho) => void; ocultar: number[] }
}) {
  const area = areaDaRota(rota)
  // barra de passos: os do módulo mais as lacunas do padrão (desativadas); `real` liga cada item ao índice do módulo
  const exibir = useMemo(() => {
    const out: PassoVisto[] = []
    const lac = (i: number) => (lacunas ?? []).filter((l) => l.antes === i).forEach((l) => out.push({ rot: l.rot, motivo: l.motivo }))
    const ocultos = modo?.valor === 'medir' ? modo.ocultar : []
    passos.forEach((p, i) => { if (ocultos.includes(i)) return; lac(i); out.push({ ...p, real: i, rot: ocultos.length && i === passos.length - 1 ? 'Laudo' : p.rot }) })
    lac(passos.length)
    return out
  }, [passos, lacunas, modo?.valor, modo?.ocultar])
  const soMedir = modo?.valor === 'medir' && modo.ocultar.length > 0
  // mudou para "Só medir" com um passo oculto aberto: vai ao Laudo (o último)
  useEffect(() => { if (soMedir && modo!.ocultar.includes(passo)) aoPasso(passos.length - 1) }, [soMedir, passo]) // eslint-disable-line react-hooks/exhaustive-deps
  const passoVis = Math.max(0, exibir.findIndex((x) => x.real === passo))
  const irVis = (i: number) => { const r = exibir[i]?.real; if (r !== undefined) aoPasso(r) }
  const numeros = useMemo(() => passos.map((_, i) => exibir.findIndex((x) => x.real === i) + 1), [passos, exibir])
  const caso = casoDe(rota, casoAtual)
  const [menu, setMenu] = useState<'checklist' | 'exportar' | 'atalhos' | 'recomecar' | null>(null)
  // tira de miniaturas dos casos (abre abaixo do cabeçalho; nunca cobre a radiografia)
  const [tira, setTira] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  const [recado, setRecado] = useState<{ t: string; erro?: boolean; desfazer?: () => void; rot?: string } | null>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialogo.current
    if (!menu || !el) return
    const origem = document.activeElement
    el.showModal()
    return () => {
      el.close()
      if (origem instanceof HTMLElement || origem instanceof SVGElement) origem.focus({ preventScroll: true })
    }
  }, [menu])
  // recarregou a página com uma radiografia própria aberta: ela não fica guardada, e a pessoa precisa saber disso
  useEffect(() => { const t = avisoRecarga(); if (t) setRecado({ t, erro: true }) }, [])
  useEffect(() => { if (!recado) return; const t = setTimeout(() => setRecado(null), recado.erro ? 6000 : 5000); return () => clearTimeout(t) }, [recado])
  // Voltar ponto: o botão, o Ctrl+Z e o Backspace passam pelo mesmo desfazer do módulo. Com a lista de pontos, o aviso
  // nomeia o ponto ("Ponto 7 desfeito: clique na imagem para marcar de novo") e oferece Refazer.
  const voltar = () => {
    if (!desfazer || !podeDesfazer) return
    desfazer()
    if (!pontos) setRecado({ t: 'Marcação desfeita.', desfazer: refazer, rot: 'Refazer' })
  }
  const refazerRef = useRef(refazer); refazerRef.current = refazer
  const nDesfeito = pontos?.desfeito?.n
  useEffect(() => {
    if (!nDesfeito || !pontos?.desfeito) return
    setRecado({ t: avisoDeVolta(pontos, pontos.desfeito.ids), desfazer: () => refazerRef.current?.(), rot: 'Refazer' })
  }, [nDesfeito]) // eslint-disable-line react-hooks/exhaustive-deps
  const aceitaPar = rota === 'radio-distal'
  const abrir = useCallback(async (f: File) => {
    if (!aceitaPar && segundaDoPunho(f)) {
      setRecado({ t: 'Abra as duas vistas do punho na ferramenta Rádio distal.', erro: true })
      return
    }
    try { await abrirArquivo?.(f); setRecado({ t: AVISO_ANONIMIZAR }) } catch (e) { setRecado({ t: (e as Error).message, erro: true }) }
  }, [abrirArquivo, aceitaPar])
  const abrirSelecao = useCallback((files: FileList | null) => {
    try {
      const f = prepararEnvioRx(files, aceitaPar)
      if (!f) return
      setMenu(null)
      setTira(false)
      void abrir(f)
    } catch (erro) { setRecado({ t: (erro as Error).message, erro: true }) }
  }, [abrir, aceitaPar])
  useEffect(() => {
    if (!abrirArquivo) return
    const colar = (e: ClipboardEvent) => {
      if (e.defaultPrevented || !e.clipboardData?.files.length) return
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input, textarea, dialog'))) return
      e.preventDefault()
      abrirSelecao(e.clipboardData.files)
    }
    addEventListener('paste', colar)
    return () => removeEventListener('paste', colar)
  }, [abrirArquivo, abrirSelecao])
  // radiografia escolhida no Início ("Subir radiografia"): abre aqui, uma vez
  useEffect(() => { if (abrirArquivo) { const f = tomarArquivo(); if (f) void abrir(f) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // folha inferior (celular)
  const [folha, setFolha] = useState<Estado>('peek')
  const [arrasto, setArrasto] = useState<number | null>(null)
  const ini = useRef<{ y: number; h: number } | null>(null)
  const rola = useRef<HTMLDivElement>(null)
  const rodapeRef = useRef<HTMLDivElement>(null)
  const telaRef = useRef<HTMLDivElement>(null)
  const asideRef = useRef<HTMLElement>(null)
  // painel do computador: largura ajustável (salva no aparelho) e recolher
  const pn = usePainel()
  const recolhidoPc = pn.recolhido && !pn.celular
  const avisos = useAvisos(rola, passo)
  const det = useDetalhes(rola, passo)
  useCliqueNoMouse(telaRef)
  // trocar de passo: o conteúdo do painel entra com um esmaecer curto (nunca com movimento reduzido)
  const passoAnim = useRef(passo)
  useEffect(() => {
    if (passoAnim.current === passo) return
    passoAnim.current = passo
    if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return
    rola.current?.animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }, [passo])
  // celular: a folha recolhida mostra exatamente o aviso de exemplo, a instrução inteira e o rodapé; o corte cai
  // no espaço depois da instrução (nunca no meio de uma frase ou de um botão)
  const [peekMed, setPeekMed] = useState<number | null>(null)
  const [, setLarguraJanela] = useState(0)
  // celular: trocar a sub-etapa ("Próximo"/"Anterior" dentro do painel) muda a instrução sem mudar o passo; se o
  // painel estava rolado até os botões, a nova instrução ficava cortada no alto. Volta ao começo e, se a folha
  // estava recolhida, abre até o meio para a instrução e os botões ficarem à vista juntos.
  const instrucaoAntes = useRef<{ passo: number; t: string } | null>(null)
  useLayoutEffect(() => {
    const el = rola.current, ins = el?.querySelector<HTMLElement>('.v-instrucao')
    const t = ins?.textContent ?? '', antes = instrucaoAntes.current
    instrucaoAntes.current = { passo, t }
    if (el && antes && antes.passo === passo && antes.t !== t && el.scrollTop > 0 && window.innerWidth <= 860) {
      el.scrollTop = 0
      setFolha((f) => (f === 'peek' ? 'meio' : f))
    }
  })
  useLayoutEffect(() => {
    const el = rola.current, ins = el?.querySelector<HTMLElement>('.v-instrucao'), aside = asideRef.current
    if (!el || !ins || !aside || window.innerWidth > 860) { setPeekMed(null); return }
    // a instrução é a primeira coisa do painel (fixa no alto): a folha recolhida mostra alça, cabeça, instrução e rodapé
    const fim = ins.getBoundingClientRect().bottom - aside.getBoundingClientRect().top
    const h = Math.round(Math.min(window.innerHeight * 0.5, Math.max(140, fim + 8 + (rodapeRef.current?.offsetHeight ?? 0))))
    setPeekMed((v) => (v !== null && Math.abs(v - h) < 3 ? v : h))
  })
  useEffect(() => { const r = () => setLarguraJanela(window.innerWidth); addEventListener('resize', r); return () => removeEventListener('resize', r) }, [])
  const peek = peekMed ?? ALTURAS.peek + (resumo ? 26 : 0)
  const alturaDe = (e: Estado) => (e === 'peek' ? peek : Math.max(peek, Math.round(window.innerHeight * ALTURAS[e])))
  const hAtual = arrasto ?? alturaDe(folha)
  // passo novo: folha recolhida e o painel no começo (a instrução à vista, nunca rolado nos cartões)
  useEffect(() => { setFolha('peek'); rola.current?.scrollTo({ top: 0 }) }, [passo])
  useEffect(() => { if (recolher !== undefined) setFolha('peek') }, [recolher])
  // ---- salvar neste aparelho (nunca com a radiografia do usuário aberta: a imagem não é guardada)
  const podeSalvar = !tituloProprio
  const temMenu = !!checklist || podeSalvar || !!exportar?.length || !!prontuario
  const tituloCaso = tituloProprio ?? caso?.titulo ?? ROTAS[rota]?.titulo ?? ''
  // Guarde a rota do caso enquanto ele está aberto. Na desmontagem o endereço já é o da próxima tela.
  const identificacao = useMemo(() => ({
    hash: typeof location === 'undefined' ? '' : location.hash.replace(/^#/, ''), titulo: tituloCaso, area: area?.area ?? '', miniatura: caso?.miniatura,
  }), [rota, casoAtual, tituloCaso, area?.area, caso?.miniatura])
  const salvarAqui = () => {
    if (!podeSalvar) return
    setMenu(null)
    let salvo = false
    try { salvo = !!salvar({ ...identificacao, em: Date.now(), dados: fotografarSessao() }) } catch { /* sessão bloqueada */ }
    setRecado(salvo ? { t: 'Salvo neste aparelho. Reabra pelo Início, em "Continuar".' } : { t: 'Este navegador não deixou salvar (armazenamento cheio ou bloqueado).', erro: true })
  }
  // ---- link do plano: o estado vai no endereço; a radiografia do usuário nunca vai junto
  const podeLink = podeSalvar || !!linkProprio
  useEffect(() => { const a = tomarAvisoLink(); if (a) setRecado({ t: a }) }, [])
  const copiarLink = async () => {
    setMenu(null)
    let url = ''
    try { url = await montarLink(podeSalvar ? chavesDaRota(rota) : linkProprio!()) } catch { setRecado({ t: 'Não consegui montar o link neste navegador.', erro: true }); return }
    const sem = podeSalvar ? 'Ele leva o plano; a radiografia do exemplo já está no app.' : 'Sem a sua radiografia: quem abrir precisa abrir a mesma imagem.'
    try { await navigator.clipboard.writeText(url); setRecado({ t: `Link copiado. ${sem}` }) } catch { window.prompt(`Copie o link. ${sem}`, url) }
  }
  // "Continuar de onde parei": depois que a pessoa mexe em algo, o estado vai para o último planejamento (a cada 3 s e ao sair)
  useEffect(() => {
    if (!podeSalvar) return
    let base: string | null = null, gravado = '', mudou = false
    const ver = () => {
      let dados: Record<string, string>
      try { dados = fotografarSessao() } catch { return }
      const atual = JSON.stringify(dados)
      if (base === null) { base = atual; return }
      if (atual !== base) mudou = true
      if (mudou && atual !== gravado && guardarUltimo({ ...identificacao, em: Date.now(), dados })) gravado = atual
    }
    const t0 = setTimeout(ver, 0), t = setInterval(ver, 3000)
    const sair = () => { if (base !== null) ver() }
    addEventListener('pagehide', sair)
    return () => { clearTimeout(t0); clearInterval(t); removeEventListener('pagehide', sair); sair() }
  }, [podeSalvar, identificacao])

  // ---- atalhos de teclado (computador): "?" abre a folha
  const escolher = (c: CasoV2) => {
    setMenu(null)
    if (aoEscolherCaso && c.rota === rota) { history.replaceState(null, '', hrefCaso(c)); aoEscolherCaso(c) }
    else location.hash = hrefCaso(c)
  }
  const marcando = (passosMarcar ?? [passoMarcar]).includes(passo)
  const emMarcar = marcando && !!desfazer
  const acoes = useRef({ aoPasso: irVis, passos: exibir.length, temExportar: temMenu, salvarAqui, escolher, caso, aoTeclaT, alternarPainel: pn.alternar, voltar, voltarAtivo: false })
  acoes.current = { aoPasso: irVis, passos: exibir.length, temExportar: temMenu, salvarAqui, escolher, caso, aoTeclaT, alternarPainel: pn.alternar, voltar, voltarAtivo: emMarcar && !menu }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || modalAberto() || alvoDeTexto(e.target)) return
      const a = acoes.current
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); a.salvarAqui(); return }
      if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && a.voltarAtivo) { e.preventDefault(); a.voltar(); return }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === '?') { e.preventDefault(); setMenu((m) => (m === 'atalhos' ? null : 'atalhos')); return }
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= a.passos) { a.aoPasso(Number(e.key) - 1); return }
      if ((e.key === '[' || e.key === ']') && a.caso) { const v = vizinho(a.caso, e.key === ']' ? 1 : -1); if (v) a.escolher(v); return }
      const k = e.key.toLowerCase()
      if (k === 'c') setTira((t) => !t)
      else if (k === 'p' && window.innerWidth > 860) a.alternarPainel()
      else if (k === 'x' && a.temExportar) setMenu('exportar')
      else if (k === 't' && a.aoTeclaT && !e.shiftKey) a.aoTeclaT()
      else if (k === 't') { if (document.fullscreenElement) void document.exitFullscreen?.(); else void document.documentElement.requestFullscreen?.().catch(() => undefined) }
    }
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla)
  }, [])

  const ultimo = passo === passos.length - 1 && passos.length > 1 && passoMarcar >= 0 && passoMarcar < passo
  // último passo: o botão principal é sempre "Salvar e exportar"; o caminho para outro módulo fica como segunda ação
  const botaoFinal = passo === passos.length - 1 && passos.length > 1 && (temMenu)
    ? <button type="button" className="v-btn primario salvar-final" onClick={() => setMenu('exportar')}><Icone nome="exportar" tam={18} />Salvar e exportar</button> : null
  const planejarComEstas = soMedir && passo === passos.length - 1
    ? <button type="button" className="v-btn borda planejar-estas" onClick={() => { const i = Math.min(...modo!.ocultar); modo!.aoMudar('planejar'); aoPasso(i) }}>Planejar a cirurgia com estas marcações<Icone nome="seta" tam={18} /></button> : null
  const blocoVoltar = emMarcar ? <div className="v-voltar-bloco">
    <BarraVoltar voltar={voltar} refazer={refazer} podeDesfazer={!!podeDesfazer} podeRefazer={!!podeRefazer} />
    {pontos && pontos.itens.length > 0 && <ListaPontos pontos={pontos} />}
  </div> : null
  const refazer1 = ultimo && !tituloProprio && !!caso && caso.tipo !== 'sua-radiografia' && caso.rota === rota
  return (
    <NumerosPasso.Provider value={{ numeros, laudo: soMedir }}>
    <VoltarNoPasso.Provider value={{ passo, marcar: emMarcar, bloco: blocoVoltar }}>
    <div ref={telaRef}
      onDragOver={abrirArquivo ? e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() } : undefined}
      onDrop={abrirArquivo ? e => {
        if (!e.dataTransfer.files.length) return
        e.preventDefault()
        abrirSelecao(e.dataTransfer.files)
      } : undefined}
      className={`v-tela${recolhidoPc ? ' painel-recolhido' : ''}`} style={{ ['--folha-h' as string]: `${hAtual}px`, ['--folha-peek' as string]: `${peek}px`, ['--painel-w' as string]: `${recolhidoPc ? PAINEL_RECOLHIDO : pn.largura}px` }}>
      <header className="v-topo">
        <a className="v-btn icone" href="#/" aria-label="Voltar ao início" title="Início"><Icone nome="voltar" tam={22} /></a>
        <div className="v-topo-titulo"><small>{area?.area}</small><b>{ROTAS[rota]?.titulo ?? ''}</b></div>
        <div className="v-topo-meio">
          {caso ? <SetasCaso atual={caso} proprio={tituloProprio} aberta={tira} alternar={() => setTira((t) => !t)} ir={escolher} />
            : <b className="v-topo-so">{tituloProprio ?? ROTAS[rota]?.titulo}</b>}
        </div>
        <div className="v-topo-dir">
          {acoesExtras}
          {desfazer && <button type="button" className="v-btn icone" onClick={desfazer} disabled={!podeDesfazer} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><Icone nome="desfazer" /></button>}
          {refazer && <button type="button" className="v-btn icone" onClick={refazer} disabled={!podeRefazer} aria-label="Refazer" title="Refazer (Ctrl+Y)"><Icone nome="refazer" /></button>}
          <button type="button" className="v-btn icone so-pc" onClick={() => setMenu('atalhos')} aria-label="Atalhos de teclado" title="Atalhos de teclado (?)"><Icone nome="teclado" /></button>
          {temMenu && <button type="button" className="v-btn borda" onClick={() => setMenu('exportar')} aria-label="Salvar e exportar" title="Salvar e exportar (X)"><Icone nome="exportar" tam={18} /><span className="rot">Salvar e exportar</span></button>}
        </div>
      </header>

      {tira && <TiraCasos atual={caso} ir={(c) => { setTira(false); escolher(c) }} abrirArquivo={abrirArquivo ? () => { setTira(false); arquivo.current?.click() } : undefined} fechar={() => setTira(false)} />}

      <nav className="v-passos" aria-label="Passos">
        {exibir.map((p, i) => (
          <span key={p.rot} style={{ display: 'contents' }}>
            {i > 0 && <span className="v-passo-sep" aria-hidden="true" />}
            {p.motivo !== undefined
              ? <button type="button" className="v-passo desativado" aria-disabled="true" data-motivo={p.motivo} title={`${p.rot}: ${p.motivo}`} aria-label={`${i + 1}. ${p.rot}, desativado: ${p.motivo}`} onClick={(e) => e.preventDefault()}>
                <span className="n">{i + 1}</span><span className="rot">{p.rot}</span>
              </button>
              : <button type="button" className={`v-passo${i === passoVis ? ' ativo' : ''}${p.feito ? ' feito' : ''}${p.pendente ? ' pendente' : ''}`} disabled={p.bloqueado} aria-current={i === passoVis ? 'step' : undefined} onClick={() => irVis(i)}>
                <span className="n">{i + 1}</span><span className="rot">{p.rot}</span>
                {p.feito && i !== passoVis && <i className="v-passo-ok" aria-label="feito"><Icone nome="check" tam={12} larg={3} /></i>}
                {p.pendente && !p.feito && <i className="v-passo-pend" aria-label="pendente" title="Pendente" />}
              </button>}
          </span>
        ))}
      </nav>

      <main className="v-visor">{pn.celular && <AvisoComputador />}
        <MarcacaoAtiva.Provider value={marcando ? `${rota}:${casoAtual}:${passo}` : ''}>{visor}</MarcacaoAtiva.Provider>
        {emMarcar && <BarraVoltar no="visor" voltar={voltar} refazer={refazer} podeDesfazer={!!podeDesfazer} podeRefazer={!!podeRefazer} />}
      </main>

      <aside ref={asideRef} className={`v-painel${arrasto !== null ? ' arrastando' : ''}${recolhidoPc ? ' recolhido' : ''}`} aria-label="Controles do passo" data-larg={faixaDe(pn.largura)}>
        {!pn.celular && !recolhidoPc && <Divisor tela={telaRef} largura={pn.largura} min={pn.min} max={pn.max} padrao={pn.padrao} fixar={pn.fixar} alternar={pn.alternar} />}
        {recolhidoPc && <FaixaRecolhida passos={exibir} passo={passoVis} abrir={pn.alternar} />}
        <button type="button" className="v-folha-alca" aria-label={folha === 'peek' ? 'Abrir painel' : 'Recolher painel'}
          onClick={() => {
            // O clique disparado ao soltar a alça não desfaz a altura escolhida no arrasto.
            if (arrasto === null) setFolha(f => f === 'peek' ? (abrirPainelInteiro ? 'cheio' : 'meio') : 'peek')
          }}
          onPointerDown={(e) => { ini.current = { y: e.clientY, h: hAtual }; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => { if (ini.current && Math.abs(e.clientY - ini.current.y) > 4) setArrasto(Math.max(peek, Math.min(window.innerHeight * ALTURAS.cheio, ini.current.h - (e.clientY - ini.current.y)))) }}
          onPointerUp={() => {
            if (arrasto !== null) {
              const alvo = (['peek', 'meio', 'cheio'] as Estado[]).reduce((a, b) => (Math.abs(alturaDe(b) - arrasto) < Math.abs(alturaDe(a) - arrasto) ? b : a))
              setFolha(alvo)
              requestAnimationFrame(() => setArrasto(null))
            }
            ini.current = null
          }} />
        {modo && <div className="v-modo"><Seg rotulo="Modo de trabalho" cheio valor={modo.valor} aoMudar={modo.aoMudar} opcoes={[{ v: 'medir' as ModoTrabalho, r: 'Só medir e classificar' }, { v: 'planejar' as ModoTrabalho, r: 'Planejar a cirurgia' }]} /></div>}
        <CabecaPainel passos={exibir} passo={passoVis} aoPasso={irVis} refazer={refazer1 ? () => setMenu('recomecar') : undefined} recolher={pn.celular ? undefined : pn.alternar} />
        <div ref={rola} className={`v-painel-rola${avisos.abertos ? ' avisos-abertos' : ''}${det.aberto ? ' det-aberto' : ''}`}>
          {tituloProprio && qualidade && <QualidadeImagem oculto={passo > passoMarcar && !passosMarcar?.includes(passo)} key={`${rota}:${qualidade.incidencia}:${qualidade.versao ?? ''}`} rota={rota} dados={qualidade} />}
          {prontuario?.botao && passo === passos.length - 1 && passos.length > 1 && <div className="v-pront-topo l-laudo"><BotaoProntuario texto={prontuario.texto()} /></div>}{painel}{det.botao}</div>
        {avisos.botao}
        {(rodape || botaoFinal || planejarComEstas) && <div ref={rodapeRef} className={`v-rodape-painel${botaoFinal || planejarComEstas ? ' final' : ''}`}>{resumo && <p className="v-resumo" tabIndex={resumo.includes('referência:') ? 0 : undefined}>{resumo}</p>}{botaoFinal}{rodape}{planejarComEstas}</div>}
      </aside>

      {menu && (
        <dialog ref={dialogo} className="v-menu-fundo" role="dialog" aria-modal="true"
          aria-label={menu === 'checklist' ? 'Checklist pré-operatório' : menu === 'atalhos' ? 'Atalhos de teclado' : menu === 'recomecar' ? 'Recomeçar marcações' : 'Salvar e exportar'}
          onCancel={e => { e.preventDefault(); setMenu(null) }} onClick={() => setMenu(null)}
          onKeyDown={e => {
            e.stopPropagation()
            if (e.key !== 'Tab') return
            const botoes = e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
            const inicio = botoes[0], fim = botoes[botoes.length - 1]
            if (e.target === (e.shiftKey ? inicio : fim)) {
              e.preventDefault()
              ;(e.shiftKey ? fim : inicio).focus()
            }
          }}>
          <div className={`v-menu${menu === 'atalhos' ? ' v-menu-atalhos' : ''}`} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="v-menu-fechar v-btn icone" onClick={() => setMenu(null)} aria-label="Fechar"><Icone nome="fechar" /></button>
            {menu === 'checklist' && checklist && !soMedir ? <Checklist titulo={ROTAS[rota]?.titulo ?? 'Planejamento cirúrgico'} plano={checklist()} voltar={() => setMenu('exportar')} />
              : menu === 'recomecar' ? <div className="v-confirma">
              <h4>Recomeçar as marcações?</h4>
              <p>Os pontos voltam ao exemplo e você volta ao passo Marcar. Dá para desfazer logo depois (Ctrl Z).</p>
              <div className="v-confirma-botoes">
                <button type="button" className="v-btn borda" onClick={() => setMenu(null)}>Cancelar</button>
                <button type="button" className="v-btn primario" onClick={() => {
                  setMenu(null)
                  if (recomecar) { recomecar.aplicar(); setRecado({ t: 'Marcações recomeçadas.', desfazer: recomecar.desfazer }) }
                  aoPasso(passoMarcar)
                }}>Recomeçar</button>
              </div>
            </div> : menu === 'atalhos' ? <FolhaAtalhos passos={exibir.length} proprios={atalhos} temExportar={temMenu} comoMarcar={!!aoTeclaT} /> : <>
              {podeSalvar && <>
                <h4>Neste aparelho</h4>
                <button type="button" className="v-menu-item" onClick={salvarAqui}>
                  <span className="v-mi-ico"><Icone nome="salvar" /></span><span>Salvar o planejamento<small>Reabre pelo Início · nada sai do aparelho</small></span>
                </button>
              </>}
              {podeLink && <>
                <h4>Compartilhar</h4>
                <button type="button" className="v-menu-item" onClick={() => void copiarLink()}>
                  <span className="v-mi-ico"><Icone nome="copiar" /></span><span>Copiar link do plano<small>{podeSalvar ? 'Marcos, implantes e escolhas no endereço · sem servidor' : 'Só marcos e implantes · a sua radiografia não vai junto'}</small></span>
                </button>
              </>}
              {prontuario && <>
                <h4>Prontuário</h4>
                <button type="button" className="v-menu-item" onClick={() => { const t = prontuario.texto(); setMenu(null); void copiarTexto(t).then((ok) => setRecado(ok ? { t: 'Copiado ✓ para o prontuário.' } : { t: 'O navegador bloqueou a cópia. Use "Ver o texto" no último passo.', erro: true })) }}>
                  <span className="v-mi-ico"><Icone nome="copiar" /></span><span>Copiar para o prontuário<small>Texto puro, sem nome de paciente · a conferir pelo médico</small></span>
                </button>
              </>}
              {!!exportar?.length && <h4>Exportar</h4>}
              {checklist && !soMedir && <button type="button" className="v-menu-item" onClick={() => setMenu('checklist')}>
                <span className="v-mi-ico"><Icone nome="pdf" /></span><span>Checklist pré-operatório<small>Centro cirúrgico e empresa · PDF de uma página</small></span>
              </button>}
              {(exportar ?? []).map((x) => (
                <button key={x.rot} type="button" className="v-menu-item" onClick={() => { setMenu(null); x.acao() }}>
                  <span className="v-mi-ico"><Icone nome={/PDF/.test(x.rot) ? 'pdf' : /Imagem/.test(x.rot) ? 'imagem' : 'arquivo'} /></span><span>{x.rot}</span>
                </button>
              ))}
            </>}
          </div>
        </dialog>
      )}
      {abrirArquivo && <input ref={arquivo} type="file" multiple={aceitaPar} hidden accept=".dcm,.dicom,.ima,application/dicom,image/png,image/jpeg,image/webp" onChange={(e) => { abrirSelecao(e.target.files); e.target.value = '' }} />}
      {recado && <div className={`v-recado${recado.erro ? ' erro' : ''}`} role="status" onClick={() => setRecado(null)}>{recado.t}{recado.desfazer && <button type="button" className="v-recado-acao" onClick={(e) => { e.stopPropagation(); recado.desfazer?.(); setRecado(null) }}>{recado.rot ?? 'Desfazer'}</button>}</div>}
    </div>
    </VoltarNoPasso.Provider>
    </NumerosPasso.Provider>
  )
}

export interface Atalho { tecla: string; acao: string }

/** Foco num campo de texto: as teclas são do campo, não atalhos. */
export const alvoDeTexto = (t: EventTarget | null) => { const el = t as HTMLElement | null; return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) }

/** Folha de atalhos: só o que funciona nesta tela (o visor de marcos tem os seus; o módulo pode somar os próprios). */
function FolhaAtalhos({ passos, proprios, temExportar, comoMarcar }: { passos: number; proprios?: Atalho[]; temExportar: boolean; comoMarcar?: boolean }) {
  const visor = typeof document !== 'undefined' && !!document.querySelector('[data-visor-svg]')
  const grupos: [string, Atalho[]][] = [
    ['Geral', [
      { tecla: `1–${passos}`, acao: 'Ir ao passo' },
      { tecla: 'Ctrl Z', acao: 'Desfazer' }, { tecla: 'Backspace', acao: 'Voltar o último ponto (passo Marcar)' }, { tecla: 'Ctrl Shift Z', acao: 'Refazer (ou Ctrl Y)' },
      ...(temExportar ? [{ tecla: 'Ctrl S', acao: 'Salvar neste aparelho' }, { tecla: 'X', acao: 'Salvar e exportar' }] : []),
      { tecla: '[ ]', acao: 'Caso anterior e próximo' }, { tecla: 'P', acao: 'Recolher ou abrir o painel' }, { tecla: 'C', acao: 'Outros casos' }, ...(comoMarcar ? [{ tecla: 'T', acao: 'Como marcar' }, { tecla: 'Shift T', acao: 'Tela cheia' }] : [{ tecla: 'T', acao: 'Tela cheia' }]), { tecla: 'Esc', acao: 'Fechar' },
    ]],
    ...(visor ? [['Radiografia', [
      { tecla: '+ −', acao: 'Aproximar e afastar' }, { tecla: '0', acao: 'Região ou imagem inteira' },
      { tecla: 'O', acao: 'Segurar: só a radiografia' }, { tecla: 'I', acao: 'Inverter' }, { tecla: 'J', acao: 'Brilho e contraste' }, { tecla: 'L', acao: 'Camadas' },
      { tecla: 'Tab', acao: 'Próximo ponto' }, { tecla: 'Setas', acao: 'Mover o ponto 1 px (Shift: 10)' },
    ]] as [string, Atalho[]]] : []),
    ...(proprios?.length ? [['Neste módulo', proprios] as [string, Atalho[]]] : []),
  ]
  return <>
    {grupos.map(([g, itens]) => (
      <div key={g} className="v-atalhos">
        <h4>{g}</h4>
        <dl>{itens.map((x) => <div key={x.tecla + x.acao}><dt>{x.tecla.split(' ').map((t, i) => <kbd key={i}>{t}</kbd>)}</dt><dd>{x.acao}</dd></div>)}</dl>
      </div>
    ))}
  </>
}

/** Cabeçalho do painel: número do passo, nome e UMA frase. */
export function Instrucao({ n, titulo, frase, cor }: { n: number; titulo: string; frase: ReactNode; /** cor da medida da etapa (passo Marcar) */ cor?: string }) {
  // com lacunas na barra de passos, o número é o da barra (n é o passo do módulo, a partir de 1)
  const ctx = useContext(NumerosPasso)
  const n0Modulo = n
  const n0 = ctx?.numeros[n - 1] || n
  if (ctx?.laudo && titulo === 'Conferir') titulo = 'Laudo'
  const voltar = useContext(VoltarNoPasso)
  return (
    <>
      <div className={`v-instrucao${cor ? ' com-cor' : ''}`} style={cor ? { ['--cor-etapa' as string]: cor } : undefined}>
        <span className="n">{n0}</span>
        <div><h2>{titulo}</h2><p>{frase}</p></div>
      </div>
      {voltar && voltar.marcar && voltar.passo === n0Modulo - 1 && voltar.bloco}
    </>
  )
}

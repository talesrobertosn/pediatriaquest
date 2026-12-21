/**
 * "Medir sozinho" nas ferramentas guiadas por marcos (DIRETOR, seção 5): botão no dock (atalho M) e no painel,
 * análise no WebWorker, PRÉVIA tracejada na cor da confiança, "Conferir um a um" (começa pelos de menor
 * confiança), Aplicar tudo / Descartar / Desfazer, e o caminho "Eu marco" ao lado (o tutorial com bolinhas é
 * outro pacote: aqui só o gancho, o evento `planejador:eu-marco`).
 *
 * O resultado aplicado vira marcos normais do estado da tela (a mesma `p` que o arraste usa), num passo só de
 * desfazer; quem planeja o implante a partir dos marcos lê esse estado.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Vec } from '../../nucleo/geometria'
import { LIMIAR_MEDIA, type MarcoSugerido, type NivelMotor } from '../../nucleo/motor/contrato'
import { limiaresMedir, nivelCom } from '../../nucleo/motor/calibracao'
import type { ResultadoAtlas } from '../../nucleo/motor/atlas'
import { medirVistasPunho, idsPorVistaPunho } from '../../nucleo/motor/vistasPunho'
import { Icone } from '../icones'
import { CobbAutomatico } from './CobbAutomatico'
import { composta, type Incidencia } from '../catalogo/entrega'
import { motivoBloqueioMotor, redeNoPlano } from './incidencias'
import { ladoDoAtlas, ladoDosMarcos, usaRedePelve } from '../../nucleo/motor/lados'
import { aplicacaoAtual, aplicarConfirmados, confirmarMarco } from './revisao'
import type { Ferramenta } from '../Tela'
import type { Regiao } from '../VisorSvg'
import { ferramentasDaChave, type AtlasDescritor } from './atlasCasos'
import { abstencaoMedida, acertoMedido, textoAcerto } from './acertoMedido'
import { textoContagem, type Sugestoes } from '../fraturas/alvoSugestao'

/** Cor da prévia por confiança (a média em âmbar; a alta em verde-petróleo). */
export const COR_NIVEL: Record<NivelMotor, string> = { alta: '#1fa38a', moderada: '#f2b230', baixa: '#ef6a5f' }

interface Sugerido { id: string; p: Vec | null; confianca: number; motivo?: string }
type ResumoVista = { nome: 'PA' | 'perfil'; ids: string[]; total: number }
type Estado = null | { lendo: true; t0: number; vista?: string } | { lendo: false; vistas?: ResumoVista[]; marcos: Sugerido[]; avisos: string[]; ms: number; aplicado?: Record<string, Vec>; erro?: string; /** por que nada saiu (contraste, borda, região, sem modelo) */ causa?: string; /** a rede de pelve entrou na leitura */ rede?: boolean }

export interface PropsMedir {
  /** Divisão única para a marcação manual e para os dois recortes enviados aos motores. */
  parPunho?: { corte: number; perfilEsquerda: boolean | null }
  chave: string
  descritores: AtlasDescritor[]
  imagens: { url: string; x: number; w: number; h: number }[]
  largura: number
  altura: number
  propria: boolean
  incidencia?: Incidencia
  multiplas?: boolean
  /** marcos que este caso usa (os do motor que não estiverem aqui são ignorados) */
  ids: string[]
  p: Record<string, Vec>
  /** Pontos realmente conferidos na radiografia própria, sem os do exemplo. */
  postos?: ReadonlySet<string>
  nomeDe: (id: string) => string
  /** substitui os marcos num passo só de desfazer */
  aplicar: (novos: Record<string, Vec>) => void
  desfazer: () => void
  /** leva o painel à etapa do marco (para ele ficar ativo e arrastável no "Conferir um a um") */
  irPara: (id: string) => void
  /** o botão vale neste passo (Marcar, fora da prova, com imagem) */
  ligado: boolean
  /** motor próprio da ferramenta no lugar do motor por atlas ('halux': pé AP, eixos pelas corticais) */
  motor?: 'halux'
  /** pares de marcos que formam um eixo: a prévia desenha o traço entre eles (para conferir se passa no meio do osso) */
  pares?: [string, string][]
  /**
   * Alvo na sugestão (radiografia própria, uma medida de cada vez): a tela desenha cada sugestão como o alvo
   * numerado da etapa e aceita ponto a ponto; aqui não há prévia de todas de uma vez nem "Aplicar tudo".
   * `nestaEtapa`: os marcos da etapa atual (para o contador "2 nesta etapa").
   */
  alvos?: { nestaEtapa: readonly string[]; postos?: ReadonlySet<string> }
  /** número do ponto no módulo (o mesmo do guia e da bolinha) */
  numeroDe?: (id: string) => number | undefined
  /** vista do ponto ("PA", "Perfil") nas imagens compostas */
  vistaDe?: (id: string) => string | undefined
  /** chamado depois de todos os pontos conferidos (a tela segue para o passo seguinte) */
  aoConcluir?: () => void
}

/** Problemas da própria imagem que explicam por que nada saiu: pouco contraste ou osso cortado na borda lateral. */
export function problemaDaImagem(img: ImageData): string | undefined {
  const { data, width: w, height: h } = img, n = w * h
  if (!n) return undefined
  const lum = new Float32Array(n)
  let soma = 0
  for (let i = 0; i < n; i++) { const v = (0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2]) / 255; lum[i] = v; soma += v }
  const m = soma / n
  let v2 = 0
  for (let i = 0; i < n; i++) v2 += (lum[i] - m) ** 2
  const dp = Math.sqrt(v2 / n)
  if (dp < 0.07) return 'a imagem tem pouco contraste (quase toda da mesma tonalidade)'
  const faixa = Math.max(2, Math.round(w * 0.02)), lim = m + 0.8 * dp
  for (const x0 of [0, w - faixa]) {
    let claros = 0
    for (let y = 0; y < h; y++) for (let x = x0; x < x0 + faixa; x++) if (lum[y * w + x] > lim) claros++
    if (claros / (h * faixa) > 0.35) return 'o osso aparece cortado na borda lateral da imagem'
  }
  return undefined
}

/** Tempo máximo da rede (a primeira vez inclui baixar o modelo, 25 MB): passou disso, mede sem ela. */
const TEMPO_REDE_MS = 90_000
/** Tempo máximo de toda a leitura (rede, worker do punho, atlas): depois disso a tela sai de "analisando". */
const TEMPO_TOTAL_MS = 150_000

/** A rede de pelve sobre a imagem-alvo (px da imagem-alvo), ou null se ela não carregar, falhar ou demorar demais. */
async function lerRedePelve(img: ImageData, ids: string[], ladoA: 'esq' | 'dir'): Promise<MarcoSugerido[] | null> {
  try {
    const [{ REDE_LIGADA, motorRede }, { refsDoLado }] = await Promise.all([import('./rede'), import('../../nucleo/motor/lados')])
    if (!REDE_LIGADA) return null
    const espera = new Promise<null>((ok) => setTimeout(() => ok(null), TEMPO_REDE_MS))
    const r = await Promise.race([motorRede(ids, 512, refsDoLado(ladoA, img.width, img.height)).detectar(img), espera])
    return r ? r.marcos.filter((m) => m.p) : null
  } catch { return null }
}

export function useMedirSozinho(pr: PropsMedir) {
  const [est, setEst] = useState<Estado>(null)
  const [umAUm, setUmAUm] = useState<{ i: number; ids: string[]; certos: string[] } | null>(null)
  const [revisados, setRevisados] = useState<string[] | null>(null)
  const [lado, setLado] = useState<'atlas' | 'oposto'>('atlas')
  const [msg, setMsg] = useState('')
  const [ajustando, setAjustando] = useState<string | null>(null)
  const [ajustados, setAjustados] = useState<string[]>([])
  const [concluido, setConcluido] = useState(false)
  // guia "Como marcar" dos pontos que ficaram para a pessoa (abre sozinho quando há algum)
  const [guiaAberto, setGuiaAberto] = useState(false)
  const geracao = useRef(0)
  const controle = useRef<AbortController | null>(null)
  const dupla = pr.propria && pr.chave === 'radio-distal' && pr.incidencia === 'ap-perfil'
  const divisao = pr.parPunho?.corte ?? Math.round(pr.largura / 2)
  const perfilEsquerda = pr.parPunho?.perfilEsquerda ?? false
  const identidade = JSON.stringify([pr.chave, pr.incidencia, pr.parPunho?.corte, pr.parPunho?.perfilEsquerda, pr.largura, pr.altura, pr.imagens.map(im => im.url)])
  const postos = useRef(pr.alvos?.postos)
  postos.current = pr.alvos?.postos

  // as ferramentas do motor deste caso e os atlas de cada uma (no caso de exemplo, sem a própria imagem)
  const planos = useMemo(() => {
    const filtrar = pr.propria && pr.incidencia && pr.incidencia !== 'nao-sei' && !composta(pr.incidencia)
    const compativeis = filtrar ? pr.descritores.filter((d) => d.incidencia === pr.incidencia) : pr.descritores
    const ferr = ferramentasDaChave(compativeis, pr.chave)
    return ferr.map((f) => {
      const proprio = compativeis.find((d) => d.chave === pr.chave && d.ferramenta === f && !d.extra)!
      const atlas = compativeis.filter((d) => d.ferramenta === f && (pr.propria || !pr.imagens.some((im) => im.url === d.url)))
      return { f, vista: proprio, atlas }
    })
  }, [pr.descritores, pr.chave, pr.propria, pr.imagens, pr.incidencia])
  const simetrico = planos.some((x) => x.vista.simetrico)
  // de que lado da imagem ficam os casos modelo (o botão "Lado a medir" diz o lado de verdade: no colo do fêmur é a direita)
  const ladoAtlas = useMemo(() => ladoDoAtlas(planos.find((x) => x.vista.simetrico)?.atlas ?? []), [planos])
  const halux = pr.motor === 'halux'
  const bloqueio = halux
    ? (pr.propria && pr.incidencia && pr.incidencia !== 'nao-sei' && pr.incidencia !== 'ap' ? 'O programa lê só o pé em AP. Use a marcação manual nesta incidência.' : undefined)
    : dupla ? undefined : motivoBloqueioMotor(pr.propria, pr.incidencia, planos.length, !!pr.multiplas)
  /** o módulo ainda não tem motor nenhum (nem caso modelo): o botão fica, com o selo "em treino", e explica */
  const cobb = pr.chave === 'coluna:cobb' && pr.ligado && pr.propria && !pr.multiplas && pr.imagens.length === 1 &&
    (!pr.incidencia || pr.incidencia === 'nao-sei' || pr.incidencia === 'ap')
  const painelCobb = useRef<HTMLDivElement>(null)
  const emTreino = !cobb && !halux && ferramentasDaChave(pr.descritores, pr.chave).length === 0
  /** sem outro caso modelo (o caso pronto é o único): o que sobra é a rede de pelve ou o detector do punho */
  const soExtras = !halux && !emTreino && !bloqueio && planos.every((x) => !x.atlas.length)
  const disponivel = pr.ligado && (!dupla || pr.parPunho?.perfilEsquerda != null)

  const rodar = async () => {
    if (!disponivel || est?.lendo) return
    if (cobb) {
      const detalhes = painelCobb.current?.querySelector('details')
      if (detalhes) {
        detalhes.open = true
        detalhes.querySelector('summary')?.focus()
        detalhes.scrollIntoView({ block: 'nearest' })
      }
      return
    }
    if (emTreino) { setEst(null); setMsg('Este módulo ainda não mede sozinho: está em treino. Dá para marcar à mão, e o guia mostra cada ponto.'); return }
    if (bloqueio) { setEst(null); setMsg(bloqueio); return }
    controle.current?.abort()
    controle.current = new AbortController()
    const { signal } = controle.current
    const g = ++geracao.current
    setUmAUm(null); setRevisados(null); setMsg(''); setGuiaAberto(false); setAjustando(null); setAjustados([]); setConcluido(false)
    setEst({ lendo: true, t0: Date.now() })
    // nenhuma leitura prende a tela em "analisando": passou do tempo, mostra "Não consegui medir" e deixa marcar à mão
    const limite = setTimeout(() => { if (g === geracao.current) { geracao.current++; controle.current?.abort(); setEst({ lendo: false, marcos: [], avisos: [], ms: 0, erro: 'a leitura demorou demais (mais de 2 minutos)' }) } }, TEMPO_TOTAL_MS)
    try {
      if (halux) {
        // pé AP: a imagem inteira vai ao motor do hálux; os marcos que ele não propõe ficam para a pessoa
        const { alvoDaVista, medirHalux } = await import('./cliente')
        const alvo = await alvoDaVista(pr.imagens, 0, pr.largura, pr.altura, signal)
        if (g !== geracao.current) return
        const r = await medirHalux(alvo, signal)
        if (g !== geracao.current) return
        const achados = new Map(r.marcos.map((m) => [m.id, m]))
        const marcos: Sugerido[] = pr.ids.map((id) => {
          const m = achados.get(id)
          return m ? { ...m, p: m.p && { x: m.p.x / alvo.k, y: m.p.y / alvo.k } } : { id, p: null, confianca: 0, motivo: 'o motor do hálux não propõe este ponto' }
        })
        setEst({ lendo: false, marcos, avisos: r.avisos ?? [], ms: r.ms, causa: marcos.some((m) => m.p) ? undefined : problemaDaImagem(alvo.data) ?? 'não achei as corticais do 1º e do 2º metatarso (confira se é um pé AP, com os dedos para cima)' })
        setGuiaAberto(marcos.some((m) => !m.p || m.confianca < LIMIAR_MEDIA))
        const lh = limiaresMedir(pr.chave, { halux: true })
        const col = marcos.filter((m) => m.p && m.confianca >= lh.media).sort((x, y) => x.confianca - y.confianca).map((m) => m.id)
        if (col.length && !pr.alvos) { setUmAUm({ i: 0, ids: col, certos: [] }); setAjustando(null); setAjustados([]); pr.irPara(col[0]) }
        return
      }
      const { alvoDaVista, medir } = await import('./cliente')
      const marcos: Sugerido[] = [], avisos: string[] = []
      let ms = 0, usouRede = false, causa: string | undefined, escoreMin = 1, falhas = 0
      const lerPlano = async (pl: typeof planos[number], x0: number, w: number, h: number) => {
        signal.throwIfAborted()
        const idsPlano = [...new Set((pl.atlas.length ? pl.atlas.flatMap((d) => Object.keys(d.marcos)) : Object.keys(pl.vista.marcos)))]
        const comRede = usaRedePelve(idsPlano) && redeNoPlano(pr.propria, pr.incidencia, pl.vista.incidencia, planos.length, !!pr.multiplas)
        const ehPunho = pl.f === 'radio-distal#1' || pl.f === 'radio-distal#2'
        // sem caso modelo: só roda o que não precisa dele (rede de pelve, detector do punho); senão, nada a ler aqui
        if (!pl.atlas.length && !comRede && !ehPunho) return null
        const alvo = await alvoDaVista(pr.imagens, x0, w, h, signal)
        signal.throwIfAborted()
        causa ??= problemaDaImagem(alvo.data)
        const espelho = pl.vista.simetrico ? (lado === 'oposto' ? 'sim' : 'nao') : 'livre'
        // pelve AP: a rede de pelve (carregada só agora, na primeira vez) roda junto com o motor por atlas; se não
        // carregar, segue sem ela (nucleo/motor/pelve.ts junta as leituras)
        const ladoA = pl.vista.simetrico ? (lado === 'atlas' ? ladoAtlas : ladoAtlas === 'esq' ? 'dir' : 'esq') : ladoDosMarcos(pl.vista.marcos, pl.vista.w)
        const vazio: ResultadoAtlas = { marcos: idsPlano.map((id) => ({ id, p: null, confianca: 0, motivo: 'sem outro caso modelo para comparar' })), ms: 0, avisos: [], porAtlas: [], escoreGlobal: 0, diag: {} }
        const [r, rede]: [ResultadoAtlas, MarcoSugerido[] | null] = await Promise.all([pl.atlas.length ? medir(alvo, pl.atlas, espelho, signal) : Promise.resolve(vazio), comRede ? lerRedePelve(alvo.data, idsPlano, ladoA) : Promise.resolve(null)])
        signal.throwIfAborted()
        let tempo = r.ms
        if (pl.atlas.length) escoreMin = Math.min(escoreMin, r.escoreGlobal)
        let lista = r.marcos
        if (comRede && !pl.atlas.length) {
          // sem caso modelo: a rede sozinha (sempre "moderada", nunca "alta"), no lugar do que o atlas poria
          const porId = new Map((rede ?? []).map((m) => [m.id, m]))
          lista = lista.map((m) => { const q = porId.get(m.id); return q ? { ...q, confianca: Math.min(q.confianca, 0.59) } : m })
        } else if (comRede) {
          const [{ fundirPelve }, { paraVisao }, { deRGBA }] = await Promise.all([import('../../nucleo/motor/pelve'), import('../../nucleo/motor/cabeca'), import('../../nucleo/motor/cinza')])
          lista = fundirPelve(paraVisao(deRGBA(alvo.data.data, alvo.data.width, alvo.data.height)), r.marcos, rede, {}, r.diag)
        }
        if (rede) {
          usouRede = true
          avisos.push('Pelve AP: a cabeça e o eixo da diáfise também passaram pela rede de pelve, no seu aparelho.')
        } else if (comRede) avisos.push(pl.atlas.length ? 'A rede de pelve não carregou: medi só com os casos modelo.' : 'A rede de pelve não carregou e não há outro caso modelo para comparar.')
        if (ehPunho) {
          const inicio = performance.now()
          const [{ lerPunho }, { fundirPunho }] = await Promise.all([import('./lerPunho'), import('../../nucleo/motor/punho')])
          const punho = await lerPunho(alvo.data, pl.f === 'radio-distal#1' ? 'PA' : 'perfil', signal)
          signal.throwIfAborted()
          lista = fundirPunho(lista, punho)
          tempo += performance.now() - inicio
          const aviso = pl.f === 'radio-distal#1' && !lista.some(m => m.id === 'cantoUlnar' && m.p && m.confianca >= LIMIAR_MEDIA)
            ? 'Punho · conferir. Ache a ulna e marque o canto do rádio junto a ela. As referências são pediátricas.'
            : punho?.length ? 'Punho · conferir. Modelo experimental com referências pediátricas. A precisão em adultos é desconhecida.' : 'Não localizei o antebraço com o modelo do punho. Confira a marcação manualmente.'
          if (!avisos.includes(aviso)) avisos.push(aviso)
        }
        const abstem = abstencaoMedida(pr.chave, pl.f)
        if (abstem) { lista = lista.map((m) => ({ ...m, confianca: Math.min(m.confianca, LIMIAR_MEDIA - 0.01) })); if (!avisos.includes(abstem)) avisos.push(abstem) }
        return { marcos: lista.filter(m => pr.ids.includes(m.id)), k: alvo.k, ms: tempo, avisos: r.avisos }
      }
      if (dupla) {
        const resultado = await medirVistasPunho('ap-perfil', pr.largura, pr.altura, async recorte => {
          signal.throwIfAborted()
          const pl = planos.find(p => p.f === recorte.f)
          if (!pl) throw new Error('Vista sem modelo disponível.')
          setEst({ lendo: true, t0: Date.now(), vista: recorte.vista })
          const leitura = await lerPlano(pl, recorte.x0, recorte.w, recorte.h)
          if (!leitura) throw new Error('Vista sem modelo disponível.')
          return leitura
        }, divisao, perfilEsquerda)
        if (g !== geracao.current) return
        const lm = limiaresMedir(pr.chave)
        const porId = new Map(resultado.marcos.map(m => [m.id, m]))
        // Os 13 alvos automáticos ficam na ordem PA → perfil. Mesmo se uma metade
        // falhar, o cartão precisa dos alvos vazios para não declarar a revisão completa.
        const vistas = resultado.vistas.map(({ vista }) => {
          const alvos = idsPorVistaPunho[vista].filter(id => pr.ids.includes(id))
          const ids: string[] = []
          for (const id of alvos) {
            const marco = porId.get(id)
            marcos.push(marco ?? { id, p: null, confianca: 0, motivo: 'o motor não leu este ponto' })
            if (marco?.p && marco.confianca >= lm.media) ids.push(id)
          }
          return { nome: vista, ids, total: alvos.length }
        })
        setEst({ lendo: false, vistas, marcos, ms: resultado.ms, causa: marcos.some(m => m.p) ? undefined : causa,
          avisos: [...new Set([...avisos, ...resultado.avisos])] })
        const ordem = vistas.flatMap(v => v.ids).filter(id => !postos.current?.has(id))
        if (ordem.length) {
          if (!pr.alvos) setUmAUm({ i: 0, ids: ordem, certos: [] })
          pr.irPara(ordem[0])
        }
        setGuiaAberto(!ordem.length)
        return
      }
      for (const pl of planos) {
        if (g !== geracao.current) return
        // Uma vista indisponível não descarta o resultado das demais.
        try {
          const { x0, w, h } = pr.propria ? { x0: 0, w: pr.largura, h: pr.altura } : pl.vista
          const l = await lerPlano(pl, x0, w, h)
          if (!l) continue
          ms += l.ms
          marcos.push(...l.marcos.map(m => ({ ...m, p: m.p && { x: m.p.x / l.k + x0, y: m.p.y / l.k } })))
          for (const a of l.avisos ?? []) if (!avisos.includes(a)) avisos.push(a)
        } catch (e) {
          if (g !== geracao.current) return
          falhas++
          const vista = pr.vistaDe?.(Object.keys(pl.vista.marcos)[0] ?? '')
          avisos.push(`Não consegui ler ${vista ? `a vista ${vista}` : 'esta vista'}: ${(e as Error).message || 'erro na leitura'}.`)
        }
      }
      if (g !== geracao.current) return
      if (!marcos.length && falhas) throw new Error('a leitura falhou nesta imagem')
      // Mesma contagem da composta para a vista avulsa. O degrau é manual
      // e não entra no denominador do detector do rádio distal.
      const avulsa = pr.propria && pr.chave === 'radio-distal' && pr.alvos
        ? pr.incidencia === 'ap' ? idsPorVistaPunho.PA : pr.incidencia === 'perfil' ? idsPorVistaPunho.perfil : undefined
        : undefined
      const esperados = avulsa ? avulsa.filter(id => pr.ids.includes(id)) : pr.ids
      // Todo ponto esperado que o motor não leu vira alvo vazio para a pessoa marcar.
      for (const id of esperados) if (!marcos.some((m) => m.id === id)) marcos.push({ id, p: null, confianca: 0, motivo: 'o motor não leu este ponto' })
      const motivoZero = !marcos.some((m) => m.p) ? (causa ?? (escoreMin < 0.3 ? 'a imagem não se parece com os casos modelo desta ferramenta: confira se a região e a incidência são as esperadas' : soExtras ? 'não há outro caso modelo treinado para este módulo além desta própria radiografia' : undefined)) : undefined
      setEst({ lendo: false, marcos, avisos, ms, rede: usouRede, causa: motivoZero })
      setGuiaAberto(marcos.some((m) => !m.p || m.confianca < LIMIAR_MEDIA))
      // a revisão começa sozinha, ponto a ponto sobre a imagem (menos confiança primeiro)
      const lm = limiaresMedir(pr.chave, { rede: usouRede, halux })
      const col = marcos.filter((m) => m.p && m.confianca >= lm.media).sort((a, b) => a.confianca - b.confianca).map((m) => m.id)
      if (col.length && !pr.alvos) { setUmAUm({ i: 0, ids: col, certos: [] }); setAjustando(null); setAjustados([]); pr.irPara(col[0]) }
    } catch (e) {
      if (g !== geracao.current) return
      setEst({ lendo: false, marcos: [], avisos: [], ms: 0, erro: e instanceof Error && e.message ? e.message : 'Falha na análise. Tente novamente ou marque manualmente.' })
    } finally { clearTimeout(limite) }
  }
  const cancelar = () => { geracao.current++; controle.current?.abort(); setGuiaAberto(false); setEst(null); setUmAUm(null); setRevisados(null); setMsg('') }

  useEffect(() => {
    cancelar()
    return () => { geracao.current++; controle.current?.abort() }
  }, [identidade])
  useEffect(() => { if (!pr.ligado && est?.lendo) cancelar() }, [pr.ligado, est?.lendo])
  useEffect(() => {
    if (est && !est.lendo && est.aplicado && !aplicacaoAtual(est.aplicado, pr.p)) cancelar()
  }, [est, pr.p])
  // limiares calibrados pela avaliação (nucleo/motor/calibracao.ts): por ferramenta, com ou sem a rede de pelve
  const lim = limiaresMedir(pr.chave, { rede: !!(est && !est.lendo && est.rede), halux })
  const nivelMotor = (c: number) => nivelCom(c, lim)
  const colocados = est && !est.lendo ? est.marcos.filter((m) => m.p && m.confianca >= lim.media) : []
  const faltam = est && !est.lendo ? est.marcos.filter((m) => !m.p || m.confianca < lim.media) : []
  const faltamIds = faltam.map((m) => m.id)
  // as sugestões que a tela usa como alvo (só as de confiança alta ou moderada; a baixa fica para a pessoa)
  const sugestoes: Sugestoes = useMemo(() => new Map(colocados.map((m) => [m.id, { p: m.p!, nivel: nivelMotor(m.confianca) === 'alta' ? 'alta' as const : 'moderada' as const }])), [est])
  const aplicarTudo = () => {
    if (!est || est.lendo || est.aplicado || !colocados.length) return
    const aplicado = { ...pr.p, ...Object.fromEntries(colocados.map((m) => [m.id, m.p!])) }
    pr.aplicar(aplicado)
    setEst({ ...est, aplicado })
  }
  const desfazerTudo = () => { if (est && !est.lendo && aplicacaoAtual(est.aplicado, pr.p)) { pr.desfazer(); setEst({ ...est, aplicado: undefined }); setUmAUm(null) } }
  const comecarUmAUm = () => {
    if (!est || est.lendo || !colocados.length) return
    setRevisados(null)
    const ids = est.vistas?.flatMap(v => v.ids) ?? [...colocados].sort((a, b) => a.confianca - b.confianca).map((m) => m.id)
    setUmAUm({ i: 0, ids, certos: [] }); pr.irPara(ids[0])
  }
  const aplicarRevisados = () => {
    if (!est || est.lendo || est.aplicado || !revisados?.length) return
    // os pontos ajustados à mão já estão em pr.p: não podem voltar para a coordenada do motor
    const aceitos = revisados.filter((id) => !ajustados.includes(id))
    if (aceitos.length) { const aplicado = aplicarConfirmados(pr.p, colocados, aceitos); pr.aplicar(aplicado); setEst({ ...est, aplicado }) }
    setRevisados(null)
  }
  const irUm = (i: number) => { if (!umAUm) return; setMsg(''); setAjustando(null); setUmAUm({ ...umAUm, i }); pr.irPara(umAUm.ids[i]) }

  // ---- revisão ponto a ponto SOBRE a imagem (popup): aceitar, ajustar, pular; no fim, aplica e segue ----
  const finalizar = (certos: string[], pulados: number) => {
    setUmAUm(null); setAjustando(null)
    const aceitos = certos.filter((id) => !ajustados.includes(id))
    if (est && !est.lendo && !est.aplicado && aceitos.length) {
      const aplicado = aplicarConfirmados(pr.p, colocados, aceitos)
      pr.aplicar(aplicado)
      setEst({ ...est, aplicado })
    }
    setRevisados(null)
    // só conclui o passo quando não sobra nada: nem pulados nem pontos que o motor não achou
    if (pulados === 0 && faltam.length > 0) setMsg(`Conferidos ${certos.length}. ${faltam.length === 1 ? 'Falta' : 'Faltam'} ${faltam.length} ponto${faltam.length > 1 ? 's' : ''} que não medi: marque à mão (o guia mostra onde).`)
    else if (pulados === 0) {
      setConcluido(true); setMsg('Todos conferidos ✓')
      const g = geracao.current
      if (pr.aoConcluir) setTimeout(() => { if (g === geracao.current) pr.aoConcluir?.() }, 1100)
    } else setMsg(`Conferidos ${certos.length}; ${pulados} pulados: marque à mão (o guia mostra onde).`)
  }
  const seguirRev = (certo: boolean, extra?: string) => {
    if (!umAUm) return
    const id = umAUm.ids[umAUm.i]
    const certos = certo ? confirmarMarco(umAUm.certos, id, true) : umAUm.certos
    const prox = umAUm.ids.findIndex((x, j) => j > umAUm.i && !certos.includes(x))
    if (prox < 0) { finalizar(certos, umAUm.ids.filter((x) => !certos.includes(x)).length); return }
    setAjustando(null); setUmAUm({ ...umAUm, i: prox, certos }); pr.irPara(umAUm.ids[prox]); void extra
  }
  const ajustarPonto = () => {
    if (!umAUm || !est || est.lendo) return
    const id = umAUm.ids[umAUm.i], s0 = est.marcos.find((m) => m.id === id)
    if (!s0?.p) return
    pr.aplicar({ ...pr.p, [id]: s0.p })
    setAjustados([...ajustados.filter((x) => x !== id), id])
    setUmAUm({ ...umAUm, certos: confirmarMarco(umAUm.certos, id, true) })
    setAjustando(id); pr.irPara(id)
  }
  const aceitarAltas = () => {
    if (!umAUm) return
    const altas = umAUm.ids.filter((id) => { const m = est && !est.lendo ? est.marcos.find((q) => q.id === id) : undefined; return m && nivelCom(m.confianca, lim) === 'alta' && !umAUm.certos.includes(id) })
    if (!altas.length) return
    if (!window.confirm(`Aceitar ${altas.length} ponto${altas.length > 1 ? 's' : ''} de confiança alta sem conferir um por um?`)) return
    const certos = [...new Set([...umAUm.certos, ...altas])]
    const prox = umAUm.ids.findIndex((x) => !certos.includes(x))
    if (prox < 0) { finalizar(certos, 0); return }
    setAjustando(null); setUmAUm({ ...umAUm, i: prox, certos }); pr.irPara(umAUm.ids[prox])
  }
  // teclado da revisão: Enter aceita; Tab e setas trocam de ponto; Esc fecha o popup e deixa revisar livre
  const revRef = useRef({ seguirRev, irUm, umAUm, ajustando }); revRef.current = { seguirRev, irUm, umAUm, ajustando }
  useEffect(() => {
    if (!umAUm) return
    const t = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open], [role="dialog"]:not(.v-pop):not([aria-hidden="true"]), [aria-modal="true"]')) return
      const R = revRef.current, u = R.umAUm
      if (!u || e.ctrlKey || e.metaKey || e.altKey) return
      const n = u.ids.length
      if (e.key === 'Enter') { e.preventDefault(); R.seguirRev(true) }
      else if (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); R.irUm(e.shiftKey && e.key === 'Tab' ? (u.i + n - 1) % n : (u.i + 1) % n) }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); R.irUm((u.i + n - 1) % n) }
      else if (e.key === 'Escape') { e.preventDefault(); setRevisados(u.certos); setUmAUm(null); setAjustando(null); setMsg('Revisão livre: arraste o que precisar. Para voltar ao ponto a ponto, use "Conferir um a um".') }
    }
    addEventListener('keydown', t); return () => removeEventListener('keydown', t)
  }, [!!umAUm])

  // atalho M (computador)
  const rodarRef = useRef(rodar); rodarRef.current = rodar
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'm') return
      void rodarRef.current()
    }
    addEventListener('keydown', t); return () => removeEventListener('keydown', t)
  }, [])

  // o botão principal do passo Marcar: sempre visível. Só fica apagado enquanto lê; sem motor, leva o selo "em treino"
  const dock: Ferramenta | null = disponivel ? { id: 'medir-sozinho', rot: 'Medir sozinho', icone: 'varinha', destaque: true, selo: cobb ? 'experimental' : emTreino ? 'em treino' : undefined, desligada: !!(est && est.lendo), dica: emTreino ? 'Este módulo ainda não mede sozinho (em treino). Dá para marcar à mão.' : 'Ler a radiografia e propor os pontos (M)' } : null

  const sugeridoDe = (id: string) => (est && !est.lendo ? est.marcos.find((m) => m.id === id) : undefined)
  const emFoco = umAUm ? umAUm.ids[umAUm.i] : undefined
  const lado0 = Math.max(pr.largura, pr.altura) * 0.22
  const pontoFoco = emFoco ? (!est || est.lendo || est.aplicado ? pr.p[emFoco] : sugeridoDe(emFoco)?.p) : undefined
  const foco: Regiao | undefined = pontoFoco ? { x: pontoFoco.x - lado0 / 2, y: pontoFoco.y - lado0 / 2, w: lado0, h: lado0 } : undefined

  /** Desenho sobre a radiografia: a prévia (antes de aplicar) e o anel do marco em foco no um a um. */
  const previa = (k: number): ReactNode => {
    if (!pr.ligado || !est || est.lendo) return est && est.lendo && pr.ligado ? <rect className="v-motor-varre" x={0} y={0} width={pr.largura} height={pr.altura * 0.08} fill="url(#v-motor-brilho)" /> : null
    // alvo na sugestão: a tela desenha a sugestão da etapa atual como alvo; as outras ficam escondidas
    if (pr.alvos) return null
    const posto = new Map(colocados.map((m) => [m.id, m]))
    return <g style={{ pointerEvents: 'none' }}>
      {!est.aplicado && (pr.pares ?? []).map(([a, b]) => {
        const ma = posto.get(a), mb = posto.get(b)
        if (!ma || !mb) return null
        const cor = COR_NIVEL[nivelMotor(Math.min(ma.confianca, mb.confianca))], dx = mb.p!.x - ma.p!.x, dy = mb.p!.y - ma.p!.y
        // o eixo prolongado além dos dois pontos, para ver se ele segue o meio do osso
        return <line key={a + b} x1={ma.p!.x - dx * 0.35} y1={ma.p!.y - dy * 0.35} x2={mb.p!.x + dx * 0.35} y2={mb.p!.y + dy * 0.35} stroke={cor} strokeWidth={1.6 * k} strokeDasharray={`${6 * k} ${4 * k}`} />
      })}
      {!est.aplicado && faltam.filter((m) => pr.p[m.id]).map((m) => {
        // o que o motor não achou: alvo vazio, tracejado e numerado (a posição é só o ponto de partida do exemplo)
        const q = pr.p[m.id], n = pr.numeroDe?.(m.id)
        return <g key={'vazio-' + m.id}>
          <circle cx={q.x} cy={q.y} r={11 * k} fill="none" stroke="#9aa3a0" strokeWidth={1.8 * k} strokeDasharray={`${4 * k} ${4 * k}`} />
          {n !== undefined && <text x={q.x} y={q.y + 4 * k} textAnchor="middle" fontSize={11 * k} fontWeight={700} fill="#cfd6d3" stroke="#000" strokeWidth={2.4 * k} paintOrder="stroke">{n}</text>}
        </g>
      })}
      {!est.aplicado && colocados.filter((m) => !ajustados.includes(m.id)).map((m) => {
        const cor = COR_NIVEL[nivelMotor(m.confianca)]
        return <g key={m.id} className="v-motor-pousa">
          <circle cx={m.p!.x} cy={m.p!.y} r={11 * k} fill={cor} fillOpacity={0.25} stroke={cor} strokeWidth={2 * k} strokeDasharray={`${5 * k} ${4 * k}`} />
          <circle cx={m.p!.x} cy={m.p!.y} r={2.6 * k} fill={cor} />
        </g>
      })}
      {emFoco && pontoFoco && <circle className="v-pulsa" cx={pontoFoco.x} cy={pontoFoco.y} r={22 * k} fill="none" stroke="rgba(244,207,124,.95)" strokeWidth={2 * k} strokeDasharray={`${7 * k} ${5 * k}`} />}
      {umAUm && emFoco && pontoFoco && popup(k, pontoFoco, emFoco)}
    </g>
  }
  /** Popup da revisão: junto do ponto, sem cobri-lo; troca de lado perto da borda da imagem. */
  const popup = (k: number, ponto: Vec, id: string): ReactNode => {
    if (!umAUm) return null
    const W = 280, H = ajustando === id ? 170 : 236
    // limites da parte VISÍVEL (o visor aproxima o ponto em foco), não da radiografia inteira
    const vx0 = Math.max(0, foco?.x ?? 0), vy0 = Math.max(0, foco?.y ?? 0)
    const vx1 = Math.min(pr.largura, foco ? foco.x + foco.w : pr.largura), vy1 = Math.min(pr.altura, foco ? foco.y + foco.h : pr.altura)
    const dir = ponto.x + (36 + W) * k <= vx1 ? 1 : -1
    const x0 = dir === 1 ? ponto.x + 36 * k : ponto.x - (36 + W) * k
    const x = Math.min(Math.max(x0, vx0), Math.max(vx0, vx1 - W * k))
    const y = Math.min(Math.max(ponto.y - (H * k) / 2, vy0), Math.max(vy0, vy1 - H * k))
    const s0 = sugeridoDe(id), nivel = s0 ? nivelMotor(s0.confianca) : 'baixa'
    const n = pr.numeroDe?.(id), vista = pr.vistaDe?.(id), nAltas = umAUm.ids.filter((q) => { const m = sugeridoDe(q); return m && nivelMotor(m.confianca) === 'alta' && !umAUm.certos.includes(q) }).length
    const parar = (e: { stopPropagation: () => void }) => e.stopPropagation()
    return <foreignObject x={x} y={y} width={W * k} height={H * k} style={{ overflow: 'visible', pointerEvents: 'auto' }}>
      <div className="v-pop" role="dialog" aria-label="Conferir o ponto sugerido" style={{ width: W, transform: `scale(${k})`, transformOrigin: '0 0' }} onPointerDown={parar} onPointerUp={parar} onClick={parar} onWheel={parar}>
        <div className="v-pop-topo"><b className="v-pop-n">{n ?? umAUm.i + 1}</b><span className="v-pop-nome">{pr.nomeDe(id)}</span><i className={`c-${nivel}`}>{nivel}</i></div>
        <div className="v-pop-cont">{vista ? `${vista} · ponto ${n ?? umAUm.i + 1} · ` : ''}Ponto {umAUm.i + 1} de {umAUm.ids.length}</div>
        {ajustando === id
          ? <><p className="v-pop-frase">Arraste o ponto até o lugar certo. Ao soltar, ele fica aceito com o ajuste.</p>
            <div className="v-pop-bt"><button type="button" className="v-btn verde" onClick={() => seguirRev(true)}><Icone nome="check" tam={18} />Pronto</button></div></>
          : <><p className="v-pop-frase">Confira um por um: arraste se não estiver no lugar.</p>
            <div className="v-pop-bt">
              <button type="button" className="v-btn verde" onClick={() => seguirRev(true)} autoFocus><Icone nome="check" tam={18} />Aceitar <kbd>Enter</kbd></button>
              <button type="button" className="v-btn borda" onClick={ajustarPonto}><Icone nome="mao" tam={18} />Ajustar</button></div>
            <div className="v-pop-links"><button type="button" onClick={() => seguirRev(false)}>Pular / marcar depois</button>
              {nAltas > 1 && <button type="button" onClick={aceitarAltas}>Aceitar todas as altas ({nAltas})</button>}</div></>}
        <div className="v-pop-tec">Enter aceita · Tab troca de ponto · Esc fecha</div>
      </div>
    </foreignObject>
  }
  const defs = <defs><linearGradient id="v-motor-brilho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fd3ff" stopOpacity="0" /><stop offset=".7" stopColor="#7fd3ff" stopOpacity=".28" /><stop offset="1" stopColor="#ffffff" stopOpacity=".55" /></linearGradient></defs>

  const euMarco = () => { cancelar(); if (!pr.propria) pr.irPara(pr.ids[0]); dispatchEvent(new CustomEvent('planejador:eu-marco', { detail: { chave: pr.chave } })); setMsg(pr.propria ? 'O guia "Como marcar", no alto, mostra cada ponto.' : '') }

  const avisoTornozelo = pr.chave.split(/[:#]/)[0] === 'tornozelo' && colocados.length > 0 &&
    <p className="v-aviso">Seleção experimental (regra do modelo, sem fonte). <span className="v-alvo-selo">conferir</span></p>

  /** Resultado grande e claro, em três estados: verde (tudo), âmbar (parte) e vermelho (nada). */
  const cartao: ReactNode = (() => {
    if (!est || est.lendo) return null
    const M = est.marcos.length, N = colocados.length
    const altas = colocados.filter((m) => nivelMotor(m.confianca) === 'alta').length, mods = N - altas
    const rotulo = (id: string) => { const n = pr.numeroDe?.(id), v = pr.vistaDe?.(id); return `${v ? v + ' · ' : ''}${n !== undefined ? `ponto ${n}` : ''}${n !== undefined ? ': ' : ''}${pr.nomeDe(id)}` }
    const vistas = [...new Set(est.marcos.map((m) => pr.vistaDe?.(m.id)).filter((x): x is string => !!x))]
    const porVista = !est.vistas && vistas.length > 1 ? vistas.map((v) => `${v}: ${colocados.filter((m) => pr.vistaDe?.(m.id) === v).length} de ${est.marcos.filter((m) => pr.vistaDe?.(m.id) === v).length}`).join(' · ') : ''
    if (est.erro || N === 0) {
      const porque = est.erro ? `a leitura falhou (${est.erro})` : emTreino ? 'este módulo ainda não tem modelo treinado' : est.causa ?? 'não achei estruturas com confiança suficiente nesta imagem'
      return <div className="v-res verm" role="status"><b>Não consegui medir esta radiografia</b>
        <p>Por quê: {porque.charAt(0).toUpperCase() + porque.slice(1)}.</p>
        <p>O que fazer: marque à mão; o guia ao lado mostra onde.</p>
        {faltam.length > 0 && <button type="button" className="v-btn borda largo" onClick={() => { setGuiaAberto(true); pr.irPara(faltam[0].id) }}><Icone nome="ponto" tam={18} />Abrir o guia</button>}</div>
    }
    if (faltam.length > 0) return <div className="v-res ambar" role="status"><b>Medi só parte: {faltam.length === 1 ? 'falta' : 'faltam'} {faltam.length} {faltam.length > 1 ? 'pontos' : 'ponto'} — marque você</b>
      <p>{N} de {M} medidos ({altas} alta, {mods} moderada){porVista && ` · ${porVista}`}.</p>
      <div className="v-res-falta">{faltam.map((m) => <button key={m.id} type="button" onClick={() => { setGuiaAberto(true); pr.irPara(m.id) }}><span className="v-res-n">{pr.numeroDe?.(m.id) ?? '·'}</span>{rotulo(m.id)}</button>)}</div></div>
    return <div className="v-res verde" role="status"><b>Medi {N} de {M} pontos</b><p>{altas} alta, {mods} moderada{porVista && ` · ${porVista}`}.</p></div>
  })()
  const marca = (id: string) => (umAUm?.certos.includes(id) || (est && !est.lendo && est.aplicado) || revisados?.includes(id) ? '✓ ' : umAUm || revisados ? '○ ' : '')

  let bloco: ReactNode = null
  if (cobb) {
    const reta = (a: string, b: string) => pr.postos?.has(a) && pr.postos.has(b) && pr.p[a] && pr.p[b] &&
      Math.hypot(pr.p[a].x - pr.p[b].x, pr.p[a].y - pr.p[b].y) > 0
    const pronto = !!(reta('supA', 'supB') && reta('infA', 'infB'))
    bloco = <div ref={painelCobb}>
      <CobbAutomatico key={pr.imagens[0].url + String(pronto)} url={pr.imagens[0].url} pronto={pronto} />
      <button type="button" className="v-btn borda" onClick={euMarco}><Icone nome="mao" tam={18} />Eu marco</button>
    </div>
  } else if (disponivel) {
    if (!est) bloco = <div className="v-auto v-medir" role="group" aria-label="Medir sozinho ou marcar">
      <div className="v-medir-botoes">
        <button type="button" className="v-btn primario" onClick={() => void rodar()}><Icone nome="varinha" tam={18} />Medir sozinho{emTreino && <span className="v-selo-treino">em treino</span>}</button>
        <button type="button" className="v-btn borda" onClick={euMarco}><Icone nome="mao" tam={18} />Eu marco</button>
      </div>
      {emTreino ? <p className="v-nota">Este módulo ainda não mede sozinho: está em treino. Dá para marcar à mão.</p>
        : bloqueio ? <p className="v-nota">{bloqueio}</p>
        : soExtras ? <p className="v-nota">Lê a radiografia com o que há (a rede de pelve ou o detector do punho). Aqui não há outro caso modelo para comparar, então pode não sair ponto.</p>
        : <p className="v-nota">Lê a radiografia e propõe os pontos. Pode errar: você confere cada um.</p>}
      {simetrico && <div className="v-linha"><span>Lado a medir</span>
        <span className="v-seg" role="group" aria-label="Lado a medir">{(ladoAtlas === 'esq' ? ['atlas', 'oposto'] as const : ['oposto', 'atlas'] as const).map((l) => <button key={l} type="button" className={lado === l ? 'on' : ''} aria-pressed={lado === l} onClick={() => setLado(l)}>{(l === 'atlas') === (ladoAtlas === 'esq') ? 'Esquerda da imagem' : 'Direita da imagem'}</button>)}</span></div>}
      {msg && <p className="v-nota">{msg}</p>}
    </div>
    else if (est.lendo) bloco = <div className="v-auto v-medir" role="status">
      <p className="v-nota"><b>{est.vista ? `Analisando ${est.vista === 'PA' ? 'a PA' : 'o perfil'}…` : 'Analisando a radiografia…'}</b> {halux ? 'Seguindo as corticais do 1º e do 2º metatarso e da falange do hálux' : 'Comparando com os casos modelo'}{planos.some((x) => x.vista.incidencia === 'ap' && usaRedePelve(Object.keys(x.vista.marcos))) ? ' e lendo a pelve com a rede (na primeira vez, ela baixa 25 MB)' : ''}.</p>
      <button type="button" className="v-btn borda largo" onClick={cancelar}>Cancelar</button>
    </div>
    else if (pr.alvos) {
      const nesta = colocados.filter((m) => pr.alvos!.nestaEtapa.includes(m.id)).length
      bloco = <div className="v-auto v-medir" role="status">
        {cartao}
        {avisoTornozelo}
        {est.erro ? null : <>
          {est.vistas && <>
            <p className="v-nota"><b>{est.vistas.map(v => `${v.nome === 'PA' ? 'PA' : 'Perfil'}: ${v.ids.length ? v.ids.length + ' de ' + v.total : 'não consegui'}`).join(' · ')}</b></p>
            <div className="v-medir-botoes">{est.vistas.map(v => {
              const proximo = v.ids.find(id => !pr.alvos?.postos?.has(id))
              const manual = idsPorVistaPunho[v.nome].find(id => pr.ids.includes(id) && !pr.alvos?.postos?.has(id))
              return <button type="button" key={v.nome} className="v-btn borda" disabled={!manual} onClick={() => { if (proximo || manual) pr.irPara((proximo ?? manual)!) }}>
                {proximo ? 'Conferir' : manual ? 'Marcar' : 'Concluído'} {v.nome === 'PA' ? 'PA' : 'perfil'}
              </button>
            })}</div>
          </>}
          <p className="v-nota v-auto-resumo"><b>{textoContagem(colocados.length, est.marcos.length, nesta)}</b>{colocados.length > 0 && ' O alvo numerado fica na sugestão: aceite ou arraste até o lugar certo. As outras etapas aparecem uma de cada vez.'}</p>
          {colocados.length > 0 && <p className="v-nota"><b>{halux ? 'Confiança pelas corticais' : 'Semelhança com os modelos'}</b><br />{textoAcerto(acertoMedido(pr.chave, !!est.rede, pr.incidencia)) ?? 'Mesmo com semelhança alta, o ponto pode estar fora do lugar.'} Confira cada um na radiografia.</p>}
          {est.avisos.filter((x) => !x.startsWith('A leitura automática não se confirmou')).map((x) => <p key={x} className="v-nota">{x}</p>)}
          <details className="v-mais"><summary>Ver todos os pontos ({est.marcos.length})</summary>
            <ul className="v-auto-lista">{[...est.marcos].sort((a, b) => b.confianca - a.confianca).map((m) => {
              const n = m.p && m.confianca >= lim.media ? nivelMotor(m.confianca) : 'marque'
              return <li key={m.id} className={`c-${n}`} title={m.motivo}><i />{pr.nomeDe(m.id)}<b>{n === 'marque' ? 'marque você' : n}</b></li>
            })}</ul></details>
        </>}
        <button type="button" className="v-btn borda largo" onClick={cancelar}>Descartar as sugestões</button>
        <p className="v-nota" style={{ fontSize: 12 }}>Análise no seu aparelho ({(est.ms / 1000).toFixed(1).replace('.', ',')} s). A radiografia não sai daqui.</p>
      </div>
    }
    else bloco = <div className="v-auto v-medir" role="status">
      {cartao}
      {avisoTornozelo}
      {concluido && <p className="v-nota"><b>Todos conferidos ✓</b></p>}
      {msg && !concluido && <p className="v-nota">{msg}</p>}
      {est.erro ? null : <>
        {!est.aplicado && colocados.length > 0 && <p className="v-nota">{umAUm ? `Revisão ponto a ponto na imagem: ${umAUm.certos.length} de ${umAUm.ids.length} conferidos.` : 'Os tracejados ainda não estão no plano.'}</p>}
        {revisados !== null && !est.aplicado && <p className="v-nota">Conferidos {revisados.length} pontos. Os pulados permanecem como estavam. Nada muda até aplicar.</p>}
        {est.aplicado && !umAUm && <p className="v-nota"><b>Aplicado.</b> Desfazer volta os pontos de antes, de uma vez.</p>}
        {faltam.length > 0 && colocados.length > 0 && <div className="v-auto-resta">
          {!guiaAberto && <button type="button" className="v-btn borda largo" style={{ marginTop: 6 }} onClick={() => { setGuiaAberto(true); pr.irPara(faltam[0].id) }}><Icone nome="ponto" tam={18} />Abrir o guia</button>}</div>}
        {colocados.length > 0 && <p className="v-nota"><b>{halux ? 'Confiança pelas corticais' : 'Semelhança com os modelos'}</b><br />{textoAcerto(acertoMedido(pr.chave, !!est.rede, pr.incidencia)) ?? 'Mesmo com semelhança alta, o ponto pode estar fora do lugar.'} Confira todos na radiografia.</p>}
        <ul className="v-auto-lista">{[...est.marcos].sort((a, b) => b.confianca - a.confianca).map((m) => {
          const n = m.p && m.confianca >= lim.media ? nivelMotor(m.confianca) : 'marque'
          const num = pr.numeroDe?.(m.id), v = pr.vistaDe?.(m.id)
          return <li key={m.id} className={`c-${n}`} title={m.motivo}><i />{n !== 'marque' && marca(m.id)}{v && `${v} · `}{num !== undefined && `${num}. `}{pr.nomeDe(m.id)}<b>{n === 'marque' ? 'marque você' : n}</b></li>
        })}</ul>
        {est.avisos.filter((x) => !x.startsWith('A leitura automática não se confirmou')).map((x) => <p key={x} className="v-nota">{x}</p>)}
        {colocados.length > 0 && !umAUm && !est.aplicado && <button type="button" className="v-btn primario largo" onClick={comecarUmAUm}><Icone nome="olho" tam={18} />Conferir um a um</button>}
      </>}
      {!est.aplicado && !umAUm && !!revisados?.length && <button type="button" className="v-btn primario largo" onClick={aplicarRevisados}>Aplicar {revisados.length} conferidos</button>}
      <div style={{ display: 'flex', gap: 8 }}>
        {!est.aplicado && !umAUm && revisados === null && colocados.length > 0 && <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={aplicarTudo}>Aplicar tudo</button>}
        {est.aplicado && <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={desfazerTudo}><Icone nome="desfazer" tam={18} />Desfazer</button>}
        <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={cancelar}>{est.aplicado ? 'Fechar' : 'Descartar'}</button>
      </div>
      <p className="v-nota" style={{ fontSize: 12 }}>Análise no seu aparelho ({(est.ms / 1000).toFixed(1).replace('.', ',')} s). A radiografia não sai daqui.</p>
    </div>
  }

  const rodape: ReactNode = null

  return { dock, acionar: () => void rodar(), bloco, previa, defs, rodape, foco, recolher: umAUm ? umAUm.i : undefined, lendo: !!(est && est.lendo), resultado: est && !est.lendo ? est : null, faltamIds, sugestoes, guiaAberto, fecharGuia: () => setGuiaAberto(false) }
}

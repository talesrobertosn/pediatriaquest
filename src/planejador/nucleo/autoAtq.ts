/**
 * Planejar sozinho, artroplastia total do quadril: cúpula, haste, colo e cabeça a partir dos marcos, só com as
 * contas que o núcleo já tem (sugerirCupula, sugerirHaste, avaliar). Nenhuma fórmula nova de medida: o que é novo é
 * a ESCOLHA (tamanho, variante, colo, profundidade), cada uma com a regra e a fonte. Tudo "conferir".
 *
 * Fonte: Campbell 15ª ed., cap. 4, técnica 4.1 (Capello), pág. PDF 252: cúpula com a borda medial na lágrima e o
 * centro como novo centro de rotação; haste do tamanho que preenche o canal proximal; colo que restaura comprimento
 * e offset; sem encurtamento, o centro da cabeça no centro da cúpula; com discrepância, a distância entre os dois
 * centros igual à discrepância medida.
 */
import { dist, esc, intersecao, ponto, soma, sub, unit, type Vec } from './geometria'
import { CATALOGO, cupula as modeloCupula, haste as modeloHaste } from './implantes'
import { avaliar, contornoHasteImg, sugerirCupula, sugerirHaste, type Plano, type PoseHaste } from './plano'
import type { Escolha } from './autoImplante'
import { avisoReserva, escolhaMolde, ladoBomNaImagem, type EstadoLadoBom } from './ladoBom'

export const FONTE_CAPELLO = 'Campbell 15ª ed., cap. 4, técnica 4.1 (Capello), p. 217 (pág. PDF 252, conferida com o buscador em 14/12)'
export const FONTE_LEWINNEK = 'Lewinnek 1978: zona de 40 ± 10° de inclinação (citado nas lições do app; é alvo, não garantia)'

/** corte do colo a esta distância do trocânter menor ou menos: alerta (escolha do app, sem fonte: conferir) */
export const CORTE_MIN_TROCANTER_MM = 2

export interface PlanoAtqAuto {
  plano: Plano
  escolhas: Escolha[]
  avisos: string[]
  /** mm que a haste subiu (−) ou desceu (+) no eixo para igualar o comprimento; 0 sem discrepância medida */
  deslizeMm: number
  discrepanciaFinalMm?: number
  diferencaOffsetMm?: number
  /** lado bom: 'ok' = offset e comprimento medidos no outro quadril; senão reserva */
  ladoBom: EstadoLadoBom
}

/** Largura (px) do contorno da haste cortado pela reta a→b (o nível do canal marcado). */
function larguraHasteNoNivel(contorno: Vec[], a: Vec, b: Vec): number {
  const d = unit(sub(b, a)), xs: number[] = []
  for (let i = 0; i < contorno.length; i++) {
    const p = contorno[i], q = contorno[(i + 1) % contorno.length], e = sub(q, p)
    const x = intersecao(a, d, p, e)
    if (!x) continue
    const t = ponto(sub(x, p), e) / ponto(e, e)
    if (t >= 0 && t <= 1) xs.push(ponto(sub(x, a), d))
  }
  return xs.length >= 2 ? Math.max(...xs) - Math.min(...xs) : 0
}

/** Desliza a haste no eixo femoral até zerar a discrepância residual (linear: duas avaliações). */
function igualarComprimento(p: Plano, h: PoseHaste): { h: PoseHaste; deslizeMm: number } {
  const av0 = avaliar({ ...p, haste: h }).reducao?.discrepanciaResidualMm
  if (av0 === undefined || !Number.isFinite(av0)) return { h, deslizeMm: 0 }
  const m = p.marcos[p.lado], k = p.calibracao.mmPorPx
  if (!m.eixoProximal || !m.eixoDistal) return { h, deslizeMm: 0 }
  const d = unit(sub(m.eixoDistal, m.eixoProximal))
  const h1 = { ...h, origem: soma(h.origem, esc(d, 1 / k)) }
  const av1 = avaliar({ ...p, haste: h1 }).reducao?.discrepanciaResidualMm
  if (av1 === undefined || Math.abs(av1 - av0) < 1e-6) return { h, deslizeMm: 0 }
  const s = Math.max(-20, Math.min(20, -av0 / (av1 - av0)))
  return { h: { ...h, origem: soma(h.origem, esc(d, s / k)) }, deslizeMm: s }
}

/**
 * `imagem` (opcional): o tamanho da radiografia, para saber se o outro quadril está cortado. O outro lado já era a
 * meta do offset e da discrepância (lado bom); sem ele, o plano fica na reserva (comprimento e colo do meio).
 */
export function planejarAtq(p0: Plano, imagem?: { largura: number; altura: number }): PlanoAtqAuto {
  const avisos: string[] = [], p: Plano = structuredClone(p0)
  const m = p.marcos[p.lado]
  const outro = p.marcos[p.lado === 'D' ? 'E' : 'D']
  const ladoBom: EstadoLadoBom = outro.bordaCabeca.length < 3 ? 'ausente'
    : ladoBomNaImagem([...outro.bordaCabeca, outro.trocanterMenor, outro.eixoProximal, outro.eixoDistal].filter((q): q is Vec => !!q), imagem?.largura, imagem?.altura)
  if (ladoBom !== 'ok') avisos.push(avisoReserva(ladoBom, 'o outro quadril')!)
  // 1. cúpula: a regra que o app já usa (centro nativo, menor tamanho ≥ cabeça + 4 mm, 40°)
  const cup = sugerirCupula(p)
  p.cupula = cup
  const tCup = modeloCupula(cup.modelo).tamanhos.find((t) => t.rotulo === cup.tamanho)!
  // cabeça: 32 quando a cúpula aceita (sem fonte de número: escolha do app), senão a maior compatível
  const cabecaMm = tCup.cabecasCompativeisMm.includes(32) ? 32 : Math.max(...tCup.cabecasCompativeisMm)

  // 2. tamanho da haste: o maior que cabe no canal marcado (proximal: nível do trocânter menor; senão o istmo)
  const mod = CATALOGO.hastes[0]
  const nivel = m.canalTmM && m.canalTmL ? { a: m.canalTmM, b: m.canalTmL, rot: 'no trocânter menor' }
    : m.canalIstmoM && m.canalIstmoL ? { a: m.canalIstmoM, b: m.canalIstmoL, rot: 'no istmo' } : null
  let tamanho = '6', regraTam = 'sem a largura do canal marcada: tamanho do meio do catálogo; troque pelo encaixe no canal'
  if (nivel) {
    const canal = dist(nivel.a, nivel.b)
    let escolhido: string | null = null
    for (const t of mod.tamanhos) {
      const h = sugerirHaste(p, { modelo: mod.id, tamanho: t.rotulo, variante: 'std', colo: 0, cabecaMm })
      const larg = larguraHasteNoNivel(contornoHasteImg({ ...p, haste: h }), nivel.a, nivel.b)
      if (larg > 0 && larg <= canal) escolhido = t.rotulo
    }
    if (escolhido) { tamanho = escolhido; regraTam = `o maior tamanho que cabe na largura do canal ${nivel.rot} (preencher o canal proximal)` }
    else { tamanho = mod.tamanhos[0].rotulo; regraTam = `nenhum tamanho cabe no canal ${nivel.rot}: o menor; confira os marcos do canal`; avisos.push('Nenhuma haste do catálogo cabe no canal marcado: confira a largura do canal.') }
  }

  // 3. variante e colo: igualar o comprimento (deslizando a haste) e chegar o mais perto do offset do outro lado
  let melhor: { h: PoseHaste; deslizeMm: number; nota: number; disc?: number; dOff?: number } | null = null
  for (const variante of ['std', 'ho'] as const) for (const c of mod.comprimentosColo) {
    const base = sugerirHaste(p, { modelo: mod.id, tamanho, variante, colo: c.mm, cabecaMm })
    const r = igualarComprimento(p, base)
    const av = avaliar({ ...p, haste: r.h }).reducao
    const dOff = av?.deltaOffsetGlobalVsContralateralMm, disc = av?.discrepanciaResidualMm
    // nota: offset do outro lado; desempate a favor do standard e do colo M (menos peças fora do meio)
    const nota = (dOff !== undefined && Number.isFinite(dOff) ? Math.abs(dOff) : 0) + Math.abs(disc ?? 0) + (variante === 'ho' ? 0.5 : 0) + Math.abs(c.mm) * 0.05
    if (!melhor || nota < melhor.nota) melhor = { h: r.h, deslizeMm: r.deslizeMm, nota, disc, dOff }
  }
  p.haste = melhor!.h
  const colo = modeloHaste(mod.id).comprimentosColo.find((c) => c.mm === p.haste!.colo)!
  const av = avaliar(p)
  const corte = av.haste?.distanciaCorteTrocanterMm
  // corte rente ao trocânter menor: alerta claro (revisão do PC, 14/12); o limite de 2 mm é do app, sem fonte
  if (corte !== undefined && Number.isFinite(corte) && corte <= CORTE_MIN_TROCANTER_MM)
    avisos.push(`Atenção: o corte do colo ficou a ${Math.max(0, corte).toFixed(0)} mm do trocânter menor (${CORTE_MIN_TROCANTER_MM} mm ou menos). Confira a profundidade da haste e o nível do corte antes de seguir.`)
  if (Math.abs(melhor!.deslizeMm) >= 19.9) avisos.push('A discrepância pede mais de 20 mm de deslize da haste: confira a medida e o nível do corte.')
  if (melhor!.dOff !== undefined && Math.abs(melhor!.dOff) > 5) avisos.push(`Offset ainda ${melhor!.dOff > 0 ? 'maior' : 'menor'} que o do outro lado em ${Math.abs(melhor!.dOff).toFixed(0)} mm com as peças do catálogo.`)

  const f0 = (x: number | undefined) => x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(0)
  const escolhas: Escolha[] = [
    escolhaMolde(ladoBom),
    { rot: 'Cúpula', valor: `${cup.tamanho}, ${cup.inclinacao}°`, fonte: `${FONTE_CAPELLO}; ${FONTE_LEWINNEK}`,
      regra: 'no centro da cabeça nativa (novo centro de rotação); o menor tamanho que tem ao menos o diâmetro da cabeça + 4 mm (regra do app); 40° de inclinação. A fonte põe a borda medial na lágrima e a inferior na altura do forame obturado: confira' },
    { rot: 'Haste', valor: `tamanho ${tamanho}`, fonte: nivel ? FONTE_CAPELLO : null, regra: regraTam },
    { rot: 'Colo e offset', valor: `${p.haste.variante === 'ho' ? 'high offset' : 'standard'}, colo ${colo.rotulo}`, fonte: FONTE_CAPELLO,
      regra: ladoBom === 'ok'
        ? `medido no lado são (espelhado): a combinação do catálogo que mais aproxima o offset do outro quadril com o comprimento igualado (diferença final ${f0(melhor!.dOff)} mm)`
        : `sem o outro quadril: a combinação do catálogo com o comprimento igualado ao que os marcos deixam; standard e colo do meio no empate (reserva)` },
    { rot: 'Profundidade', valor: melhor!.deslizeMm ? `${melhor!.deslizeMm > 0 ? 'desce' : 'sobe'} ${f0(Math.abs(melhor!.deslizeMm))} mm` : 'no centro da cabeça', fonte: FONTE_CAPELLO,
      regra: `${ladoBom === 'ok' ? 'medido no lado são (espelhado): ' : ''}sem encurtamento, o centro da cabeça no centro da cúpula; com discrepância (contra o outro quadril), a haste desliza no eixo até a distância entre os centros igualar a discrepância medida` },
    { rot: 'Cabeça', valor: `${cabecaMm} mm`, fonte: null, regra: '32 mm quando a cúpula aceita; senão a maior compatível (escolha do app)' },
    ...(corte !== undefined ? [{ rot: 'Corte do colo', valor: `${f0(corte)} mm do trocânter menor`, fonte: FONTE_CAPELLO, regra: 'medida para levar à cirurgia: do topo do trocânter menor ao nível do corte' }] : []),
  ]
  return { ladoBom, plano: p, escolhas, avisos, deslizeMm: melhor!.deslizeMm, discrepanciaFinalMm: av.reducao?.discrepanciaResidualMm, diferencaOffsetMm: av.reducao?.deltaOffsetGlobalVsContralateralMm }
}

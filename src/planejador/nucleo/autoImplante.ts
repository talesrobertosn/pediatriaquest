/**
 * "Planejar sozinho": dados os marcos (vindos do "Medir sozinho" ou marcados à mão), escolhe a posição, a trajetória e
 * os tamanhos do implante e diz POR QUE cada escolha. Funções puras, sem interface; reaproveitam as medidas do núcleo
 * (femurProximal, coloFemur) sem mudar nenhuma fórmula.
 *
 * Regra da casa: toda escolha sai com a regra e a fonte (livro e página impressa conferida) ou com "sem fonte" quando a
 * fonte não dá o número; tudo é "conferir". O tipo de implante é da PESSOA: aqui só se descreve o que os livros dizem.
 * Documentação: docs/planejador/PLANEJAR-SOZINHO.md.
 *
 * Convenções: pontos em px da imagem (y para baixo); `mmPorPx` converte; comprimentos de catálogo genérico (sem marca).
 */
import { modeloTT } from './implantes/catalogo/transtrocanterica'
import { cruz, dist, esc, girar, intersecao, medio, norma, ponto, radianos, soma, sub, unit, type Vec } from './geometria'
import { anguloColoDiafise, apiceCalcar, apiceDaCabeca, espessuraParedeLateral, razaoParker, REFERENCIAS_FEMUR_PROXIMAL } from './femurProximal'
import { avaliarCanulados } from './coloFemur'
import { comprimentoComercial } from './comercial'
import { anguloDiafiseHoje, anguloMaisProximo, avisoReserva, desvioDiafiseMm, escolhaMolde, espelharNoReduzido, espelharParaSao, medirFemurSao, offsetFemoralMm, type EstadoLadoBom, type MarcosFemurSao } from './ladoBom'

/** Uma escolha automática, com o porquê. `fonte` null = a fonte não dá o número: "sem fonte, conferir". */
export interface Escolha {
  rot: string
  valor: string
  regra: string
  fonte: string | null
}

/** Fontes conferidas nos livros locais (scripts/livros.py), com a página impressa quando o PDF a traz. */
export const FONTES_AUTO = {
  bloqueioTeto: 'AO Principles of Fracture Management, pág. PDF 640: os parafusos de bloqueio não devem passar mais de 2 mm da cortical oposta (dito na haste anterógrada do úmero; aqui aplicado ao fêmur e à tíbia: a conferir)',
  campbellDhs: 'Campbell 15ª ed., cap. 60, técnica 60.4, p. 2668 (fio-guia centro-centro a cerca de 5 mm da superfície articular; fresa e parafuso 5 mm menores que a medida; 2 a 3 parafusos bicorticais numa placa de 2 a 4 furos)',
  campbellCompressao: 'Campbell 15ª ed., cap. 60, técnica 60.4, p. 2668 (parafuso deslizante 5 mm menor que a medida se for esperado encurtamento importante; nunca mais curto que isso). Pág. PDF 3451',
  campbellTad: 'Campbell 15ª ed., cap. 60, p. 2668 e fig. 60.32 a 60.33 (técnica da TAD em AP e perfil medidos). Perfil simulado é regra do modelo, sem fonte.',
  campbellParede: 'Campbell 15ª ed., cap. 60, p. 2670, fig. 60.35 e texto (parede lateral menor que 21 mm prediz fratura da parede com DHS; pág. PDF 3453, conferida com o buscador em 14/12)',
  campbellEstaveis: 'Campbell 15ª ed., cap. 60, p. 2666 (DHS boa opção nas estáveis: 31A1 e muitas 31A2)',
  campbellInstaveis: 'Campbell 15ª ed., cap. 60, p. 2671 (instáveis, A3 e provavelmente muitas A2, melhor com implante intramedular)',
  campbellHaste: 'Campbell 15ª ed., cap. 60, técnica 60.5, p. 2671 a 2672 (porta trocantérica medial modificada; haste de 10 mm; fresar 1,5 mm acima do diâmetro; haste de 130°; fio-guia centro-centro a 5 mm do osso subcondral)',
  campbellCurtaLonga: 'Campbell 15ª ed., cap. 60, p. 2672 (curta ou longa são opções nas 31A1 e na maioria das 31A2)',
  rockwoodTad: 'Rockwood and Green 10ª ed., cap. 54, fig. 54-29 e texto (TAD ideal de 25 mm ou menos; posição baixa a central na AP, central no perfil; Cal-TAD pela reta paralela ao colo tocando o calcar). Pág. PDF 2719; o PDF não traz o número impresso',
  campbellCanulados: 'Campbell 15ª ed., cap. 60, técnica 60.1, p. 2654 a 2655 (três parafusos de 6,5 a 7,3 mm em triângulo invertido; o inferior junto ao calcar, a menos de 4 mm, sem começar abaixo do trocânter menor; ao menos 1 cm entre os parafusos; comprimento = fio-guia menos 5 mm)',
  rockwoodCanulados: 'Rockwood and Green 10ª ed., capítulo do colo do fêmur (erro técnico: parafuso inferior a mais de 4 mm da cortical inferomedial ou ponta a mais de 15 mm da superfície articular). Pág. PDF 2656; o PDF não traz o número impresso',
  campbellFixoAngulo: 'Campbell 15ª ed., cap. 60, p. 2657, fig. 60.12 e técnica (após redução aberta: parafusos canulados ou implante de ângulo fixo). Pág. PDF 3437, conferida com o buscador em 14/12',
} as const

/** Diâmetro de cabeça suposto para a escala ESTIMADA quando a imagem não tem calibração (sem fonte: conferir). */
export const CABECA_SUPOSTA_MM = 48
/** mm por px estimado pelo diâmetro da cabeça marcada (imagem sem esfera nem régua). Rotular sempre como estimada. */
export function escalaPelaCabeca(cabecaA: Vec, cabecaB: Vec, diametroMm = CABECA_SUPOSTA_MM): number {
  const d = dist(cabecaA, cabecaB)
  return d > 0 && diametroMm > 0 ? diametroMm / d : Number.NaN
}

/** Arredonda para baixo ao passo do catálogo (ex.: 5 em 5 mm): o parafuso nunca passa do ponto planejado. */
export function arredondarCatalogo(mm: number, passo = 5, min = -Infinity, max = Infinity): number {
  if (!Number.isFinite(mm)) return Number.NaN
  const v = Math.floor(mm / passo + 1e-9) * passo
  return Math.min(max, Math.max(min, v))
}

/** Ângulos do catálogo de cada implante (AB-04): haste 125/130/135°; DHS 130 a 150°. */
export function angulosDoImplante(tipo: 'dhs' | 'haste-curta' | string | undefined): readonly number[] {
  return tipo === 'dhs' ? CATALOGO_TT.angulosDhs : CATALOGO_TT.angulosHaste
}
export function anguloPadrao(tipo: 'dhs' | 'haste-curta' | string | undefined): number {
  return tipo === 'dhs' ? CATALOGO_TT.anguloPadraoDhs : CATALOGO_TT.anguloPadraoHaste
}
/** O ângulo dentro do catálogo do implante: o próprio, se existe; senão o mais próximo (troca de haste para DHS e vice-versa). */
export function anguloNoCatalogo(angulo: number, tipo: 'dhs' | 'haste-curta' | string | undefined): number {
  const c = angulosDoImplante(tipo)
  return c.includes(angulo) ? angulo : Number.isFinite(angulo) ? [...c].sort((a, b) => Math.abs(a - angulo) - Math.abs(b - angulo) || a - b)[0] : anguloPadrao(tipo)
}

/** Escolhe do catálogo o ângulo mais perto do alvo; no empate (alvo entre dois), o maior (não abaixo do alvo). */
export function anguloDoCatalogo(alvo: number, catalogo: readonly number[]): number {
  if (!Number.isFinite(alvo) || !catalogo.length) return catalogo[0] ?? Number.NaN
  const ord = [...catalogo].sort((a, b) => a - b)
  const acima = ord.find((c) => c >= alvo)
  return acima ?? ord[ord.length - 1]
}

/** Primeira interseção (t > 0, a mais distante) da reta p + t·u (u unitário) com o círculo (c, r); NaN se não cruza. */
function saidaCirculo(p: Vec, u: Vec, c: Vec, r: number): number {
  const w = sub(p, c), b = ponto(w, u), disc = b * b - (ponto(w, w) - r * r)
  if (!(disc >= 0)) return Number.NaN
  return -b + Math.sqrt(disc)
}

/** Bordas da cabeça na perpendicular ao eixo do colo pela ponta (inferior = a mais distal ao longo da diáfise primeiro). */
function bordasCabeca(ponta: Vec, centro: Vec, raio: number, dColo: Vec, dDiaf: Vec): [Vec, Vec] | null {
  const n = { x: -dColo.y, y: dColo.x }
  const w = sub(ponta, centro), b = ponto(n, w), disc = b * b - (ponto(w, w) - raio * raio)
  if (!(disc >= 0)) return null
  const q1 = soma(ponta, esc(n, -b + Math.sqrt(disc))), q2 = soma(ponta, esc(n, -b - Math.sqrt(disc)))
  return ponto(q1, dDiaf) >= ponto(q2, dDiaf) ? [q1, q2] : [q2, q1]
}

/* ======================================================================================================== */
/* Transtrocantérica                                                                                          */
/* ======================================================================================================== */

export interface MarcosTranstrocanterica {
  cabecaA: Vec; cabecaB: Vec; coloA: Vec; coloB: Vec; diafA: Vec; diafB: Vec
  /** ponto na cortical lateral da diáfise (o parafuso entra na reta por ele, paralela à diáfise) */
  cortLat: Vec
  /** ponta do trocânter maior (referência da entrada da haste) */
  pontaTroc: Vec
  tuber?: Vec; tracoA?: Vec; tracoB?: Vec
  /** cortical medial do fragmento proximal: o pivô da redução */
  calcarA?: Vec
  /** lado sadio, para o ângulo colo-diáfise nativo */
  cabecaCA?: Vec; cabecaCB?: Vec; coloCA?: Vec; coloCB?: Vec; diafCA?: Vec; diafCB?: Vec
  /** ponta do trocânter maior do lado são (entrada da haste no molde do lado bom); sem ela, espelhada do fraturado */
  pontaTrocC?: Vec
  /** cortical lateral da diáfise do lado são; sem ela, a do fraturado espelhada (mesma distância do eixo) */
  cortLatC?: Vec
}

export type TipoTranstrocanterica = 'haste-curta' | 'haste-longa' | 'dhs'
export interface PedidoTranstrocanterica {
  tipo: TipoTranstrocanterica
  modeloTT?: number
  /** ângulo do implante escolhido pela pessoa (catálogo 125, 130 ou 135; padrão 130) */
  anguloGraus?: number
  /** 'centro' = centro-centro (menor TAD); 'inferior' = centro-baixo na AP (Cal-TAD) */
  alvo?: 'centro' | 'inferior'
  /** classificação marcada pela pessoa (ex.: 'A1'): a frase do que os livros descrevem e a compressão esperada */
  classificacao?: string
  /** encurtamento ou compressão esperados (instável, cominutiva); sem valor, decide pela classificação e pela parede */
  compressao?: boolean
  /** a haste do molde passa pelo parafuso com esta entrada? (a tela passa a regra do molde; sem ela, entrada na ponta) */
  passaNaHaste?: (entrada: Vec, ponta: Vec, anguloGraus: number) => boolean
  /**
   * Planejar do LADO BOM (Tales, 14/12): 'ok' = o outro lado está marcado e inteiro na imagem; então o ângulo, a
   * redução e o comprimento do elemento cefálico saem do molde no lado são. 'ausente' ou 'cortado' = reserva (posição
   * reduzida do lado fraturado, com aviso). Sem o campo, o plano de antes (só o lado fraturado), sem aviso.
   */
  ladoBom?: EstadoLadoBom
  /** a regra do molde no LADO SÃO (a mesma de `passaNaHaste`, com os marcos do outro lado) */
  passaNaHasteSao?: (entrada: Vec, ponta: Vec, anguloGraus: number) => boolean
  /** interno: o plano no lado são, que já está na forma certa (sem redução) */
  semReducao?: boolean
  /** interno (lado bom): a medida vai aos 5 mm mais próximos (como a graduação da fresa) e então −5 de compressão */
  medidaAos5?: boolean
}

/** Valores genéricos (sem marca) usados pelo planejador. Os que não têm fonte dizem isso. */
export const CATALOGO_TT = {
  /**
   * Ângulos separados por implante (AB-04): haste cefalomedular 125, 130 ou 135° (padrão 130); placa DHS de 130 a
   * 150°, de 5 em 5 (padrão 135°, o mais usado). Catálogo genérico, a conferir no do implante.
   */
  angulosHaste: [125, 130, 135] as const,
  angulosDhs: [130, 135, 140, 145, 150] as const,
  anguloPadraoHaste: 130, anguloPadraoDhs: 135,
  diamCefalicoMm: 10.5,
  /** cefálico de 5 em 5 mm, de 70 a 130 mm (comercial.ts, família 'cefalico'; AB-07) */
  parafusoMinMm: 70, parafusoMaxMm: 130, passoMm: 5,
  /** ponta a 8 mm do ápice na cabeça reduzida (ordem do Tales, 14/12/2026; TAD ≈ 16 mm com o perfil igual) */
  pontaApiceMm: 8,
  /** escolha 5 mm menor que a medida SÓ quando se espera encurtamento ou compressão (Campbell, técnica 60.4; AB-14) */
  compressaoMm: 5,
  hasteDiamMm: 10, fresaAMaisMm: 1.5,
  /** placa lateral da DHS: a fonte descreve 2 a 4 furos; 4 é escolha do modelo (sem fonte), a mesma no manual (AB-14) */
  furosPlaca: 4,
} as const

export interface PlanoTranstrocanterica {
  ok: boolean
  anguloGraus: number
  /** redução: o fragmento cabeça-colo gira em torno do calcar medial até o colo ficar no ângulo do implante */
  reducao: { graus: number; pivo: Vec; ccdHojeGraus: number; centroHoje: Vec; centroReduzido: Vec; raio: number }
  ponta: Vec
  lateral: Vec
  direcao: Vec
  /** da cortical lateral à ponta planejada */
  comprimentoMedidoMm: number
  /** o tamanho escolhido (medida menos a compressão, arredondado aos 5 mm) */
  comprimentoParafusoMm: number
  /** espaço entre o fim lateral do parafuso e a cortical lateral (o que a compressão vai deslizar) */
  folgaLateralMm: number
  compressao: boolean
  pontaApiceApMm: number
  tadEstimadaMm: number
  calTadApMm: number
  parker: number
  folgaColoMm: { superior: number; inferior: number }
  paredeLateralMm: number | null
  entrada?: Vec
  entradaMedialMm?: number
  furosPlaca?: number
  hasteDiamMm?: number
  /** molde no lado são (quando usado): o elemento cefálico desenhado lá e as medidas transferidas */
  sao?: { ccdGraus: number; offsetMm: number; offsetReduzidoMm: number; ponta: Vec; lateral: Vec | null; comprimentoMm: number; centro: Vec; raio: number
    /** o molde inteiro no lado são: entrada da haste, cortical lateral usada e o plano de lá (TAD, entrada) */
    entrada?: Vec; cortLat: Vec; pontaTroc: Vec; plano: PlanoTranstrocanterica
    /** o mesmo molde no lado fraturado, como um bloco rígido espelhado e ancorado na cabeça reduzida */
    bloco: { ponta: Vec; lateral: Vec | null; entrada?: Vec; diafA: Vec; diafB: Vec; cortLat: Vec }
    /** quanto a diáfise de hoje precisa ir até o eixo reduzido (+ = medial) */
    desvioDiafiseMm: number }
  escolhas: Escolha[]
  /** o que os livros descrevem para o tipo (nunca ordem) */
  tipoDescrito: Escolha | null
  avisos: string[]
}

const f0 = (v: number) => (Number.isFinite(v) ? String(Math.round(v)) : '—')
const f1 = (v: number) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toString().replace('.', ',') : '—')

/** Ponto do colo mais distal ao longo da diáfise (a cortical inferior, o calcar) e o outro. */
/**
 * Borda do parafuso inferior ao calcar: do eixo do parafuso à cortical inferior do colo mais estreito (o marco do colo
 * do lado do calcar), menos o raio. É a MESMA medida que o planejar sozinho usa (regra da fonte: menos de 4 mm).
 */
export function bordaAoCalcarMm(entrada: Vec, ponta: Vec, m: { coloA: Vec; coloB: Vec; diafA: Vec; diafB: Vec }, mmPorPx: number, diamMm: number): number {
  const { inf } = coloInfSup(m, unit(sub(m.diafB, m.diafA)))
  return Math.abs(cruz(unit(sub(ponta, entrada)), sub(inf, entrada))) * mmPorPx - diamMm / 2
}

function coloInfSup(m: { coloA: Vec; coloB: Vec }, dDiaf: Vec): { inf: Vec; sup: Vec } {
  return ponto(m.coloA, dDiaf) > ponto(m.coloB, dDiaf) ? { inf: m.coloA, sup: m.coloB } : { inf: m.coloB, sup: m.coloA }
}

/** Direção do parafuso cefálico no ângulo pedido contra a diáfise, do lado da cabeça (como o molde: geoCefalico). */
export function direcaoCefalica(dDiaf: Vec, centro: Vec, cortLat: Vec, anguloGraus: number): Vec {
  const lado = Math.sign(cruz(dDiaf, sub(centro, cortLat))) || 1
  const cands = [girar(dDiaf, radianos(anguloGraus)), girar(dDiaf, -radianos(anguloGraus))]
  return cands.find((c) => Math.sign(cruz(dDiaf, c)) === lado) ?? cands[0]
}

/** Gira pontos em torno do pivô (graus, sentido da imagem). */
export function girarEm(q: Vec, pivo: Vec, graus: number): Vec {
  return soma(pivo, girar(sub(q, pivo), radianos(graus)))
}

/**
 * Redução do fragmento cabeça-colo: o giro (graus, com sinal) em torno do pivô (o calcar medial do fragmento
 * proximal) que leva o colo-diáfise ao ângulo alvo. Devolve também os marcos da cabeça e do colo já girados.
 */
export function reduzirCabecaColo<M extends { cabecaA: Vec; cabecaB: Vec; coloA: Vec; coloB: Vec; diafA: Vec; diafB: Vec }>(m: M, pivo: Vec, alvoGraus: number, soCabeca = false) {
  const ccd = (q: M) => anguloColoDiafise(medio(q.cabecaA, q.cabecaB), medio(q.coloA, q.coloB), q.diafA, q.diafB)
  const hoje = ccd(m)
  // só a cabeça gira (colo do fêmur: o colo marcado é do fragmento distal): o ângulo muda menos que o giro; busca o giro
  const girado = (g: number): M => ({ ...m, cabecaA: girarEm(m.cabecaA, pivo, g), cabecaB: girarEm(m.cabecaB, pivo, g),
    ...(soCabeca ? {} : { coloA: girarEm(m.coloA, pivo, g), coloB: girarEm(m.coloB, pivo, g) }) })
  const delta = alvoGraus - hoje
  if (soCabeca) {
    let melhor = 0, erro = Math.abs(hoje - alvoGraus)
    for (let g = -60; g <= 60; g += 0.1) { const e = Math.abs(ccd(girado(g)) - alvoGraus); if (e < erro) { erro = e; melhor = g } }
    return { graus: melhor, ccdHojeGraus: hoje, marcos: girado(melhor) }
  }
  const a = girado(delta), b = girado(-delta)
  const graus = Math.abs(ccd(a) - alvoGraus) <= Math.abs(ccd(b) - alvoGraus) ? delta : -delta
  return { graus, ccdHojeGraus: hoje, marcos: graus === delta ? a : b }
}

/**
 * Os marcos do molde no LADO SÃO, no formato do lado fraturado: cabeça, colo e diáfise de lá; a cortical lateral é a
 * reta paralela à diáfise de lá na mesma distância do eixo que a marcada no fraturado (espelhada); a ponta do
 * trocânter é a marcada lá (pontaTrocC) ou, sem ela, a do fraturado espelhada. null sem os marcos do outro lado.
 */
export function marcosLadoSaoTT(m: MarcosTranstrocanterica, mmPorPx: number): MarcosTranstrocanterica | null {
  if (!(m.cabecaCA && m.cabecaCB && m.coloCA && m.coloCB && m.diafCA && m.diafCB)) return null
  const fem = medirFemurSao(m as unknown as MarcosFemurSao, mmPorPx)
  const dDiaf = unit(sub(m.diafB, m.diafA))
  const corticalLateralMm = Math.abs(cruz(dDiaf, sub(m.cortLat, m.diafA))) * mmPorPx
  const nS = { x: -fem.dDiaf.y, y: fem.dDiaf.x }
  const paraCab = ponto(sub(fem.centro, m.diafCA), nS) >= 0 ? nS : esc(nS, -1)
  return { cabecaA: m.cabecaCA, cabecaB: m.cabecaCB, coloA: m.coloCA, coloB: m.coloCB, diafA: m.diafCA, diafB: m.diafCB,
    cortLat: m.cortLatC ?? soma(m.diafCA, esc(paraCab, -corticalLateralMm / mmPorPx)),
    pontaTroc: m.pontaTrocC ?? espelharParaSao(m.pontaTroc, { a: m.diafA, b: m.diafB, centro: medio(m.cabecaA, m.cabecaB) }, { a: m.diafCA, b: m.diafCB, centro: fem.centro }) }
}

export function planejarTranstrocanterica(m: MarcosTranstrocanterica, mmPorPx: number, pedido: PedidoTranstrocanterica): PlanoTranstrocanterica {
  const C = CATALOGO_TT, RF = REFERENCIAS_FEMUR_PROXIMAL
  const avisos: string[] = []
  const px = (mm: number) => mm / mmPorPx
  const dDiaf = unit(sub(m.diafB, m.diafA))
  const centroHoje = medio(m.cabecaA, m.cabecaB), raio = dist(m.cabecaA, m.cabecaB) / 2
  // lado bom: com o outro lado marcado e inteiro, o colo-diáfise dele é a meta da redução e escolhe o implante
  const temSadio = !!(m.cabecaCA && m.cabecaCB && m.coloCA && m.coloCB && m.diafCA && m.diafCB)
  const usarSao = pedido.ladoBom === 'ok' && temSadio
  const femSao = usarSao ? medirFemurSao(m as unknown as MarcosFemurSao, mmPorPx) : null
  const item = modeloTT(pedido.modeloTT)
  const modelo = item && pedido.tipo === (item.tipo === 1 ? 'dhs' : 'haste-curta') ? item : undefined
  const fonteModelo = modelo ? `${modelo.fabricante} ${modelo.linha}, catálogo p. 5, cód. ${modelo.id}` : null
  const angulos: readonly number[] = angulosDoImplante(pedido.tipo)
  const angulo = modelo ? modelo.angulo : femSao ? anguloMaisProximo(femSao.ccdGraus, angulos)
    : angulos.includes(pedido.anguloGraus as number) ? (pedido.anguloGraus as number) : anguloPadrao(pedido.tipo)
  if (pedido.ladoBom && pedido.ladoBom !== 'ok') avisos.push(avisoReserva(pedido.ladoBom)!)
  else if (pedido.ladoBom === 'ok' && !temSadio) avisos.push(avisoReserva('ausente')!)

  // 1) redução: gira cabeça e colo em torno do calcar medial do fragmento proximal até o ângulo do implante
  //    (do lado bom: até o colo-diáfise do lado são, espelhado)
  const pivo = m.calcarA ?? coloInfSup(m, dDiaf).inf
  const alvoReducao = femSao ? femSao.ccdGraus : angulo
  const red = pedido.semReducao
    ? { graus: 0, ccdHojeGraus: anguloColoDiafise(centroHoje, medio(m.coloA, m.coloB), m.diafA, m.diafB), marcos: m }
    : reduzirCabecaColo(m, pivo, alvoReducao)
  const r = red.marcos
  const centro = medio(r.cabecaA, r.cabecaB), meioColo = medio(r.coloA, r.coloB), dColo = unit(sub(centro, meioColo))
  const { inf, sup } = coloInfSup(r, dDiaf)
  if (Math.abs(red.graus) > 25) avisos.push(`Redução grande (${f0(Math.abs(red.graus))}°): confira se o calcar marcado é o do fragmento proximal.`)

  // lado sadio: só informa (a escolha do ângulo é da pessoa; abaixo do colo nativo a fonte associa varo)
  const ccdSadio = temSadio ? anguloColoDiafise(medio(m.cabecaCA!, m.cabecaCB!), medio(m.coloCA!, m.coloCB!), m.diafCA!, m.diafCB!) : Number.NaN
  if (Number.isFinite(ccdSadio) && ccdSadio > angulo + 2.5) avisos.push(`O colo do lado sadio tem ${f0(ccdSadio)}°: um implante de ${angulo}° fica abaixo dele (a fonte associa varo).`)

  // 2) elemento cefálico pela cabeça reduzida, no ângulo do implante, ponta a 8 mm do ápice
  const alvo = pedido.alvo ?? 'centro'
  const w = direcaoCefalica(dDiaf, centro, m.cortLat, angulo)
  const n = { x: -w.y, y: w.x }
  const nInf = ponto(sub(inf, centro), n) >= 0 ? n : esc(n, -1)
  const desc = alvo === 'inferior' ? Math.abs(ponto(sub(inf, centro), nInf)) / 2 : 0
  const base = soma(centro, esc(nInf, desc))
  const tSai = saidaCirculo(base, w, centro, raio)
  const ponta = soma(base, esc(w, tSai - px(C.pontaApiceMm)))
  const lateralX = intersecao(base, w, m.cortLat, dDiaf)
  const lateral = lateralX ?? ponta
  const folga = (q: Vec) => Math.abs(cruz(w, sub(q, base))) * mmPorPx - C.diamCefalicoMm / 2
  const dentro = Math.sign(cruz(w, sub(inf, base))) !== Math.sign(cruz(w, sub(sup, base))) && folga(inf) > 0 && folga(sup) > 0

  // 3) comprimento: medida da cortical lateral à ponta; escolha = medida − 5 mm se há compressão esperada, aos 5 mm
  const parede = m.tuber && m.tracoA && m.tracoB
    ? espessuraParedeLateral({ tuberculoInominado: m.tuber, corticalLateral: m.cortLat, diafAlta: m.diafA, diafBaixa: m.diafB, centroCabeca: centroHoje, tracoA: m.tracoA, tracoB: m.tracoB, mmPorPx }).espessuraMm
    : null
  // −5 mm só quando cabe (AB-14): o Campbell 15 (p. 2668) pede −5 mm se for esperado encurtamento (instável ou
  // cominutiva, parede lateral fina); no lado bom vale a mesma regra, sem "regra do serviço"
  const compressao = pedido.compressao ?? (pedido.classificacao === 'A2' || pedido.classificacao === 'A3' || (parede !== null && parede <= RF.paredeLateralHsuMm.valor))
  const comprimentoMedidoMm = lateralX ? dist(lateral, ponta) * mmPorPx : Number.NaN
  // o molde inteiro no lado são (haste, elemento cefálico, bloqueio): o mesmo plano, sem redução, nos marcos de lá
  let planoSao: PlanoTranstrocanterica | null = null, mSao: MarcosTranstrocanterica | null = null
  if (femSao) {
    mSao = marcosLadoSaoTT(m, mmPorPx)!
    planoSao = planejarTranstrocanterica(mSao, mmPorPx, { tipo: pedido.tipo, modeloTT: modelo?.id, anguloGraus: angulo, alvo: pedido.alvo, compressao, semReducao: true, medidaAos5: true, passaNaHaste: pedido.passaNaHasteSao })
    if (!m.pontaTrocC) avisos.push('A ponta do trocânter do lado são não foi marcada: a entrada lá foi espelhada do lado fraturado. Confira.')
    if (!m.cortLatC) avisos.push('A cortical lateral do lado são não foi marcada: foi espelhada do lado fraturado. Confira.')
  }
  const cefSao = planoSao ? { comprimentoMm: planoSao.comprimentoMedidoMm, ponta: planoSao.ponta, lateral: planoSao.lateral } : null
  const baseComprimento = cefSao && Number.isFinite(cefSao.comprimentoMm) ? cefSao.comprimentoMm : comprimentoMedidoMm
  // lado bom: a medida no lado são vai aos 5 mm mais próximos (como se lê na fresa) e só então desconta a compressão
  // (Campbell p. 2668: o parafuso 5 mm menor que a medida); na reserva, a regra de antes (arredonda para baixo)
  const aos5 = compressao && (pedido.medidaAos5 || (pedido.ladoBom === 'ok' && temSadio))
  const bruto = (aos5 ? comprimentoComercial(baseComprimento, 'cefalico', 'perto') : baseComprimento) - (compressao ? C.compressaoMm : 0)
  let comprimentoParafusoMm = arredondarCatalogo(bruto, C.passoMm)
  if (modelo) {
    if (!modelo.parafusos.includes(comprimentoParafusoMm)) avisos.push(`Estimativa de ${f0(comprimentoParafusoMm)} mm fora da tabela ${modelo.linha}. Confira a escala, os marcos e o perfil. Não foi escolhido um tamanho comercial.`)
  } else if (comprimentoParafusoMm < C.parafusoMinMm || comprimentoParafusoMm > C.parafusoMaxMm) {
    avisos.push(`Comprimento de ${f0(bruto)} mm fora do catálogo genérico (${C.parafusoMinMm} a ${C.parafusoMaxMm} mm): confira a escala e os marcos.`)
    comprimentoParafusoMm = Math.min(C.parafusoMaxMm, Math.max(C.parafusoMinMm, comprimentoParafusoMm))
  }
  let folgaLateralMm = planoSao ? planoSao.folgaLateralMm : comprimentoMedidoMm - comprimentoParafusoMm
  if (!planoSao && cefSao && folgaLateralMm < 0) {
    avisos.push(`O parafuso do lado são passa ${f0(-folgaLateralMm)} mm da cortical lateral na redução de hoje: confira a redução e os marcos do outro lado.`)
    folgaLateralMm = 0
  }
  const offsetReduzidoMm = offsetFemoralMm(centro, m.diafA, m.diafB, mmPorPx)
  if (femSao && !planoSao && Math.abs(offsetReduzidoMm - femSao.offsetMm) > 5)
    avisos.push(`Offset reduzido ${f0(offsetReduzidoMm)} mm contra ${f0(femSao.offsetMm)} mm do lado são: confira a redução.`)

  const apice = apiceDaCabeca(centro, raio, meioColo)
  const pontaApiceApMm = dist(ponta, apice) * mmPorPx
  // sem perfil nesta imagem: supõe o perfil centro-centro na mesma profundidade (estimativa, conferir no perfil)
  const profundidadeMm = saidaCirculo(ponta, w, centro, raio) * mmPorPx
  const tadEstimadaMm = pontaApiceApMm + profundidadeMm
  const apCal = apiceCalcar(centro, raio, dColo, inf)
  const calTadApMm = apCal ? dist(ponta, apCal) * mmPorPx : Number.NaN
  const bp = bordasCabeca(ponta, centro, raio, dColo, dDiaf)
  const parker = bp ? razaoParker(ponta, bp[0], bp[1]) : Number.NaN

  if (!planoSao && !lateralX) avisos.push('O parafuso não encontra a cortical lateral: confira o ponto da cortical lateral.')
  if (!planoSao && !dentro) avisos.push('Na posição reduzida o parafuso encosta na cortical do colo: confira os marcos do colo, da cabeça e do calcar.')
  // Uma projeção de perfil suposta não permite aplicar o critério clínico da TAD.

  // lado bom: os avisos de lá valem para o bloco espelhado (mesma geometria)
  if (planoSao) for (const x of planoSao.avisos) if (!avisos.includes(x)) avisos.push(`Lado são: ${x[0].toLowerCase()}${x.slice(1)}`)
  const haste = pedido.tipo !== 'dhs'
  const escolhas: Escolha[] = [
    ...(pedido.ladoBom ? [escolhaMolde(usarSao ? 'ok' : pedido.ladoBom === 'ok' ? 'ausente' : pedido.ladoBom)] : []),
    { rot: 'Redução', valor: `${f0(red.ccdHojeGraus)}° → ${f0(alvoReducao)}°`, fonte: FONTES_AUTO.campbellHaste,
      regra: femSao
        ? `medido no lado são (espelhado): o fragmento cabeça-colo gira ${f0(Math.abs(red.graus))}° em torno do calcar medial até o colo-diáfise do outro lado (${f0(femSao.ccdGraus)}°); o plano é feito na cabeça reduzida (tracejado âmbar). Sem fonte para o pivô: conferir`
        : `o fragmento cabeça-colo gira ${f0(Math.abs(red.graus))}° em torno do calcar medial até o ângulo do implante; o plano é feito na cabeça reduzida (tracejado âmbar). Sem fonte para o pivô: conferir` },
    modelo ? { rot: 'Ângulo', valor: `${angulo}°`, fonte: fonteModelo, regra: 'Ângulo fixo do modelo escolhido. Conferir a redução separadamente.' }
      : femSao
      ? { rot: 'Ângulo', valor: `${angulo}° (lado são)`, fonte: `${FONTES_AUTO.campbellHaste}; molde no lado são: Skeletal Trauma, p. 67`,
        regra: `medido no lado são (espelhado): colo-diáfise ${f0(femSao.ccdGraus)}°; do catálogo 125, 130 ou 135°, o mais próximo dele (no empate, o maior)` }
      : { rot: 'Ângulo', valor: `${angulo}°`, fonte: FONTES_AUTO.campbellHaste,
        regra: `o escolhido por você (haste: 125, 130 ou 135°; DHS: 130 a 150°, padrão 135°; catálogo genérico, conferir); a fonte usa em geral 130°${Number.isFinite(ccdSadio) ? `; lado sadio ${f0(ccdSadio)}°` : ''}` },
    { rot: 'Posição', valor: alvo === 'centro' ? 'centro-centro' : 'centro-baixo (AP)', fonte: alvo === 'centro' ? FONTES_AUTO.campbellDhs : FONTES_AUTO.rockwoodTad,
      regra: alvo === 'centro'
        ? 'pelo centro da cabeça reduzida na AP; no perfil também central (conferir no perfil)'
        : 'na AP, a meio caminho entre o centro e a cortical inferior do colo (a fonte descreve "baixo a central", sem número: conferir)' },
    { rot: 'Ponta', valor: `${C.pontaApiceMm} mm do ápice`, fonte: null,
      regra: `Ponta a ${C.pontaApiceMm} mm do ápice por regra do modelo, sem fonte. Com o perfil suposto igual à AP, a soma simulada é ${2 * C.pontaApiceMm} mm.` },
    { rot: haste ? 'Elemento cefálico' : 'Parafuso deslizante', valor: `${f0(comprimentoParafusoMm)} mm`, fonte: FONTES_AUTO.campbellCompressao,
      regra: cefSao
        ? `medido no lado são (espelhado), centro-centro: ${f1(cefSao.comprimentoMm)} mm da cortical lateral do lado são à ponta, a ${C.pontaApiceMm} mm do ápice; ${compressao ? `aos ${C.passoMm} mm mais próximos (${f0(comprimentoComercial(cefSao.comprimentoMm, 'cefalico', 'perto'))}; arredondar ao mais próximo: regra do modelo, sem fonte) − ${C.compressaoMm} mm (encurtamento esperado; Campbell 15, p. 2668) = ${f0(comprimentoParafusoMm)} mm.` : `arredondado para baixo de ${C.passoMm} em ${C.passoMm} mm = ${f0(comprimentoParafusoMm)} mm (sem encurtamento esperado, sem o −${C.compressaoMm}; Campbell 15, p. 2668).`} No lado fraturado reduzido a medida seria ${f1(comprimentoMedidoMm)} mm; folga lateral ${f0(folgaLateralMm)} mm${haste ? '. Na haste a fonte é a do parafuso deslizante: conferir' : ''}`
        : `${`medida ${f1(comprimentoMedidoMm)} mm da cortical lateral à ponta`}${compressao ? ` − ${C.compressaoMm} mm (encurtamento ou compressão esperados: instável ou cominutiva)` : ''}; arredondado para baixo de ${C.passoMm} em ${C.passoMm} mm; folga lateral ${f0(folgaLateralMm)} mm${haste ? '. Na haste a fonte é a do parafuso deslizante: conferir' : ''}` },
    planoSao ? { rot: 'TAD estimada', valor: `${f0(planoSao.tadEstimadaMm)} mm (lado são)`, fonte: FONTES_AUTO.campbellTad,
      regra: `medido no lado são (espelhado): ponta-ápice na AP ${f1(planoSao.pontaApiceApMm)} mm + perfil suposto centro-centro (o perfil não está nesta imagem); no lado fraturado reduzido, ${f0(tadEstimadaMm)} mm. Confirme a soma com AP e perfil medidos.` } :
    { rot: 'TAD estimada', valor: `${f0(tadEstimadaMm)} mm`, fonte: FONTES_AUTO.campbellTad,
      regra: `ponta-ápice na AP ${f1(pontaApiceApMm)} mm + perfil suposto centro-centro ${f1(profundidadeMm)} mm (o perfil não está nesta imagem). Confirme a soma com AP e perfil medidos.` },
    ...(femSao ? [{ rot: 'Offset', valor: `${f0(femSao.offsetMm)} mm (lado são)`, fonte: null,
      regra: `medido no lado são (espelhado): do centro da cabeça ao eixo da diáfise; reduzido hoje ${f0(offsetReduzidoMm)} mm. A meta é igualar; sem número de tolerância na fonte` }] : []),
  ]

  let entrada: Vec | undefined, entradaMedialMm: number | undefined, furosPlaca: number | undefined, hasteDiamMm: number | undefined
  if (!haste) {
    furosPlaca = modelo?.tipo === 1 ? modelo.furos : C.furosPlaca
    escolhas.push({ rot: 'Placa lateral', valor: `${furosPlaca} furos`, fonte: fonteModelo ?? FONTES_AUTO.campbellDhs,
      regra: modelo ? modelo.tamanho + ' · escolha manual, conferir' : `a fonte descreve 2 a 3 parafusos bicorticais numa placa de 2 a 4 furos; ${furosPlaca} furos é escolha do modelo, sem fonte (a mesma do molde manual; conferir no catálogo)` })
    if (parede !== null) escolhas.push({ rot: 'Parede lateral', valor: `${f1(parede)} mm`, fonte: FONTES_AUTO.campbellParede,
      regra: `Hsu et al. (2013, p. 1134) associaram valores abaixo de ${f1(RF.paredeLateralHsuMm.valor)} mm a fratura da parede após DHS` })
  } else {
    // porta medial modificada: do lado medial da ponta do trocânter; a menor medialização que a haste do molde aceita
    const nMed = (() => { const q = { x: -dDiaf.y, y: dDiaf.x }; return ponto(sub(centroHoje, m.pontaTroc), q) >= 0 ? q : esc(q, -1) })()
    entradaMedialMm = 0
    entrada = m.pontaTroc
    if (pedido.passaNaHaste) {
      let achou = false
      // do lado bom: primeiro a mesma medialização do molde no lado são (espelhado); depois a busca de sempre
      const tentativas = [...(planoSao?.entradaMedialMm !== undefined ? [planoSao.entradaMedialMm] : []), ...Array.from({ length: 31 }, (_, i) => i / 2)]
      for (const mm of tentativas) {
        const e = soma(m.pontaTroc, esc(nMed, px(mm)))
        if (pedido.passaNaHaste(e, ponta, angulo)) { entrada = e; entradaMedialMm = mm; achou = true; break }
      }
      if (!achou) avisos.push('A haste do molde não cruza o parafuso com a entrada no trocânter: ajuste a entrada à mão.')
    }
    hasteDiamMm = modelo?.tipo === 0 ? modelo.diametroMm : C.hasteDiamMm
    escolhas.push(
      planoSao?.entradaMedialMm !== undefined
        ? { rot: 'Entrada da haste', valor: `${f1(planoSao.entradaMedialMm)} mm medial à ponta (lado são)`, fonte: FONTES_AUTO.campbellHaste,
          regra: 'medido no lado são (espelhado): porta trocantérica medial modificada na ponta do trocânter do lado são, a menor medialização em que a haste do molde cruza o parafuso (sem número na fonte); no lado fraturado a entrada vem com o bloco espelhado, no eixo reduzido' }
        : { rot: 'Entrada da haste', valor: `${f1(entradaMedialMm)} mm medial à ponta`, fonte: FONTES_AUTO.campbellHaste,
          regra: 'porta trocantérica medial modificada (lado medial do trocânter maior); a distância é a menor em que a haste do molde cruza o parafuso (sem número na fonte)' },
      { rot: 'Haste', valor: `${hasteDiamMm} mm`, fonte: fonteModelo ?? FONTES_AUTO.campbellHaste,
        regra: modelo ? modelo.tamanho + " · escolha manual, conferir o canal" : `a fonte usa em geral 10 mm; fresar ${f1(C.fresaAMaisMm)} mm acima do diâmetro. Confira o canal no istmo` },
      modelo ? { rot: 'Comprimento', valor: `${modelo.comprimentoMm} mm`, fonte: fonteModelo, regra: 'Comprimento da haste selecionada' }
        : pedido.tipo === 'haste-curta'
        ? { rot: 'Comprimento', valor: 'curta (molde)', fonte: FONTES_AUTO.campbellCurtaLonga, regra: 'o molde curto é do modelo educacional, sem marca; a longa pede o fêmur inteiro' }
        : { rot: 'Comprimento', valor: 'longa: medir', fonte: FONTES_AUTO.campbellHaste, regra: 'fio-guia até a cicatriz fisária distal e medir: precisa da radiografia do fêmur inteiro' },
      { rot: 'Bloqueio distal', valor: '1 parafuso', fonte: FONTES_AUTO.bloqueioTeto, regra: 'quantos: a fonte diz "conforme desejado" e o molde mostra um. Comprimento: a largura da diáfise no furo + 2 mm, o teto que a fonte dá além da cortical oposta (arredondar de 2 em 2: regra do modelo, sem fonte)' },
    )
  }

  // lado bom: o molde do lado são vira UM bloco rígido no fraturado, espelhado e ancorado na cabeça reduzida
  let bloco: NonNullable<PlanoTranstrocanterica['sao']>['bloco'] | null = null, desvioMm = Number.NaN
  if (planoSao && femSao && mSao) {
    const T = (q: Vec) => espelharNoReduzido(q, femSao.centro, centro, centro)
    bloco = { ponta: T(planoSao.ponta), lateral: planoSao.lateral ? T(planoSao.lateral) : null, entrada: planoSao.entrada ? T(planoSao.entrada) : undefined,
      diafA: T(mSao.diafA), diafB: T(mSao.diafB), cortLat: T(mSao.cortLat) }
    desvioMm = desvioDiafiseMm(m.diafA, m.diafB, bloco.diafA, bloco.diafB, centro, mmPorPx)
    const ang = anguloDiafiseHoje(m.diafA, m.diafB, bloco.diafA, bloco.diafB, centro)
    escolhas.push({ rot: 'Diáfise', valor: `~${f0(ang.graus)}° em ${ang.abducao ? 'abdução' : 'adução'}`, fonte: null,
      regra: 'eixo do lado são espelhado (o do bloco): a diáfise de hoje (branco tracejado) está a este ângulo dele. É sobretudo a posição do membro na radiografia, não um desvio a corrigir no foco. Sem fonte: conferir' })
  }
  const tipoDescrito = descreverTipo(parede, pedido.classificacao)
  return {
    ok: !!lateralX && dentro && Number.isFinite(comprimentoParafusoMm),
    anguloGraus: angulo, reducao: { graus: red.graus, pivo, ccdHojeGraus: red.ccdHojeGraus, centroHoje, centroReduzido: centro, raio },
    ponta: bloco ? bloco.ponta : ponta, lateral: bloco ? bloco.lateral ?? lateral : lateral, direcao: w, comprimentoMedidoMm, comprimentoParafusoMm, folgaLateralMm, compressao,
    pontaApiceApMm, tadEstimadaMm, calTadApMm, parker, folgaColoMm: { superior: folga(sup), inferior: folga(inf) },
    paredeLateralMm: parede, entrada: bloco ? bloco.entrada ?? entrada : entrada, entradaMedialMm, furosPlaca, hasteDiamMm, escolhas, tipoDescrito, avisos,
    sao: femSao && cefSao && planoSao && mSao ? { ccdGraus: femSao.ccdGraus, offsetMm: femSao.offsetMm, offsetReduzidoMm, ponta: cefSao.ponta, lateral: cefSao.lateral, comprimentoMm: cefSao.comprimentoMm, centro: femSao.centro, raio: femSao.raio,
      entrada: planoSao.entrada, cortLat: mSao.cortLat, pontaTroc: mSao.pontaTroc, plano: planoSao, bloco: bloco!, desvioDiafiseMm: desvioMm } : undefined,
  }
}

/** O que os livros descrevem para o tipo de implante, pela parede lateral e pela classificação marcada. Nunca ordem. */
export function descreverTipo(paredeMm: number | null, classificacao?: string): Escolha | null {
  const lim = REFERENCIAS_FEMUR_PROXIMAL.paredeLateralHsuMm.valor
  if (classificacao === 'A3') return { rot: 'Os livros descrevem', valor: 'haste', fonte: FONTES_AUTO.campbellInstaveis, regra: 'A3 (traço reverso ou transverso): implante intramedular' }
  // Espessura isolada ou discordante da classificação não sustenta uma descrição de implante.
  if (paredeMm === null || !Number.isFinite(paredeMm)) return null
  if (classificacao === 'A1' && paredeMm > lim) return { rot: 'Os livros descrevem', valor: 'DHS ou haste', fonte: FONTES_AUTO.campbellEstaveis, regra: 'Se estável, a AAOS descreve as duas opções em idosos (2021, p. 36).' }
  if (classificacao === 'A2' && paredeMm <= lim) return { rot: 'Os livros descrevem', valor: 'haste', fonte: FONTES_AUTO.campbellInstaveis, regra: 'Se instável, a AAOS descreve haste cefalomedular em idosos (2021, p. 38). Confira também o apoio medial.' }
  return null
}

/* ======================================================================================================== */
/* Colo do fêmur: três canulados em triângulo invertido (na AP aparecem o inferior e o par superior)          */
/* ======================================================================================================== */

export interface MarcosColoFemur {
  cabecaA: Vec; cabecaB: Vec; coloA: Vec; coloB: Vec; diafA: Vec; diafB: Vec
  /** pontas do traço: a mais distal é a dobradiça da redução */
  tracoA?: Vec; tracoB?: Vec
  /** cortical inferior do colo (calcar), com coloB forma a reta do calcar */
  calcar: Vec
  trocMenor: Vec
  /** ponto na cortical lateral da diáfise (as entradas ficam na reta por ele, paralela à diáfise) */
  cortLat: Vec
  /** outro lado (lado bom): cabeça, colo e diáfise */
  cabecaCA?: Vec; cabecaCB?: Vec; coloCA?: Vec; coloCB?: Vec; diafCA?: Vec; diafCB?: Vec
}

export const CATALOGO_CANULADO = {
  diamMm: 7, minMm: 60, maxMm: 130, passoMm: 5,
  guiaSubcondralMm: 5, descontoMm: 5,
  bordaCalcarMm: 2, bordaSuperiorMm: 2, entreParafusosMm: 10,
} as const

export interface PlanoColoFemur {
  ok: boolean
  /** redução da cabeça (gira em torno da ponta inferior do traço até o colo-diáfise alvo); graus 0 = sem redução */
  reducao: { graus: number; pivo: Vec; ccdHojeGraus: number; alvoGraus: number; centroHoje: Vec; centroReduzido: Vec; raio: number }
  inferior: { entrada: Vec; ponta: Vec; comprimentoMm: number }
  superior: { entrada: Vec; ponta: Vec; comprimentoMm: number }
  /** borda do parafuso inferior à reta do calcar, no colo mais estreito */
  bordaCalcarMm: number
  afastamentoMm: number
  pontaContornoMm: number[]
  entradaAbaixoTrocanterMenorMm: number
  escolhas: Escolha[]
  avisos: string[]
}

/**
 * Lado bom do colo: com o outro lado marcado e inteiro ('ok'), a meta da redução é o colo-diáfise dele (espelhado).
 * Devolve a meta e a frase; senão null (reserva: a referência do núcleo).
 */
export function alvoColoLadoBom(m: MarcosColoFemur, mmPorPx: number, estado: EstadoLadoBom | undefined) {
  if (estado !== 'ok' || !(m.cabecaCA && m.cabecaCB && m.coloCA && m.coloCB && m.diafCA && m.diafCB)) return null
  const s = medirFemurSao(m as unknown as MarcosFemurSao, mmPorPx)
  return Number.isFinite(s.ccdGraus) ? s : null
}

export function planejarColoFemur(m0: MarcosColoFemur, mmPorPx: number, opc: { reduzir?: boolean; alvoCcdGraus?: number; ladoBom?: EstadoLadoBom } = {}): PlanoColoFemur {
  const C = CATALOGO_CANULADO, avisos: string[] = []
  const sao = alvoColoLadoBom(m0, mmPorPx, opc.ladoBom)
  if (opc.ladoBom && !sao) avisos.push(avisoReserva(opc.ladoBom === 'ok' ? 'ausente' : opc.ladoBom)!)
  if (sao && Math.abs(sao.diametroCabecaMm - dist(m0.cabecaA, m0.cabecaB) * mmPorPx) > 4)
    avisos.push(`A cabeça do lado são mede ${f0(sao.diametroCabecaMm)} mm e a deste lado ${f0(dist(m0.cabecaA, m0.cabecaB) * mmPorPx)} mm: confira os marcos das duas cabeças.`)
  const px = (mm: number) => mm / mmPorPx
  // redução: a cabeça gira em torno da ponta inferior do traço até o colo-diáfise alvo (só se pedida: desviada)
  const d0 = unit(sub(m0.diafB, m0.diafA))
  const pivo = m0.tracoA && m0.tracoB ? (ponto(m0.tracoA, d0) > ponto(m0.tracoB, d0) ? m0.tracoA : m0.tracoB) : coloInfSup(m0, d0).inf
  const alvoCcd = sao ? sao.ccdGraus : opc.alvoCcdGraus ?? REFERENCIAS_FEMUR_PROXIMAL.anguloColoDiafiseGraus.valor
  const red = opc.reduzir ? reduzirCabecaColo(m0, pivo, alvoCcd, true) : { graus: 0, ccdHojeGraus: anguloColoDiafise(medio(m0.cabecaA, m0.cabecaB), medio(m0.coloA, m0.coloB), m0.diafA, m0.diafB), marcos: m0 }
  const m = red.marcos
  const centro = medio(m.cabecaA, m.cabecaB), raio = dist(m.cabecaA, m.cabecaB) / 2, meioColo = medio(m.coloA, m.coloB)
  const dDiaf = unit(sub(m.diafB, m.diafA))
  const { inf, sup } = coloInfSup(m, dDiaf)
  const r = C.diamMm / 2
  // entrada do inferior na cortical lateral, na altura do trocânter menor (a fonte: não começar abaixo dele)
  const nivel = { x: -dDiaf.y, y: dDiaf.x }
  const entradaInf = intersecao(m.trocMenor, nivel, m.cortLat, dDiaf)
  // o inferior sobe junto ao calcar: o mais baixo possível com a borda a 2 mm ou mais da cortical inferior do colo
  // (fonte: menos de 4) e o parafuso inteiro dentro da cabeça (eixo a no máximo 70% do raio do centro, sem fonte)
  const dMax = 0.7 * raio // sem fonte: o eixo dentro de 70% do raio, para a ponta não ficar tangente ao contorno
  // o inferior segue a regra COM fonte (borda a menos de 4 mm do calcar, Campbell): o limite de 70% (sem fonte) não o
  // trava; só o limite geométrico de o fio-guia ainda chegar à cabeça (eixo a menos de raio − 5 mm do centro)
  const dGeo = raio - px(C.guiaSubcondralMm + 0.5)
  let w = unit(sub(centro, meioColo))
  // 1º: paralelo ao eixo do colo, a borda a 2 mm da cortical inferior (sem sair da cabeça)
  const nC = { x: -w.y, y: w.x }, paraInf = ponto(sub(inf, centro), nC) >= 0 ? nC : esc(nC, -1)
  const desce = Math.min(Math.abs(ponto(sub(inf, centro), paraInf)) - px(C.bordaCalcarMm + r), dGeo)
  const baseParalela = soma(centro, esc(paraInf, Math.max(0, desce)))
  const entradaParalela = intersecao(baseParalela, w, m.cortLat, dDiaf)
  const abaixoDoTm = (e: Vec | null) => !e || ponto(sub(e, m.trocMenor), dDiaf) * mmPorPx > 0.5
  let baseInf: Vec | null = entradaParalela
  // 2º: se assim a entrada cai abaixo do trocânter menor, ou se paralelo ele não chega a menos de 4 mm do calcar (a
  // regra com fonte manda), entra na altura do trocânter menor e sobe junto ao calcar
  const bordaParalelaMm = Math.abs(cruz(w, sub(inf, baseParalela))) * mmPorPx - r
  if ((abaixoDoTm(entradaParalela) || bordaParalelaMm >= 4) && entradaInf) {
    baseInf = entradaInf
    for (let k = 0; k <= 100; k++) {
      const q = soma(inf, esc(sub(centro, inf), k / 100)), u = unit(sub(q, entradaInf))
      const borda = Math.abs(cruz(u, sub(inf, entradaInf))) * mmPorPx - r
      const lado = Math.sign(cruz(u, sub(inf, entradaInf))) !== Math.sign(cruz(u, sub(centro, entradaInf)))
      w = u
      if (borda >= C.bordaCalcarMm && Math.abs(cruz(u, sub(centro, entradaInf))) <= dGeo && (lado || k === 100)) break
    }
  }
  if (!baseInf) baseInf = entradaInf
  const n = { x: -w.y, y: w.x }
  const paraSup = ponto(sub(sup, inf), n) >= 0 ? n : esc(n, -1)
  const montar = (base: Vec) => {
    const entrada = intersecao(base, w, m.cortLat, dDiaf)
    const de = entrada ?? base
    const tSai = saidaCirculo(de, w, centro, raio - px(C.guiaSubcondralMm))
    return { base, entrada, pontaGuia: soma(de, esc(w, tSai)) }
  }
  const pi = montar(baseInf ?? centro)
  const bordaColoMm = Math.abs(cruz(w, sub(inf, pi.base))) * mmPorPx - r
  if (bordaColoMm >= 4) avisos.push(`O inferior ficou com a borda a ${f0(bordaColoMm)} mm do calcar (a fonte pede menos de 4): a cabeça marcada não deixa descer mais; confira os marcos.`)
  // superior: paralelo, borda a 2 mm da cortical superior do colo (sem número na fonte para esta borda), sem sair da cabeça
  const dSup = ponto(sub(sup, pi.base), paraSup), c0 = ponto(sub(centro, pi.base), paraSup)
  const ps = montar(soma(pi.base, esc(paraSup, Math.min(dSup - px(C.bordaSuperiorMm + r), c0 + dMax))))
  if (!pi.entrada || !ps.entrada) avisos.push('Os parafusos não encontram a cortical lateral: confira o ponto da cortical lateral.')
  if (!Number.isFinite(pi.pontaGuia.x) || !Number.isFinite(ps.pontaGuia.x)) avisos.push('Um parafuso não cruza a cabeça: confira os marcos da cabeça e do colo.')
  const comp = (b: { entrada: Vec | null; pontaGuia: Vec }) => {
    const guia = b.entrada ? dist(b.entrada, b.pontaGuia) * mmPorPx : Number.NaN
    const bruto = guia - C.descontoMm
    let L = arredondarCatalogo(bruto, C.passoMm)
    if (L < C.minMm || L > C.maxMm) { avisos.push(`Comprimento de ${f0(bruto)} mm fora do catálogo genérico (${C.minMm} a ${C.maxMm} mm): confira a escala.`); L = Math.min(C.maxMm, Math.max(C.minMm, L)) }
    const e = b.entrada ?? b.pontaGuia
    return { entrada: e, ponta: soma(e, esc(w, px(L))), comprimentoMm: L, guia, bruto }
  }
  const I = comp(pi), S = comp(ps)
  const av = avaliarCanulados({ parafusos: [{ entrada: I.entrada, ponta: I.ponta }, { entrada: S.entrada, ponta: S.ponta }], mmPorPx, diametroMm: C.diamMm,
    corticalRef: [inf, m.calcar], indiceReferencia: 0, cabeca: { centro, raio }, diafAlta: m.diafA, diafBaixa: m.diafB, trocanterMenor: m.trocMenor })
  const afastamentoMm = av.espacamentoMm[0]
  const abaixoTm = av.entradaAbaixoTrocanterMenorMm ?? Number.NaN
  if (afastamentoMm < C.entreParafusosMm) avisos.push(`Os parafusos ficaram a ${f0(afastamentoMm)} mm: a fonte pede ao menos 1 cm, se a anatomia deixar.`)
  if (abaixoTm > 0.5) avisos.push(`A entrada inferior ficou ${f0(abaixoTm)} mm abaixo do trocânter menor: a fonte pede não começar abaixo dele.`)
  if (S.entrada && norma(sub(S.entrada, I.entrada)) < px(C.diamMm)) avisos.push('As entradas se sobrepõem: confira.')

  const escolhas: Escolha[] = [
    ...(opc.ladoBom ? [escolhaMolde(sao ? 'ok' : opc.ladoBom === 'ok' ? 'ausente' : opc.ladoBom)] : []),
    { rot: 'Redução', valor: opc.reduzir ? `${f0(red.ccdHojeGraus)}° → ${f0(alvoCcd)}°${sao ? ' (lado são)' : ''}` : 'sem redução', fonte: REFERENCIAS_FEMUR_PROXIMAL.anguloColoDiafiseGraus.fonte,
      regra: opc.reduzir && sao
        ? `medido no lado são (espelhado): a cabeça gira ${f0(Math.abs(red.graus))}° em torno da ponta inferior do traço até o colo-diáfise do outro lado (${f0(alvoCcd)}°); os parafusos são planejados na cabeça reduzida (tracejado âmbar). Os comprimentos saem da cabeça reduzida, que já está na forma do lado são`
        : opc.reduzir
        ? `fratura desviada: a cabeça gira ${f0(Math.abs(red.graus))}° em torno da ponta inferior do traço até o colo-diáfise de ${f0(alvoCcd)}° (valor de referência a conferir); os parafusos são planejados na cabeça reduzida (tracejado âmbar)`
        : 'sem desvio marcado: fixação na posição atual' },
    { rot: 'Montagem', valor: '3 canulados, triângulo invertido', fonte: FONTES_AUTO.campbellCanulados,
      regra: 'paralelos ao eixo do colo; na AP, o inferior e o par superior (anterior e posterior se sobrepõem)' },
    { rot: 'Inferior', valor: `borda a ${f1(bordaColoMm)} mm do calcar`, fonte: FONTES_AUTO.campbellCanulados,
      regra: `junto ao calcar: a fonte pede menos de 4 mm; o app usa ${C.bordaCalcarMm} mm` },
    { rot: 'Superiores', valor: `a ${f0(afastamentoMm)} mm do inferior`, fonte: FONTES_AUTO.campbellCanulados,
      regra: `o mais alto que o colo deixa, com a borda a ${C.bordaSuperiorMm} mm da cortical superior (sem número na fonte); ao menos 1 cm entre os parafusos. No perfil: o posterior junto à cortical posterior (conferir na axial)` },
    { rot: 'Comprimentos', valor: `${f0(I.comprimentoMm)} e ${f0(S.comprimentoMm)} mm`, fonte: FONTES_AUTO.campbellCanulados,
      regra: `fio-guia até ${C.guiaSubcondralMm} mm do contorno (a fonte: "pouco antes da superfície") menos ${C.descontoMm} mm, arredondado para baixo de ${C.passoMm} em ${C.passoMm} mm; ponta a menos de 15 mm da superfície (Rockwood)` },
    { rot: 'Entrada inferior', valor: Number.isFinite(abaixoTm) ? `${f0(Math.abs(abaixoTm))} mm ${abaixoTm > 0 ? 'abaixo' : 'acima'} do trocânter menor` : '—', fonte: FONTES_AUTO.campbellCanulados,
      regra: 'não começar abaixo do trocânter menor (risco de fratura subtrocantérica)' },
    { rot: 'Outra opção', valor: 'DHS ou ângulo fixo', fonte: FONTES_AUTO.campbellFixoAngulo,
      regra: 'a fonte cita implante de ângulo fixo como alternativa (ex.: traço vertical, Pauwels III): a escolha é sua' },
  ]
  return {
    ok: !!pi.entrada && !!ps.entrada,
    reducao: { graus: red.graus, pivo, ccdHojeGraus: red.ccdHojeGraus, alvoGraus: alvoCcd, centroHoje: medio(m0.cabecaA, m0.cabecaB), centroReduzido: centro, raio },
    inferior: { entrada: I.entrada, ponta: I.ponta, comprimentoMm: I.comprimentoMm },
    superior: { entrada: S.entrada, ponta: S.ponta, comprimentoMm: S.comprimentoMm },
    bordaCalcarMm: bordaColoMm, afastamentoMm, pontaContornoMm: av.pontaSubcondralMm ?? [], entradaAbaixoTrocanterMenorMm: abaixoTm,
    escolhas, avisos,
  }
}

/* ---------------- escafoide (parafuso canulado sem cabeça) ---------------- */

export interface MarcosEscafoide {
  poloDist: Vec; poloProx: Vec; cDist: Vec; cProx: Vec
  /** bordas do traço na cortical radial: a do fragmento distal e a do proximal (o desvio é a diferença) */
  bDist: Vec; bProx: Vec
}
export const CATALOGO_ESCAFOIDE = { minMm: 12, maxMm: 34, passoMm: 1, subtrairMm: 4 }
export const FONTE_ESCAFOIDE = {
  subtrair: 'Green 7ª ed., cap. 16 (escafoide), p. 598 e 600 a 601: o parafuso pelo menos 4 mm mais curto que o fio medido (o autor usa às vezes ainda mais curto); "subtraia pelo menos 4 mm". Pág. PDF 740, 742 e 743',
  eixo: 'Green 7ª ed., cap. 16 (escafoide), p. 595 e 598 (Trumble): o parafuso no eixo central. Pág. PDF 737 e 740',
}

/**
 * Plano do escafoide NA POSIÇÃO REDUZIDA: o fragmento proximal translada até a borda dele na cortical radial
 * encontrar a do distal (fecha o degrau e o gap). Fio-guia pelo eixo central reduzido, de polo a polo;
 * parafuso = fio no osso − 4 mm (fonte), arredondado para baixo no mm, catálogo do app 12 a 34 mm.
 */
export function planejarEscafoide(m: MarcosEscafoide, mmPorPx: number) {
  const C = CATALOGO_ESCAFOIDE, avisos: string[] = []
  const t = sub(m.bDist, m.bProx), desvioMm = Math.hypot(t.x, t.y) * mmPorPx
  const poloProx = soma(m.poloProx, t), cProx = soma(m.cProx, t)
  const u = unit(sub(cProx, m.cDist))
  const sobre = (q: Vec) => soma(m.cDist, esc(u, ponto(sub(q, m.cDist), u)))
  const entrada = sobre(m.poloDist), saida = sobre(poloProx)
  const fioMm = dist(entrada, saida) * mmPorPx
  // "pelo menos 4 mm mais curto" (Green): o mínimo do catálogo nunca alonga o parafuso além de fio − 4
  const comprimentoMm = Math.min(C.maxMm, Math.floor(fioMm - C.subtrairMm))
  if (fioMm - C.subtrairMm < C.minMm) avisos.push(`O fio no osso ficou curto: fio − ${C.subtrairMm} mm não chega ao menor parafuso do catálogo (${C.minMm} mm); não alongue o parafuso. Confira a escala e os polos.`)
  if (fioMm - C.subtrairMm > C.maxMm) avisos.push('O fio no osso passa do maior parafuso do catálogo: confira a escala e os polos.')
  const f0 = (x: number) => x.toFixed(0)
  const escolhas: Escolha[] = [
    { rot: 'Redução', valor: desvioMm < 0.5 ? 'sem desvio' : `fecha ${desvioMm.toFixed(1).replace('.', ',')} mm`, fonte: null,
      regra: 'o fragmento proximal translada até a borda dele na cortical radial encontrar a do distal; o plano é feito no escafoide reduzido (tracejado âmbar)' },
    { rot: 'Fio-guia', valor: 'eixo central, polo a polo', fonte: FONTE_ESCAFOIDE.eixo, regra: 'pela reta dos centros dos polos já reduzida, da ponta do polo distal à do proximal' },
    { rot: 'Parafuso', valor: `${comprimentoMm} mm`, fonte: FONTE_ESCAFOIDE.subtrair, regra: `pelo menos ${C.subtrairMm} mm mais curto que o fio no osso (${f0(fioMm)} mm): fio − ${C.subtrairMm} mm arredondado para baixo, nunca mais longo; mais curto ainda se a ponta ficar perto da cortical` },
  ]
  return { entrada, saida, fioMm, comprimentoMm, desvioMm, translacao: t, escolhas, avisos }
}

import type { Selecao } from './implantes/catalogo'
import {
  ajustarCirculo,
  anguloEntre,
  anguloEntreRetas,
  aplicar,
  compor,
  dist,
  distanciaComSinal,
  esc,
  escala,
  graus,
  intersecao,
  ponto,
  radianos,
  rotacao,
  soma,
  sub,
  translacao,
  unit,
  vec,
  type Afim,
  type Circulo,
  type Vec,
} from './geometria'
import { SEM_CALIBRACAO, calibrada, type Calibracao } from './calibracao'
import { avaliarCanal, type ResultadoCanal } from './canalFemoral'
import { cupula, haste, type ModeloHaste, type TamanhoHaste } from './implantes'

/**
 * Fonte de verdade do planejamento: dados geométricos puros (JSON).
 * Marcos e posições dos implantes ficam em PIXELS DA IMAGEM (o que não muda
 * se a calibração for refeita); dimensões dos implantes ficam em MM.
 * Todo resultado clínico sai de `avaliar()`, uma função pura.
 */

export type Lado = 'D' | 'E' // lado do PACIENTE. Na AP padrão, D aparece à esquerda da imagem.

export interface MarcosQuadril {
  /** pontos na borda da cabeça femoral → ajuste de círculo */
  bordaCabeca: Vec[]
  /** ponta (ou ponto mais proeminente) do trocânter menor */
  trocanterMenor?: Vec
  /** dois pontos no centro do canal: proximal e distal (eixo anatômico) */
  eixoProximal?: Vec
  eixoDistal?: Vec
  /** ponto no meio do colo, para o eixo do colo */
  meioColo?: Vec
  /** borda lateral do teto acetabular (sourcil) */
  bordaLateralAcetabulo?: Vec
  /**
   * Pares de pontos no ENDÓSTEO (face interna das corticais), medial (M) e lateral (L), para a
   * largura do canal: 20 mm acima do centro do trocânter menor (Noble), no meio do trocânter
   * menor e 10 cm abaixo dele (Dorr) e no istmo.
   */
  canalAcimaM?: Vec
  canalAcimaL?: Vec
  canalTmM?: Vec
  canalTmL?: Vec
  canalIstmoM?: Vec
  canalIstmoL?: Vec
  canalAbaixoM?: Vec
  canalAbaixoL?: Vec
}

export interface Marcos {
  /** ponto INFERIOR de cada lágrima (define a linha interlágrimas) */
  lagrimaD?: Vec
  lagrimaE?: Vec
  /** borda MEDIAL de cada lágrima: referência do offset acetabular (Mahmood 2016). Opcional. */
  lagrimaMedialD?: Vec
  lagrimaMedialE?: Vec
  D: MarcosQuadril
  E: MarcosQuadril
}

export interface PoseCupula {
  modelo: string
  tamanho: string
  /** centro em px da imagem */
  centro: Vec
  /** inclinação radiográfica desejada (graus) em relação à linha interlágrimas */
  inclinacao: number
}

export interface PoseHaste {
  modelo: string
  tamanho: string
  variante: 'std' | 'ho'
  /** deslocamento do colo, mm (ex.: −3,5 / 0 / +3,5 / +7) */
  colo: number
  cabecaMm: number
  /** origem do referencial local (interseção eixo × osteotomia) em px da imagem */
  origem: Vec
  /** ângulo do eixo da haste (sentido distal) a partir do eixo +y da imagem, graus */
  angulo: number
}

export interface Plano {
  versaoEsquema: 1
  id: string
  nome: string
  lado: Lado
  calibracao: Calibracao
  marcos: Marcos
  cupula?: PoseCupula
  haste?: PoseHaste
  /** Com catálogo ativo, a haste e a cúpula genéricas guardam somente a posição de edição. */
  catalogoAtq?: Selecao
  bloqueios: { cupula: boolean; haste: boolean }
  observacoes: string
}

export function planoVazio(id = 'A', nome = 'Plano A'): Plano {
  return {
    versaoEsquema: 1,
    id,
    nome,
    lado: 'D',
    calibracao: SEM_CALIBRACAO,
    marcos: { D: { bordaCabeca: [] }, E: { bordaCabeca: [] } },
    bloqueios: { cupula: false, haste: false },
    observacoes: '',
  }
}

/**
 * Lágrimas na ordem anatômica (direita, esquerda), não na ordem em que foram marcadas.
 * Decide pela proximidade das cabeças femorais marcadas; sem elas, supõe a AP padrão
 * (lado direito do paciente à esquerda da imagem). Evita o erro de sinal quando a pessoa
 * marca as lágrimas trocadas.
 */
export function lagrimas(m: Plano['marcos']): { LD?: Vec; LE?: Vec; trocadas: boolean } {
  const a = m.lagrimaD
  const b = m.lagrimaE
  if (!a || !b) return { LD: a, LE: b, trocadas: false }
  const centroide = (pts: Vec[]) =>
    pts.length ? vec(pts.reduce((t, p) => t + p.x, 0) / pts.length, pts.reduce((t, p) => t + p.y, 0) / pts.length) : undefined
  const cD = centroide(m.D.bordaCabeca)
  const cE = centroide(m.E.bordaCabeca)
  const trocadas = cD && cE ? dist(a, cD) + dist(b, cE) > dist(a, cE) + dist(b, cD) : a.x > b.x
  return trocadas ? { LD: b, LE: a, trocadas } : { LD: a, LE: b, trocadas }
}

export const contralateral = (l: Lado): Lado => (l === 'D' ? 'E' : 'D')

/** +1 se medial é +x na imagem (quadril direito, à esquerda da imagem), −1 caso contrário. */
export const sinalMedial = (l: Lado): number => (l === 'D' ? 1 : -1)

// ------------------------------------------------------------------ transformações

/** Matriz que leva o referencial local da haste (mm) para px da imagem. */
export function matrizHaste(p: PoseHaste, lado: Lado, cal: Calibracao): Afim {
  return compor(
    translacao(p.origem.x, p.origem.y),
    compor(rotacao(radianos(p.angulo)), compor(escala(1 / cal.mmPorPx), escala(sinalMedial(lado), 1))),
  )
}

export function tamanhoHaste(p: PoseHaste): { modelo: ModeloHaste; t: TamanhoHaste } {
  const modelo = haste(p.modelo)
  const t = modelo.tamanhos.find((x) => x.rotulo === p.tamanho)
  if (!t) throw new Error(`Tamanho ${p.tamanho} não existe em ${modelo.nome}`)
  return { modelo, t }
}

/** Centro da cabeça protética no referencial local (mm). */
export function centroCabecaLocal(p: PoseHaste): Vec {
  const { modelo, t } = tamanhoHaste(p)
  const v = t.variantes.find((x) => x.id === p.variante)
  if (!v) throw new Error(`Variante ${p.variante} indisponível`)
  return soma(v.centroCabeca0, esc(modelo.direcaoColo, p.colo))
}

/** Direção do eixo distal da haste na imagem (unitária). */
export function eixoHaste(p: PoseHaste): Vec {
  const a = radianos(p.angulo)
  return { x: -Math.sin(a), y: Math.cos(a) }
}

// ------------------------------------------------------------------ medidas

export interface MedidasQuadril {
  centro?: Vec // px
  raioMm?: number
  /** distância (mm) do trocânter menor abaixo da linha interlágrimas */
  alturaTrocanterMm?: number
  offsetFemoralMm?: number
  offsetAcetabularMm?: number
  offsetGlobalMm?: number
  alturaCentroMm?: number
  /** referência usada no offset acetabular */
  offsetAcetabularReferencia?: 'borda-medial' | 'ponto-inferior'
  ccdGraus?: number
  sharpGraus?: number
  wibergGraus?: number
  /** CFI (Noble 1988) e razão canal-calcar (Dorr 1993) */
  canal?: ResultadoCanal
}

export interface Avaliacao {
  calibrada: boolean
  unidade: 'mm' | 'px'
  linhaInterlagrimas?: { a: Vec; b: Vec; inclinacaoGraus: number }
  pre: Record<Lado, MedidasQuadril>
  /** discrepância pré-operatória: operado − contralateral (positivo = operado mais longo) */
  discrepanciaPreMm?: number
  /** mesma discrepância pelo centro da cabeça (Meermans 2011: κ 0,84–0,93 contra 0,66–0,70 do trocânter menor) */
  discrepanciaCentroMm?: number
  /** origem da discrepância exibida */
  discrepanciaReferencia?: 'trocanter-menor' | 'centro-cabeca'
  cupula?: {
    centro: Vec
    diametroMm: number
    inclinacaoGraus: number
    /** centro de rotação da cúpula: altura acima da linha interlágrimas e distância horizontal à lágrima (mesma referência do pré) */
    alturaCentroMm?: number
    distanciaLagrimaMm?: number
    medializacaoMm?: number // + = centro protético mais medial que o nativo
    superiorizacaoMm?: number // + = mais alto
    coberturaLateralPct?: number
    cabecaCompativel: boolean
  }
  haste?: {
    matriz: Afim
    centroCabeca: Vec // px, antes da redução
    corte: { a: Vec; b: Vec }
    calcar: Vec
    distanciaCorteTrocanterMm?: number
    alinhamentoGraus?: number // + = varo
  }
  reducao?: {
    translacaoMm: Vec
    deltaComprimentoMm: number // + = alonga o membro
    discrepanciaResidualMm?: number
    offsetFemoralMm: number
    offsetAcetabularMm: number
    offsetGlobalMm: number
    deltaOffsetGlobalMm?: number
    deltaOffsetGlobalVsContralateralMm?: number
  }
  alertas: string[]
}

function centroCabeca(m: MarcosQuadril): Circulo | undefined {
  if (m.bordaCabeca.length < 3) return undefined
  try {
    return ajustarCirculo(m.bordaCabeca)
  } catch {
    return undefined
  }
}

/**
 * Avaliação completa e determinística do plano. Nenhum estado de tela entra
 * aqui. Unidades: mm se calibrada, senão px (e um alerta).
 */
const retaValida = (a: Vec, b: Vec) => Number.isFinite(dist(a, b)) && dist(a, b) > 1e-6

export function avaliar(plano: Plano): Avaliacao {
  const cal = plano.calibracao
  const k = cal.mmPorPx
  const alertas: string[] = [...cal.avisos]
  const { marcos, lado } = plano
  const outro = contralateral(lado)
  const av: Avaliacao = {
    calibrada: calibrada(cal),
    unidade: calibrada(cal) ? 'mm' : 'px',
    pre: { D: {}, E: {} },
    alertas,
  }

  const { LD, LE, trocadas } = lagrimas(marcos)
  if (trocadas) alertas.push('As lágrimas pareciam marcadas no lado trocado; a ordem foi corrigida pela posição das cabeças.')
  // A linha interlágrimas é orientada da lágrima direita para a esquerda do
  // paciente (na imagem: da esquerda para a direita). Com y para baixo, a
  // distância com sinal negativa fica ACIMA da linha.
  const temLinha = !!(LD && LE && retaValida(LD, LE))
  if (LD && LE && !temLinha) alertas.push('Lágrimas coincidentes ou inválidas: marque dois pontos distintos para definir a linha interlágrimas.')
  const dirLinha = temLinha ? unit(sub(LE!, LD!)) : vec(1, 0)
  if (temLinha) {
    av.linhaInterlagrimas = { a: LD!, b: LE!, inclinacaoGraus: graus(Math.atan2(dirLinha.y, dirLinha.x)) }
    if (Math.abs(av.linhaInterlagrimas.inclinacaoGraus) > 5)
      alertas.push('Linha interlágrimas inclinada > 5°: verifique obliquidade pélvica ou posicionamento.')
  } else {
    alertas.push('Marque as duas lágrimas para medidas de altura, offset acetabular e discrepância.')
  }
  const abaixo = (p: Vec) => (temLinha ? distanciaComSinal(p, LD!, LE!) * k : NaN) // + = abaixo da linha
  // vetor "lateral" ao longo da linha para cada lado
  const lateral = (l: Lado): Vec => esc(dirLinha, l === 'D' ? -1 : 1)
  const lagrima = (l: Lado) => (l === 'D' ? LD : LE)

  for (const l of ['D', 'E'] as Lado[]) {
    const m = marcos[l]
    const md: MedidasQuadril = {}
    const c = centroCabeca(m)
    if (c) {
      md.centro = c.centro
      md.raioMm = c.raio * k
      if (temLinha) {
        md.alturaCentroMm = -abaixo(c.centro)
        // Mahmood 2016: perpendicular à linha interlágrimas pela BORDA MEDIAL da lágrima
        const medial = l === 'D' ? marcos.lagrimaMedialD : marcos.lagrimaMedialE
        md.offsetAcetabularMm = ponto(sub(c.centro, medial ?? lagrima(l)!), lateral(l)) * k
        md.offsetAcetabularReferencia = medial ? 'borda-medial' : 'ponto-inferior'
      }
    }
    if (m.trocanterMenor && temLinha) md.alturaTrocanterMm = abaixo(m.trocanterMenor)
    if (m.eixoProximal && m.eixoDistal && !retaValida(m.eixoProximal, m.eixoDistal)) alertas.push(`O eixo femoral ${l} tem pontos coincidentes ou inválidos; corrija a marcação.`)
    if (c && m.eixoProximal && m.eixoDistal && retaValida(m.eixoProximal, m.eixoDistal)) {
      md.offsetFemoralMm = Math.abs(distanciaComSinal(c.centro, m.eixoProximal, m.eixoDistal)) * k
      if (md.offsetAcetabularMm !== undefined) md.offsetGlobalMm = md.offsetAcetabularMm + md.offsetFemoralMm
      if (m.meioColo) md.ccdGraus = anguloEntre(sub(c.centro, m.meioColo), sub(m.eixoDistal, m.eixoProximal))
    }
    if (m.bordaLateralAcetabulo && temLinha) {
      md.sharpGraus = anguloEntreRetas(sub(m.bordaLateralAcetabulo, lagrima(l)!), dirLinha)
      if (c) {
        // vertical = perpendicular à linha interlágrimas, apontando para cima
        const cima = vec(dirLinha.y, -dirLinha.x)
        const paraBorda = sub(m.bordaLateralAcetabulo, c.centro)
        const ang = anguloEntre(cima, paraBorda)
        // positivo se a borda está lateral à vertical
        md.wibergGraus = ponto(paraBorda, lateral(l)) >= 0 ? ang : -ang
      }
    }
    const canal = avaliarCanal(m, k, calibrada(cal))
    if (canal.cfi !== undefined || canal.razaoCanalCalcar !== undefined || canal.larguraTm !== undefined || canal.larguraIstmo !== undefined) {
      md.canal = canal
      if (l === lado) alertas.push(...canal.alertas)
    }
    av.pre[l] = md
  }

  const op = av.pre[lado]
  const ct = av.pre[outro]
  if (op.alturaTrocanterMm !== undefined && ct.alturaTrocanterMm !== undefined)
    av.discrepanciaPreMm = op.alturaTrocanterMm - ct.alturaTrocanterMm
  // pelo centro da cabeça: operado mais ALTO (alturaCentro maior) = mais CURTO
  if (op.alturaCentroMm !== undefined && ct.alturaCentroMm !== undefined) {
    av.discrepanciaCentroMm = ct.alturaCentroMm - op.alturaCentroMm
    if (av.discrepanciaPreMm === undefined) av.discrepanciaPreMm = av.discrepanciaCentroMm
  }
  av.discrepanciaReferencia = op.alturaTrocanterMm !== undefined && ct.alturaTrocanterMm !== undefined ? 'trocanter-menor' : av.discrepanciaCentroMm !== undefined ? 'centro-cabeca' : undefined
  if (temLinha && (op.offsetAcetabularReferencia === 'ponto-inferior'))
    alertas.push('Offset acetabular medido do ponto inferior da lágrima; Mahmood (2016) usa a perpendicular pela borda medial. Marque a borda medial para a medida do artigo.')

  // As tabelas não fornecem todas as cotas da reconstrução. Nunca atribuir resultados genéricos ao produto.
  if (plano.catalogoAtq) return av

  // ----------------------------------------------------------- cúpula
  if (plano.cupula) {
    const pc = plano.cupula
    const mod = cupula(pc.modelo)
    const t = mod.tamanhos.find((x) => x.rotulo === pc.tamanho)
    if (!t) throw new Error(`Tamanho de cúpula ${pc.tamanho} fora do catálogo`)
    const cupAv: NonNullable<Avaliacao['cupula']> = {
      centro: pc.centro,
      diametroMm: t.diametroExternoMm,
      inclinacaoGraus: pc.inclinacao,
      cabecaCompativel: plano.haste ? t.cabecasCompativeisMm.includes(plano.haste.cabecaMm) : true,
    }
    if (op.centro && temLinha) {
      cupAv.medializacaoMm = -ponto(sub(pc.centro, op.centro), lateral(lado)) * k
      cupAv.superiorizacaoMm = -(abaixo(pc.centro) - abaixo(op.centro))
    }
    if (temLinha) {
      const medial = lado === 'D' ? marcos.lagrimaMedialD : marcos.lagrimaMedialE
      cupAv.alturaCentroMm = -abaixo(pc.centro)
      cupAv.distanciaLagrimaMm = ponto(sub(pc.centro, medial ?? lagrima(lado)!), lateral(lado)) * k
    }
    const borda = marcos[lado].bordaLateralAcetabulo
    if (borda && temLinha) {
      // Estimativa 2D grosseira: fração da largura horizontal projetada da
      // cúpula que fica medial à borda lateral do teto.
      const r = t.diametroExternoMm / 2 / k
      const xBorda = ponto(sub(borda, pc.centro), lateral(lado)) // px, + = lateral
      cupAv.coberturaLateralPct = Math.max(0, Math.min(100, ((xBorda + r) / (2 * r)) * 100))
    }
    if (pc.inclinacao < 30 || pc.inclinacao > 50)
      alertas.push('Inclinação radiográfica fora de 30–50°: avalie (faixa de referência, não garantia de estabilidade).')
    if (!cupAv.cabecaCompativel) alertas.push('Cabeça escolhida incompatível com o tamanho da cúpula no catálogo.')
    av.cupula = cupAv
  }

  // ----------------------------------------------------------- haste e redução
  if (plano.haste) {
    const ph = plano.haste
    const { modelo, t } = tamanhoHaste(ph)
    const M = matrizHaste(ph, lado, cal)
    const hLocal = centroCabecaLocal(ph)
    const hImg = aplicar(M, hLocal)
    const corteA = aplicar(M, esc(modelo.direcaoCorte, -28)) // lateral-proximal (sela)
    const corteB = aplicar(M, esc(modelo.direcaoCorte, Math.hypot(t.calcar.x, t.calcar.y) + 8)) // passa do calcar
    const calcar = aplicar(M, t.calcar)
    const hAv: NonNullable<Avaliacao['haste']> = { matriz: M, centroCabeca: hImg, corte: { a: corteA, b: corteB }, calcar }
    const mo = marcos[lado]
    if (mo.trocanterMenor && mo.eixoProximal && mo.eixoDistal && retaValida(mo.eixoProximal, mo.eixoDistal)) {
      const d = unit(sub(mo.eixoDistal, mo.eixoProximal))
      // distância do calcar (ponto medial do corte) ao trocânter menor ao longo do eixo femoral
      hAv.distanciaCorteTrocanterMm = ponto(sub(mo.trocanterMenor, calcar), d) * k
      // alerta claro (revisão do PC, 14/12): corte rente ao trocânter menor; 2 mm é limite do app, sem fonte
      if (calibrada(cal) && hAv.distanciaCorteTrocanterMm <= 2)
        alertas.push(`Corte do colo a ${Math.max(0, hAv.distanciaCorteTrocanterMm).toFixed(0)} mm do trocânter menor (2 mm ou menos): confira a profundidade da haste e o nível do corte.`)
    }
    if (mo.eixoProximal && mo.eixoDistal && retaValida(mo.eixoProximal, mo.eixoDistal)) {
      const dFem = unit(sub(mo.eixoDistal, mo.eixoProximal))
      const dHaste = eixoHaste(ph)
      const ang = anguloEntre(dFem, dHaste)
      // varo: a ponta da haste vai para lateral (o eixo distal aponta lateral)
      const lat = temLinha ? lateral(lado) : vec(-sinalMedial(lado), 0)
      hAv.alinhamentoGraus = ponto(sub(dHaste, dFem), lat) >= 0 ? ang : -ang
      if (Math.abs(ang) > 3) alertas.push(`Haste ${hAv.alinhamentoGraus > 0 ? 'em varo' : 'em valgo'} de ${Math.abs(ang).toFixed(1)}° em relação ao eixo femoral.`)
    }
    av.haste = hAv

    // Redução virtual: o fêmur inteiro (com a haste) translada até que o
    // centro da cabeça protética coincida com o centro da cúpula. Hipótese
    // explícita: sem rotação do fêmur no plano (mesma adução/abdução).
    const alvo = plano.cupula?.centro ?? op.centro
    if (alvo && temLinha && mo.eixoProximal && mo.eixoDistal && retaValida(mo.eixoProximal, mo.eixoDistal)) {
      const T = sub(alvo, hImg) // px
      const delta = ponto(T, vec(-dirLinha.y, dirLinha.x)) * k // componente "para baixo" = alonga
      const offFem = mo.eixoProximal && mo.eixoDistal && retaValida(mo.eixoProximal, mo.eixoDistal) ? Math.abs(distanciaComSinal(hImg, mo.eixoProximal, mo.eixoDistal)) * k : NaN
      const offAce = ponto(sub(alvo, lagrima(lado)!), lateral(lado)) * k
      const red: NonNullable<Avaliacao['reducao']> = {
        translacaoMm: esc(T, k),
        deltaComprimentoMm: delta,
        offsetFemoralMm: offFem,
        offsetAcetabularMm: offAce,
        offsetGlobalMm: offFem + offAce,
      }
      if (av.discrepanciaPreMm !== undefined) red.discrepanciaResidualMm = av.discrepanciaPreMm + delta
      if (op.offsetGlobalMm !== undefined) red.deltaOffsetGlobalMm = red.offsetGlobalMm - op.offsetGlobalMm
      if (ct.offsetGlobalMm !== undefined) red.deltaOffsetGlobalVsContralateralMm = red.offsetGlobalMm - ct.offsetGlobalMm
      av.reducao = red
      if (red.discrepanciaResidualMm !== undefined && Math.abs(red.discrepanciaResidualMm) > 5)
        alertas.push(`Discrepância residual estimada de ${red.discrepanciaResidualMm.toFixed(1)} mm.`)
    }
  }
  if (!av.calibrada) alertas.unshift('IMAGEM SEM CALIBRAÇÃO: valores em pixels, apenas para estudo.')
  return av
}

// ------------------------------------------------------------------ operações de planejamento

/**
 * Posiciona a haste no eixo femoral, na profundidade em que o centro da
 * cabeça protética fica na mesma altura (ao longo do eixo) do centro nativo.
 * É a regra clássica do templating: restaurar o centro de rotação.
 */
export function sugerirHaste(plano: Plano, base: Omit<PoseHaste, 'origem' | 'angulo'>): PoseHaste {
  const m = plano.marcos[plano.lado]
  const c = centroCabeca(m)
  if (!c || !m.eixoProximal || !m.eixoDistal) throw new Error('Marque cabeça e eixo femoral antes de posicionar a haste')
  if (!retaValida(m.eixoProximal, m.eixoDistal)) throw new Error('Marque dois pontos distintos e válidos no eixo femoral')
  if (!Number.isFinite(plano.calibracao.mmPorPx) || plano.calibracao.mmPorPx <= 0) throw new Error('Escala inválida: refaça a calibração')
  const d = unit(sub(m.eixoDistal, m.eixoProximal))
  const angulo = graus(Math.atan2(-d.x, d.y))
  const provisoria: PoseHaste = { ...base, origem: m.eixoProximal, angulo }
  const M = matrizHaste(provisoria, plano.lado, plano.calibracao)
  const hImg = aplicar(M, centroCabecaLocal(provisoria))
  // Desliza a origem ao longo do eixo femoral até que o centro protético
  // fique na mesma ALTURA do centro nativo, medida na perpendicular à linha
  // interlágrimas (é essa altura que define o comprimento do membro).
  const { LD, LE } = lagrimas(plano.marcos)
  if (LD && LE && !retaValida(LD, LE)) throw new Error('Lágrimas coincidentes: corrija a linha interlágrimas')
  const baixo = LD && LE ? (() => { const u = unit(sub(LE, LD)); return vec(-u.y, u.x) })() : d
  const projecao = ponto(d, baixo)
  if (Math.abs(projecao) < 1e-6) throw new Error('Eixo femoral paralelo à linha interlágrimas: confira as referências antes de posicionar a haste')
  const s = ponto(sub(c.centro, hImg), baixo) / projecao
  return { ...provisoria, origem: soma(m.eixoProximal, esc(d, s)) }
}

/** Cúpula sugerida: no centro nativo, menor tamanho ≥ diâmetro da cabeça + 4 mm, 40°. */
export function sugerirCupula(plano: Plano, modelo = 'edu-cupula-hemisferica'): PoseCupula {
  const c = centroCabeca(plano.marcos[plano.lado])
  if (!c) throw new Error('Marque a cabeça femoral antes de posicionar a cúpula')
  const diam = 2 * c.raio * plano.calibracao.mmPorPx
  const mod = cupula(modelo)
  const t = mod.tamanhos.find((x) => x.diametroExternoMm >= diam + 4) ?? mod.tamanhos[mod.tamanhos.length - 1]
  return { modelo, tamanho: t.rotulo, centro: c.centro, inclinacao: 40 }
}

/**
 * Troca o tamanho da haste mantendo a âncora escolhida:
 *  - 'corte': mantém origem (nível de osteotomia) e eixo — o centro da cabeça muda;
 *  - 'cabeca': mantém o centro da cabeça protética (desliza a haste no eixo).
 */
export function trocarTamanhoHaste(plano: Plano, novo: string, ancora: 'corte' | 'cabeca' = 'corte'): PoseHaste {
  const p = plano.haste
  if (!p) throw new Error('Sem haste')
  const modelo = haste(p.modelo)
  if (!modelo.tamanhos.some((t) => t.rotulo === novo)) throw new Error(`Tamanho ${novo} não existe no catálogo`)
  const nova: PoseHaste = { ...p, tamanho: novo }
  if (ancora === 'corte') return nova
  const antes = aplicar(matrizHaste(p, plano.lado, plano.calibracao), centroCabecaLocal(p))
  const depois = aplicar(matrizHaste(nova, plano.lado, plano.calibracao), centroCabecaLocal(nova))
  const d = eixoHaste(p)
  const s = ponto(sub(antes, depois), d)
  return { ...nova, origem: soma(p.origem, esc(d, s)) }
}

/** Pontos do contorno da haste em px da imagem (para desenho e testes). */
export function contornoHasteImg(plano: Plano): Vec[] {
  if (!plano.haste) return []
  const { t } = tamanhoHaste(plano.haste)
  const M = matrizHaste(plano.haste, plano.lado, plano.calibracao)
  return t.contorno.map((p) => aplicar(M, p))
}

/** Bordas da abertura da cúpula (px): a linha da face, para desenho e medida da inclinação. */
export function faceCupula(plano: Plano): { a: Vec; b: Vec; normal: Vec } | undefined {
  const pc = plano.cupula
  if (!pc) return undefined
  const t = cupula(pc.modelo).tamanhos.find((x) => x.rotulo === pc.tamanho)!
  const r = t.diametroExternoMm / 2 / plano.calibracao.mmPorPx
  const { LD, LE } = lagrimas(plano.marcos)
  const base = LD && LE ? Math.atan2(LE.y - LD.y, LE.x - LD.x) : 0
  const s = -sinalMedial(plano.lado) // sinal do lateral em x
  const a = radianos(pc.inclinacao)
  // normal da abertura aponta lateral-inferior; face gira com a pelve (base)
  const normal = rotVec({ x: s * Math.sin(a), y: Math.cos(a) }, base)
  const face = { x: -normal.y, y: normal.x }
  return { a: soma(pc.centro, esc(face, r)), b: soma(pc.centro, esc(face, -r)), normal }
}

function rotVec(v: Vec, rad: number): Vec {
  return aplicar(rotacao(rad), v)
}

/** Inclinação medida a partir da face desenhada (verificação cruzada nos testes). */
export function inclinacaoMedida(plano: Plano): number | undefined {
  const f = faceCupula(plano)
  const { LD, LE } = lagrimas(plano.marcos)
  if (!f || !LD || !LE) return undefined
  return anguloEntreRetas(sub(f.b, f.a), sub(LE, LD))
}

/**
 * Anteversão radiográfica pela elipse da abertura da cúpula (AP pélvica).
 * Lewinnek (1978): AV = arcsen(eixo menor / eixo maior).
 * Widmer (2004): AV ≈ 48,05 · (S/TL) − 0,3, onde S = eixo menor projetado da abertura e
 * TL = seção total da cúpula ao longo do eixo curto, INCLUINDO a calota (Liaw 2009, Eq. 1):
 * para cúpula hemisférica de diâmetro D, TL = (D + S)/2. Faixa linear original: AV 10–30°.
 * Coeficiente: Liaw escreve 48,5 (p. 469) e 48,05 (p. 470); diferença ≤ 0,3° na faixa útil.
 * Ambos supõem feixe centrado na cúpula e pelve sem rotação/inclinação;
 * não distinguem anteversão de retroversão numa única AP.
 */
export function anteversaoLewinnek(eixoMenor: number, eixoMaior: number): number {
  if (eixoMaior <= 0 || eixoMenor < 0 || eixoMenor > eixoMaior) throw new Error('Elipse inválida')
  return graus(Math.asin(eixoMenor / eixoMaior))
}
export function anteversaoWidmer(eixoMenor: number, comprimentoTotal: number): number {
  return 48.05 * (eixoMenor / comprimentoTotal) - 0.3
}
/** Widmer a partir do diâmetro da cúpula (eixo maior D) e do eixo menor S: TL = (D + S)/2. */
export function anteversaoWidmerPorDiametro(eixoMenor: number, diametro: number): number {
  if (diametro <= 0 || eixoMenor < 0 || eixoMenor > diametro) throw new Error('Elipse inválida')
  return anteversaoWidmer(eixoMenor, (diametro + eixoMenor) / 2)
}

/** Interseção auxiliar exposta para os testes de osteotomia. */
export const _intersecao = intersecao
export const _dist = dist

/**
 * Quanto do implante desenhado passa das bordas da radiografia (w × h px). Não muda o implante:
 * só mede, para avisar que esse trecho está fora da imagem e não pode ser avaliado.
 */
export type Borda = 'superior' | 'inferior' | 'esquerda' | 'direita'
export interface ForaDaImagem { peca: 'haste' | 'cúpula'; bordas: Borda[]; mm: number; px: number; pontos: Vec[] }

const excesso = (xs: number[], ys: number[], w: number, h: number) => {
  const e: [Borda, number][] = [['superior', -Math.min(...ys)], ['inferior', Math.max(...ys) - h], ['esquerda', -Math.min(...xs)], ['direita', Math.max(...xs) - w]]
  const fora = e.filter(([, v]) => v > 0.5)
  return { bordas: fora.map(([b]) => b), px: fora.reduce((m, [, v]) => Math.max(m, v), 0) }
}

export function implanteForaDaImagem(plano: Plano, w: number, h: number): ForaDaImagem[] {
  const r: ForaDaImagem[] = []
  if (plano.catalogoAtq) return r
  const k = plano.calibracao.mmPorPx
  const c = contornoHasteImg(plano)
  if (c.length) { const e = excesso(c.map((p) => p.x), c.map((p) => p.y), w, h); if (e.bordas.length) r.push({ peca: 'haste', ...e, mm: e.px * k, pontos: c }) }
  const pc = plano.cupula
  if (pc) {
    const t = cupula(pc.modelo).tamanhos.find((x) => x.rotulo === pc.tamanho)
    if (t) {
      const raio = t.diametroExternoMm / 2 / k
      const e = excesso([pc.centro.x - raio, pc.centro.x + raio], [pc.centro.y - raio, pc.centro.y + raio], w, h)
      if (e.bordas.length) r.push({ peca: 'cúpula', ...e, mm: e.px * k, pontos: [{ x: pc.centro.x - raio, y: pc.centro.y - raio }, { x: pc.centro.x + raio, y: pc.centro.y + raio }] })
    }
  }
  return r
}

const NOME_BORDA: Record<Borda, string> = { superior: 'de cima', inferior: 'de baixo', esquerda: 'esquerda', direita: 'direita' }
export function textoForaDaImagem(f: ForaDaImagem, unidade = 'mm'): string {
  const quanto = unidade === 'mm' ? `cerca de ${f.mm.toFixed(0)} mm` : `cerca de ${f.px.toFixed(0)} px`
  const bordas = f.bordas.map((b) => NOME_BORDA[b]).join(' e ')
  const peca = f.peca === 'haste' ? 'A haste' : 'A cúpula'
  return `${peca} passa ${quanto} da borda ${bordas} da radiografia: esse trecho está fora da imagem e não pode ser avaliado. O implante não foi recortado, movido nem redimensionado.`
}

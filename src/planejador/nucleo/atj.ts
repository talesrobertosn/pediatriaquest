/**
 * Planejamento 2D coronal de ATJ (artroplastia total de joelho) em AP panorâmica.
 *
 * O planejador posiciona duas linhas de corte:
 *  - corte femoral distal, definido pelo ângulo do componente em relação ao
 *    eixo mecânico do fêmur (mLDFA do componente, medido como o mLDFA nativo:
 *    ângulo LATERAL) e pela espessura do componente distal;
 *  - corte tibial, pelo mMPTA do componente (ângulo MEDIAL) e pela espessura
 *    tibial (base + inserto).
 * Calcula a ressecção em mm em cada côndilo e em cada planalto (do ponto mais
 * distal/proximal da superfície até a linha de corte, perpendicular a ela) e o
 * HKA previsto, ASSUMINDO JLCA pós-operatório = 0 (espaços retangulares).
 *
 * Limites declarados:
 *  - não infere tensão ligamentar, estabilidade nem necessidade de liberação de
 *    partes moles (radiografia estática não mostra isso);
 *  - espessuras dos componentes são parâmetros genéricos educacionais;
 *  - desgaste de cartilagem no compartimento gasto é parâmetro do usuário (o
 *    alinhamento cinemático compensa ~2 mm na técnica descrita por Howell; [CONFERIR]
 *    com a nota 12 antes de exibir como referência);
 *  - plano sagital (slope, flexão do componente) e rotação ficam fora deste 2D.
 */
import { anguloEntre, cruz, dist, esc, girar, ponto, radianos, soma, sub, unit, type Vec } from './geometria'
import { avaliarAlinhamento, direcaoMedial, type MarcosMembro } from './membro'

export type Filosofia =
  | 'mecanico'          // cortes perpendiculares aos eixos mecânicos: mLDFA = mMPTA = 90
  | 'anatomico'         // linha articular 3° de varo em relação ao eixo do membro (Hungerford): mLDFA 87, mMPTA 87 → HKA 180
  | 'cinematico'        // reproduz as linhas articulares nativas (pré-artrose) de cada osso
  | 'cinematico-restrito' // cinemático limitado: cada osso ±5° e HKA final ±3° (Vendittoli et al., 2021, fig. 6)

/** Vendittoli et al. (2021), figura 6. Valores do protocolo, não da anatomia normal. */
export const LIMITES_RKA = { osso: 5, membro: 3, ajusteFemoralVaro: 2 } as const

export interface ParametrosATJ {
  filosofia: Filosofia
  espessuraFemoralDistalMm: number
  espessuraTibialMm: number
  /** Desgaste a compensar no lado gasto (mm), por superfície; cinemático. */
  desgasteFemurMedialMm?: number
  desgasteFemurLateralMm?: number
  desgasteTibiaMedialMm?: number
  desgasteTibiaLateralMm?: number
  /** Ângulos manuais (sobrescrevem a filosofia). */
  mLDFAComponente?: number
  mMPTAComponente?: number
  limiteOssoGraus?: number
  limiteHkaGraus?: number
}

export interface Corte {
  /** Dois pontos da linha de corte na imagem (px). */
  a: Vec
  b: Vec
  anguloComponente: number
  ressecaoMedialMm: number
  ressecaoLateralMm: number
}

export interface PlanoATJ {
  femur: Corte
  tibia: Corte
  hkaPrevisto: number
  desvioHkaPrevisto: number
  /** Linha articular pós-operatória em relação ao eixo mecânico do membro (graus a partir do perpendicular; + = medial mais baixo). */
  alertas: string[]
  filosofiaAplicada: Filosofia
  restricaoAplicada: boolean
}

/** Direção da linha de corte que faz `angLateral` graus com o eixo (ponto proximal → distal). */
function direcaoCorte(eixoParaProximal: Vec, medial: Vec, angParaLateral: number, lado: 'lateral' | 'medial'): Vec {
  // candidatos: girar o eixo ±ang; escolhe o que aponta para o lado pedido
  const c1 = girar(eixoParaProximal, radianos(angParaLateral))
  const c2 = girar(eixoParaProximal, radianos(-angParaLateral))
  const querMedial = lado === 'medial'
  const score = (c: Vec) => ponto(c, medial) * (querMedial ? 1 : -1)
  return unit(score(c1) > score(c2) ? c1 : c2)
}

/**
 * Coloca a linha de corte de direção `dir` de modo que a superfície MAIS
 * saliente (a que fica mais longe no sentido `paraOsso`) seja ressecada pela
 * espessura do componente (menos o desgaste já perdido naquele lado).
 */
function posicionarCorte(dir: Vec, paraOsso: Vec, pm: Vec, pl: Vec, espessura: number, desgasteM: number, desgasteL: number, mmPorPx: number): { a: Vec; resM: number; resL: number } {
  // normal à linha apontando para dentro do osso
  let n = { x: -dir.y, y: dir.x }
  if (ponto(n, paraOsso) < 0) n = esc(n, -1)
  // profundidade de cada superfície (quanto mais negativa, mais saliente para fora)
  const hM = ponto(pm, n), hL = ponto(pl, n)
  // superfície de referência: a que, somada ao desgaste, fica mais saliente (cartilagem reconstruída)
  const refM = hM - desgasteM / mmPorPx
  const refL = hL - desgasteL / mmPorPx
  const ref = Math.min(refM, refL)
  const nivel = ref + espessura / mmPorPx
  const a = soma(pm, esc(n, nivel - hM))
  return { a, resM: (nivel - hM) * mmPorPx, resL: (nivel - hL) * mmPorPx }
}

export function planejarATJ(m: MarcosMembro, p: ParametrosATJ, mmPorPx: number): PlanoATJ {
  const nativo = avaliarAlinhamento(m, mmPorPx)
  const medial = direcaoMedial(m)
  const alertas: string[] = []
  let ldfa: number, mpta: number
  let restricao = false
  switch (p.filosofia) {
    case 'mecanico': ldfa = 90; mpta = 90; break
    case 'anatomico': ldfa = 87; mpta = 87; break
    case 'cinematico': ldfa = nativo.mLDFA; mpta = nativo.mMPTA; break
    case 'cinematico-restrito': {
      const lo = p.limiteOssoGraus ?? LIMITES_RKA.osso
      const lh = p.limiteHkaGraus ?? LIMITES_RKA.membro
      ldfa = Math.max(90 - lo, Math.min(90 + lo, nativo.mLDFA))
      mpta = Math.max(90 - lo, Math.min(90 + lo, nativo.mMPTA))
      // Vendittoli, fig. 6. Com os dois ossos dentro da faixa, preservar
      // o fêmur. No varo que excedia o limite ósseo tibial, após limitar
      // a tíbia, ajustar o fêmur em até 2° e só então o restante na tíbia.
      if (nativo.mMPTA < 90 - lo - 1e-9 && ldfa - mpta > lh) {
        ldfa -= Math.min(LIMITES_RKA.ajusteFemoralVaro, ldfa - mpta - lh)
      }
      mpta = Math.max(ldfa - lh, Math.min(ldfa + lh, mpta))
      restricao = ldfa !== nativo.mLDFA || mpta !== nativo.mMPTA
      break
    }
  }
  if (p.mLDFAComponente !== undefined) ldfa = p.mLDFAComponente
  if (p.mMPTAComponente !== undefined) mpta = p.mMPTAComponente

  const kt = m.joelhoTibia ?? m.joelhoFemur
  const eixoF = unit(sub(m.quadril, m.joelhoFemur))
  const eixoT = unit(sub(m.tornozelo, kt))
  const dirF = direcaoCorte(eixoF, medial, ldfa, 'lateral')
  const dirT = direcaoCorte(eixoT, medial, mpta, 'medial')

  const f = posicionarCorte(dirF, eixoF, m.condiloMedial, m.condiloLateral, p.espessuraFemoralDistalMm, p.desgasteFemurMedialMm ?? 0, p.desgasteFemurLateralMm ?? 0, mmPorPx)
  const t = posicionarCorte(dirT, eixoT, m.planaltoMedial, m.planaltoLateral, p.espessuraTibialMm, p.desgasteTibiaMedialMm ?? 0, p.desgasteTibiaLateralMm ?? 0, mmPorPx)

  const larg = dist(m.condiloMedial, m.condiloLateral)
  const corte = (a: Vec, d: Vec, ang: number, rM: number, rL: number): Corte => ({
    a: soma(a, esc(d, -larg * 0.2)), b: soma(a, esc(d, larg * 1.2)) as Vec, anguloComponente: ang, ressecaoMedialMm: rM, ressecaoLateralMm: rL,
  })
  // orienta a linha de medial para lateral partindo do ponto de nível do côndilo medial
  const lateralF = ponto(dirF, medial) < 0 ? dirF : esc(dirF, -1)
  const lateralT = ponto(dirT, medial) < 0 ? dirT : esc(dirT, -1)

  // checagens: ângulos realmente obtidos (a direção escolhida pode ser conferida)
  const angF = anguloEntre(eixoF, lateralF)
  const angT = anguloEntre(eixoT, esc(lateralT, -1))
  const desvio = angT - angF // aHKA do componente com JLCA 0
  for (const [nome, r] of [['côndilo medial', f.resM], ['côndilo lateral', f.resL], ['planalto medial', t.resM], ['planalto lateral', t.resL]] as const) {
    if (r < 0) alertas.push(`Ressecção negativa no ${nome} (${r.toFixed(1)} mm): o componente ficaria além do osso; reveja o ângulo ou a espessura.`)
  }
  if (Math.abs(f.resM - f.resL) > 6 || Math.abs(t.resM - t.resL) > 6) alertas.push('Ressecções muito assimétricas: confira os marcos e o desgaste informado. [limiar educacional sem fonte]')
  alertas.push('O equilíbrio de partes moles e a estabilidade não são avaliados em radiografia estática; o HKA previsto supõe espaços retangulares (JLCA = 0).')
  void cruz
  return {
    femur: corte(f.a, lateralF, angF, f.resM, f.resL),
    tibia: corte(t.a, lateralT, angT, t.resM, t.resL),
    hkaPrevisto: 180 + desvio,
    desvioHkaPrevisto: desvio,
    alertas,
    filosofiaAplicada: p.filosofia,
    restricaoAplicada: restricao,
  }
}

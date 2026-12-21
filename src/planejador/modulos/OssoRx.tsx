import { dist, esc, ponto, soma, sub, unit, vec, type Vec } from '../nucleo/geometria'
/**
 * Aparência radiográfica dos ossos SINTÉTICOS dos módulos didáticos (só exibição: nada aqui entra em
 * cálculo). Um filtro SVG monta, dentro da silhueta: medular acinzentada, trabeculado fino orientado ao
 * longo do eixo e cortical mais densa na borda, como numa radiografia. A espessura da cortical e o grão
 * do trabeculado vêm em milímetros e são convertidos pela escala da cena, para o desenho não mudar de
 * caráter quando a escala muda. O rótulo "simulação" continua obrigatório na tela que usa o desenho.
 */
export function DefsOssoRx({ id, pxPorMm, corticalMm = 1.6 }: { id: string; pxPorMm: number; corticalMm?: number }) {
  const r = Math.max(1, corticalMm * pxPorMm)
  const fx = 0.28 / pxPorMm // grão transversal ~3,5 mm
  const fy = 0.07 / pxPorMm // traves longitudinais ~14 mm
  return (
    <defs>
      <filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
        {/* medular: cinza médio, opaco o bastante para o fundo escuro parecer partes moles */}
        <feFlood floodColor="#8e928c" floodOpacity="0.42" result="tom" />
        <feComposite in="tom" in2="SourceAlpha" operator="in" result="base" />
        {/* trabeculado: ruído alongado no eixo vertical, recortado pela silhueta */}
        <feTurbulence type="fractalNoise" baseFrequency={`${fx} ${fy}`} numOctaves={3} seed={7} result="ruido" />
        <feColorMatrix in="ruido" type="matrix" values="0 0 0 0 0.93  0 0 0 0 0.94  0 0 0 0 0.91  0.9 0 0 0 -0.32" result="traves" />
        <feComposite in="traves" in2="SourceAlpha" operator="in" result="trabeculado" />
        {/* cortical: anel interno da silhueta (silhueta menos a silhueta erodida), levemente difuso */}
        <feMorphology in="SourceAlpha" operator="erode" radius={r} result="miolo" />
        <feComposite in="SourceAlpha" in2="miolo" operator="out" result="anel" />
        <feGaussianBlur in="anel" stdDeviation={Math.max(0.5, r * 0.25)} result="anelSuave" />
        <feFlood floodColor="#eef0ea" floodOpacity="0.8" />
        <feComposite in2="anelSuave" operator="in" result="cortical" />
        <feMerge>
          <feMergeNode in="base" />
          <feMergeNode in="trabeculado" />
          <feMergeNode in="cortical" />
        </feMerge>
      </filter>
      {/* halo de partes moles: a mesma silhueta, muito difusa e tênue, atrás do osso */}
      <filter id={`${id}-moles`} x="-30%" y="-10%" width="160%" height="120%">
        <feMorphology in="SourceAlpha" operator="dilate" radius={6 * pxPorMm} result="largo" />
        <feGaussianBlur in="largo" stdDeviation={5 * pxPorMm} result="difuso" />
        <feFlood floodColor="#6f746f" floodOpacity="0.22" />
        <feComposite in2="difuso" operator="in" />
      </filter>
    </defs>
  )
}


/** Caminho fechado suave (Catmull-Rom convertido em Bézier cúbica) pelos pontos dados. */
export function caminhoSuave(p: Vec[], tensao = 0.5): string {
  const n = p.length
  if (n < 3) return ''
  const f = (x: number) => x.toFixed(2)
  let d = `M${f(p[0].x)},${f(p[0].y)}`
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n]
    const c1 = soma(p1, esc(sub(p2, p0), tensao / 3)), c2 = soma(p2, esc(sub(p3, p1), -tensao / 3))
    d += ` C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(p2.x)},${f(p2.y)}`
  }
  return d + 'Z'
}

/**
 * Referencial local de um osso: origem em `a`, eixo u de `a` para `b`, eixo lateral escolhido pelo
 * sentido medial→lateral dado. P(t, off) = a + u·t·L + lateral·off (off em unidades da cena).
 */
function referencial(a: Vec, b: Vec, medial: Vec, lateral: Vec) {
  const u = unit(sub(b, a)), L = dist(a, b)
  let n = vec(u.y, -u.x)
  if (ponto(sub(lateral, medial), n) < 0) n = vec(-n.x, -n.y)
  return (t: number, off: number) => soma(soma(a, esc(u, t * L)), esc(n, off))
}

export interface MarcosSilhueta {
  quadril: Vec; joelhoFemur: Vec; joelhoTibia?: Vec; tornozelo: Vec
  condiloMedial: Vec; condiloLateral: Vec; planaltoMedial: Vec; planaltoLateral: Vec
}

/**
 * Silhuetas anatômicas esquemáticas do membro inferior em AP (1 unidade = 1 mm), apoiadas nos marcos:
 * fêmur com colo e trocânteres, côndilos nos pontos marcados; tíbia com eminência, planalto nos pontos
 * marcados e maléolo medial; fíbula lateral. Só desenho: nenhuma medida usa estas formas.
 */
export function silhuetasMembro(m: MarcosSilhueta) {
  const kt = m.joelhoTibia ?? m.joelhoFemur
  const F = referencial(m.quadril, m.joelhoFemur, m.condiloMedial, m.condiloLateral)
  const femur = [
    F(-0.035, 10), F(-0.02, 38), F(-0.04, 56), F(0.02, 64), F(0.08, 60), F(0.15, 52), F(0.5, 36), F(0.83, 28),
    F(0.93, 40), F(0.975, 38), m.condiloLateral, F(0.99, 12), F(0.972, 0), F(0.99, -12), m.condiloMedial,
    F(0.97, -42), F(0.92, -40), F(0.84, -13), F(0.5, 9), F(0.17, 22), F(0.135, 12), F(0.11, 18), F(0.05, 12), F(0.03, -4),
  ]
  const T = referencial(kt, m.tornozelo, m.planaltoMedial, m.planaltoLateral)
  const tibia = [
    m.planaltoMedial, T(-0.006, -14), T(-0.032, -4), T(-0.03, 5), T(-0.006, 15), m.planaltoLateral,
    T(0.025, 37), T(0.07, 32), T(0.15, 19), T(0.32, 13), T(0.7, 12), T(0.88, 15), T(0.97, 20), T(1.0, 18),
    T(1.003, 0), T(1.0, -14), T(1.065, -17), T(1.07, -22), T(1.03, -25), T(0.95, -20), T(0.85, -14), T(0.5, -11),
    T(0.25, -12), T(0.12, -24), T(0.04, -36),
  ]
  const fibula = [
    T(0.04, 38), T(0.045, 47), T(0.1, 44), T(0.16, 39), T(0.6, 33), T(0.9, 31), T(1.0, 34), T(1.085, 30),
    T(1.08, 22), T(1.0, 22), T(0.9, 24), T(0.6, 27), T(0.16, 32), T(0.1, 31),
  ]
  return { femur: caminhoSuave(femur), tibia: caminhoSuave(tibia), fibula: caminhoSuave(fibula) }
}

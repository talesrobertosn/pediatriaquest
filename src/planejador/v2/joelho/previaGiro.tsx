import { useId } from 'react'
/**
 * Prévia do giro de uma osteotomia sobre a radiografia (só desenho): o fragmento distal (tíbia e fíbula abaixo do
 * corte) gira em torno da dobradiça/ACA; a régua, as partes moles e o resto do membro ficam parados. Usada pela
 * osteotomia pela linha de carga (joelho/Osteotomia.tsx) e pelo CORA (fraturas/cora.tsx). O ângulo vem do núcleo.
 */
import type { ReactNode } from 'react'
import { dist, esc, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { girarEmTorno } from '../../nucleo/osteotomia'
import type { MarcosMembro } from '../../nucleo/membro'

/**
 * Máscara do fragmento que gira (só desenho): a tíbia e a fíbula abaixo do corte, com folga de poucos mm,
 * do corte até o tornozelo, afinando na diáfise (as duas juntas ocupam ~2/3 da largura do planalto) e alargando
 * de novo nos maléolos. A régua, as partes moles e o outro membro ficam parados. Proporções de desenho, sem fonte.
 */
export function mascaraDoFragmento(m: MarcosMembro, entrada: Vec, dobradica: Vec): Vec[] {
  const w = dist(m.planaltoMedial, m.planaltoLateral)
  const med = unit(sub(m.planaltoMedial, m.planaltoLateral))
  const joelho = m.joelhoTibia ?? m.joelhoFemur
  const desce = unit(sub(m.tornozelo, joelho)), L = dist(joelho, m.tornozelo)
  let medT = vec(-desce.y, desce.x)
  if (medT.x * med.x + medT.y * med.y < 0) medT = esc(medT, -1)
  const corte = unit(sub(entrada, dobradica))
  const entradaFora = soma(entrada, esc(corte, 0.04 * w))
  const latTopo = soma(dobradica, esc(med, -(0.2 * w)))
  // perfil ao longo da perna: [fração do joelho ao tornozelo, meia largura medial, meia largura lateral] em w
  const perfil: [number, number, number][] = [[0.22, 0.36, 0.46], [0.45, 0.24, 0.42], [0.75, 0.26, 0.4], [1.04, 0.42, 0.46]]
  const pt = (f: number, s: number) => soma(soma(joelho, esc(desce, f * L)), esc(medT, s * w))
  const lateral = perfil.map(([f, , l]) => pt(f, -l)), medial = perfil.map(([f, mm]) => pt(f, mm)).reverse()
  return [entradaFora, dobradica, latTopo, ...lateral, ...medial]
}

/**
 * As camadas da prévia, desenhadas por cima da radiografia: a cunha aberta (escura, junto do osso), a parte fixa de
 * novo por cima e o fragmento distal girado `rot` graus (convenção de girarEmTorno) em torno de `centro`.
 */
export function PreviaGiro({ id: prefixo, img, largura: W, altura: H, contorno, entrada, centro, rot, larguraPlanalto, apagarOriginal = 0 }: {
  id: string; img: ReactNode; largura: number; altura: number; contorno: Vec[]; entrada: Vec; centro: Vec; rot: number; larguraPlanalto: number
  /** 0 a 1: quanto escurecer o fragmento na posição antiga (num giro grande, evita ver duas tíbias cruzadas) */
  apagarOriginal?: number
}) {
  // Visor e lupa exibem simultaneamente a mesma prévia, cada um com suas próprias máscaras.
  const id = prefixo + useId().replace(/:/g, '')
  const pts = contorno.map((p) => `${p.x},${p.y}`).join(' ')
  return <>
    <defs>
      {/* bordas suaves: a emenda entre o que gira e o que fica parado some nas partes moles */}
      <filter id={`cunha-${id}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={0.006 * larguraPlanalto} /></filter>
      <filter id={`suave-${id}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={0.012 * larguraPlanalto} /></filter>
      <mask id={`fixo-${id}`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
        <rect width={W} height={H} fill="#fff" /><polygon points={pts} fill="#000" filter={`url(#suave-${id})`} />
      </mask>
      <mask id={`dist-${id}`} maskUnits="userSpaceOnUse" x={-W} y={-H} width={3 * W} height={3 * H}>
        <polygon points={pts} fill="#fff" filter={`url(#suave-${id})`} />
      </mask>
    </defs>
    {/* (rodada 11) o espaço aberto escuro fica só na cunha, junto da tíbia, com degradê curto */}
    <polygon points={[entrada, centro, girarEmTorno(entrada, centro, rot)].map((q) => `${q.x},${q.y}`).join(' ')} fill="#30363a" opacity={0.92} filter={`url(#cunha-${id})`} />
    <g mask={`url(#fixo-${id})`}>{img}</g>
    {apagarOriginal > 0 && <polygon points={pts} fill="#141719" opacity={apagarOriginal} filter={`url(#suave-${id})`} />}
    <g transform={`rotate(${rot} ${centro.x} ${centro.y})`}><g mask={`url(#dist-${id})`}>{img}</g></g>
  </>
}

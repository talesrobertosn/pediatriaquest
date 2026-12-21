import type { Vec } from '../../nucleo/geometria'

export const fonteFibula = 'Medartis, catálogo APTUS, p. 132 e técnica do tornozelo, p. 6'
export const fonteTubular = 'Traumédica, instruções de uso do sistema de placas e parafusos para fixação rígida, p. 1'
export const catalogoFibula = [
  { id: 52, fabricante: 'Medartis', linha: 'APTUS TriLock lateral com aba', tamanho: 'Direita · 93 mm · A-4954.52' },
  { id: 51, fabricante: 'Medartis', linha: 'APTUS TriLock lateral com aba', tamanho: 'Esquerda · 93 mm · A-4954.51' },
  ...Array.from({ length: 8 }, (_, i) => ({
    id: i + 5, fabricante: 'Traumédica', linha: 'Placa 1/3 tubular', tamanho: (i + 5) + ' furos · 0801' + String(i + 5).padStart(2, '0'),
  })),
  { id: 0, fabricante: 'Convencional (padrão AO)', linha: '1/3 de cano 3,5 (terço de tubo)', tamanho: 'Medidas com fonte · 4 a 10 furos' },
]
export const anatomica = (id: number) => id === 51 || id === 52
export const tubular = (id: number) => Number.isInteger(id) && id >= 5 && id <= 12

// Projeção ortogonal XZ da malha A-4954-52.1 do fabricante, comprimento aferido pelo catálogo.
// A AP mostra a placa de perfil. A aba projeta-se para o interior, em direção à tíbia.
// O espelhamento acompanha o sentido da radiografia. A lateralidade do produto é escolha explícita.
const perfil = 'M2.74,0 3.58,0.04 3.54,3.88 4.7,13.69 4.96,14.03 7.28,15.83 7.92,15.87 9.32,15.63 10.28,15.87 11.08,16.31 11.54,16.73 12.14,17.61 12.38,18.45 12.38,19.17 11.98,20.13 11.4,20.83 10.2,21.39 9.16,21.35 8.32,21.07 7.3,20.33 6.74,19.57 6.42,18.61 6.08,18.11 5.44,17.79 5.22,18.21 6.5,26.97 6.86,36.1 6.58,47.1 4.18,89.08 3.06,92.4 2.48,93.02 1.88,93.02 1.54,92.64 1.02,91.4 -0.02,88.08 0.1,86.6 -0.02,83.48 0.34,77.47 0.78,74.95 0.66,71.51 0.98,66.03 1.46,62.79 1.34,59.59 1.9,53.42 1.94,48.98 2.3,46.3 2.62,35.22 2.38,32.65 2.18,26.25 1.38,18.89 0.54,12.81 0.26,9 0.26,7.16 0.58,4.16 0.98,2.68 1.98,0.44ZM8.6,17.43 8.22,17.61 8.1,18.25 8.46,19.13 8.84,19.51 9.32,19.67 10.04,19.67 10.7,19.29 10.46,18.41 9.96,17.83 9.36,17.51Z'

export function moldeFibula(a: Vec, b: Vec, tibia: Vec, mmPx: number) {
  const x = b.x - a.x, y = b.y - a.y, l = Math.hypot(x, y)
  if (!(l > 0 && mmPx > 0 && Number.isFinite(l + mmPx))) return null
  const ux = x / l, uy = y / l
  const sentido = (tibia.y - a.y) * ux - (tibia.x - a.x) * uy < 0 ? -1 : 1
  return {
    matriz: [ -uy * sentido / mmPx, ux * sentido / mmPx, ux / mmPx, uy / mmPx, a.x, a.y ],
    perfil,
    fim: { x: a.x + 93 * ux / mmPx, y: a.y + 93 * uy / mmPx },
  }
}

import { amostrarB, referenciais } from '../../nucleo/motor/punho'
import { novaCinza } from '../../nucleo/motor/cinza'

/**
 * Sugestão visual para conferência, não distingue AP de PA. Os limites são
 * heurísticas de contraste e enquadramento, sem interpretação clínica.
 * Corte na imagem original. A primeira parte fica à esquerda ou em cima.
 */
export type VistasDetectadasPunho = {
  corte: number
  eixo: 'x' | 'y'
  frontalPrimeira: boolean | null
}

function valida(d: Uint8Array, w: number, h: number) {
  return Number.isInteger(w) && Number.isInteger(h) && Math.min(w, h) >= 24 && d.length === w * h
}

function mediana(v: number[]) {
  return v.sort((a, b) => a - b)[v.length >> 1]
}

/** Uma nota relativa, não uma probabilidade. Procura duas faixas claras
 * separadas por uma região mais escura, usando o mesmo eixo do Medir sozinho.
 * Não depende da ordem das imagens nem de qual punho foi radiografado. */
export function estimarFrontalPunho(cinza: Uint8Array, w: number, h: number): number | null {
  if (!valida(cinza, w, h)) return null
  // Trabalho limitado inclusive em um DICOM grande.
  const k = Math.min(1, 192 / Math.max(w, h))
  const im = novaCinza(Math.round(w * k), Math.round(h * k))
  if (Math.min(im.w, im.h) < 24) return null
  // A média local reduz a influência de serrilhado e compressão do arquivo.
  const grade = Math.min(4, Math.ceil(1 / k))
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    let soma = 0
    for (let j = 0; j < grade; j++) {
      const l = Math.floor((y + (j + 0.5) / grade) * h / im.h) * w
      for (let i = 0; i < grade; i++) soma += cinza[l + Math.floor((x + (i + 0.5) / grade) * w / im.w)]
    }
    im.d[y * im.w + x] = soma / (255 * grade * grade)
  }
  const [a, b] = referenciais(im, 'PA').refs
  if (!a?.bordas || !b?.bordas) return null
  const linhas = new Map(b.bordas.map(f => [f.j, f]))
  const separacao: number[] = [], contraste: number[] = [], simetria: number[] = []
  type Faixa = typeof a.bordas[number]
  const brilho = (f: Faixa) => {
    const p = (t: number) => amostrarB(im, f.l.x + t * (f.r.x - f.l.x), f.l.y + t * (f.r.y - f.l.y))
    return 0.3 * p(0.2) + 0.4 * p(0.5) + 0.3 * p(0.8)
  }
  for (const f of a.bordas) {
    const g = linhas.get(f.j)
    if (!g) continue
    const x = (f.l.x + f.r.x) / 2, y = (f.l.y + f.r.y) / 2
    const dx = (g.l.x + g.r.x) / 2 - x, dy = (g.l.y + g.r.y) / 2 - y
    const p = brilho(f), q = brilho(g), maior = Math.max(p, q), menor = Math.min(p, q)
    if (maior < 0.08) continue
    let vale = 1
    for (let i = 7; i <= 13; i++) vale = Math.min(vale, amostrarB(im, x + dx * i / 20, y + dy * i / 20))
    separacao.push(Math.hypot(dx, dy) / (a.w + b.w))
    contraste.push((menor - vale) / maior)
    simetria.push(menor / maior)
  }
  if (contraste.length < 8) return null
  const dist = mediana(separacao), vale = mediana(contraste), par = mediana(simetria)
  if (dist >= 0.75 && dist <= 1.6 && vale >= 0.10 && par >= 0.78) return Math.min(1, 0.65 + vale)
  if (par <= 0.72 && vale <= 0.06) return Math.max(0, par - 0.45)
  return null
}

/** Exige evidências complementares. Não escolhe uma frontal por exclusão. */
export function compararVistasPunho(a: number | null, b: number | null): boolean | null {
  if (a === null || b === null) return null
  if (a >= 0.7 && b <= 0.3) return true
  if (b >= 0.7 && a <= 0.3) return false
  return null
}

type Divisao = { eixo: 'x' | 'y'; corte: number }

/** Procura uma faixa contínua escura entre dois campos úteis. Ignora
 * textos de cabeçalho e deixa passar um filete do visualizador no meio. */
function divisao(d: Uint8Array, w: number, h: number, eixo: Divisao['eixo']): Divisao | null {
  const n = eixo === 'x' ? w : h, m = eixo === 'x' ? h : w
  const total = Math.min(n, 640)
  const perfil = new Uint8Array(total), linha = new Uint8Array(total), amostra = new Uint8Array(64)
  const salto = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    const x = Math.floor((i + 0.5) * n / total)
    for (let j = 0; j < amostra.length; j++) {
      const y = Math.floor((0.12 + 0.76 * (j + 0.5) / amostra.length) * m)
      const pos = eixo === 'x' ? y * w + x : x * w + y
      amostra[j] = d[pos]
      if (x > 0) salto[i] += Math.abs(d[pos] - d[pos - (eixo === 'x' ? 1 : w)]) / amostra.length
    }
    perfil[i] = amostra.sort()[51]
    if (amostra[54] - amostra[10] < 12) linha[i] = amostra[10]
  }
  const faixa = Math.round(total * 0.24)
  const pico = (i: number) => perfil.slice(i, i + faixa).sort()[Math.floor(0.8 * faixa)]
  const claro = Math.min(pico(Math.floor(total * 0.12)), pico(Math.floor(total * 0.64)))
  if (claro < 40) return null
  const escuro = claro * 0.54
  // Uma divisória fina de cor uniforme, entre margens escuras do visor,
  // é mais informativa do que o centro geométrico da faixa preta.
  const margem = Math.max(1, Math.round(total * 0.02))
  for (let i = faixa; i < total - faixa; i++) {
    if (!linha[i] || linha[i] < 24) continue
    const a = i
    while (i < total - faixa && linha[i] >= 24) i++
    if (i - a <= margem && perfil[a - 1] < escuro && perfil[i] < escuro &&
        Math.min(linha[a] - perfil[a - 1], linha[i - 1] - perfil[i]) >= 16 &&
        Math.abs((a + i) / 2 - total / 2) <= total * 0.19) {
      return { eixo, corte: Math.round(n * (a + i) / (2 * total)) / n }
    }
  }
  // Arquivos justapostos sem moldura têm às vezes uma descontinuidade
  // abrupta que atravessa quase toda a imagem, inclusive na montagem vertical.
  const miolo = salto.slice(faixa, total - faixa).sort()
  const p90 = miolo[Math.floor(miolo.length * 0.9)]
  let costura = 0
  for (let i = Math.ceil(0.31 * total); i < 0.69 * total; i++) {
    if (salto[i] > salto[costura]) costura = i
  }
  if (salto[costura] > Math.max(22, 3.8 * p90) && Math.abs(costura / total - 0.5) < 0.19) {
    return { eixo, corte: Math.round(n * costura / total) / n }
  }
  let inicio = -1, fim = -1, melhor = 0
  for (let i = faixa; i < total - faixa; i++) {
    if (perfil[i] > escuro) continue
    const a = i
    while (i < total - faixa && perfil[i] <= escuro) i++
    if (i - a > melhor) { melhor = i - a; inicio = a; fim = i }
  }
  if (melhor < Math.max(2, total * 0.014) || inicio <= faixa || fim >= total - faixa) return null
  const costuraNoVale = costura >= inicio - margem && costura <= fim + margem && salto[costura] > Math.max(15, 2 * p90)
  const corte = costuraNoVale ? costura : Math.round((inicio + fim) / 2)
  if (Math.abs(corte - total / 2) > total * 0.19) return null
  return { eixo, corte: Math.round(n * corte / total) / n }
}

export function analisarVistasPunho(cinza: Uint8Array, w: number, h: number): VistasDetectadasPunho | null {
  if (!valida(cinza, w, h)) return null
  const horizontal = divisao(cinza, w, h, 'x'), vertical = divisao(cinza, w, h, 'y')
  const unica = horizontal ?? vertical
  if (!unica || horizontal && vertical) return null
  const { eixo, corte } = unica
  const n = Math.round((eixo === 'x' ? w : h) * corte)
  const nota = (de: number, ate: number) => {
    if (eixo === 'y') return estimarFrontalPunho(cinza.subarray(de * w, ate * w), w, ate - de)
    const vista = new Uint8Array((ate - de) * h)
    for (let j = 0; j < h; j++) vista.set(cinza.subarray(j * w + de, j * w + ate), j * (ate - de))
    return estimarFrontalPunho(vista, ate - de, h)
  }
  const frontalPrimeira = compararVistasPunho(nota(0, n), nota(n, eixo === 'x' ? w : h))
  return { eixo, corte, frontalPrimeira }
}

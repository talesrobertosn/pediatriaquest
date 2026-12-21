/**
 * Biometria fetal (Etapa 5, 04/12/2026). As linhas abaixo são as das tabelas 6 a 9 de Kiserud et al., "The World
 * Health Organization Fetal Growth Charts", PLoS Medicine, 2017 (texto aberto, PMC5261648), copiadas como estão: a
 * idade gestacional em semanas e os percentis 2,5 / 5 / 10 / 25 / 50 / 75 / 90 / 95 / 97,5, em mm. O DBP é o
 * externo-interno, como na tabela. O feto do simulador é desenhado com o percentil 50 da semana escolhida.
 */

export const FONTE_OMS = 'Kiserud et al., PLoS Medicine, 2017'

const DBP = `
14 23 24 24 26 27 28 29 30 31
15 26 27 27 29 30 31 32 33 34
16 29 30 30 32 33 35 36 37 38
17 32 33 33 35 36 38 39 40 41
18 35 36 37 38 40 41 43 44 45
19 38 39 40 42 43 45 46 47 48
20 41 42 43 45 47 48 50 51 52
21 44 45 46 48 50 52 53 54 55
22 47 48 50 51 53 55 57 58 59
23 50 52 53 55 57 59 60 61 62
24 53 55 56 58 60 62 64 65 66
25 56 58 59 61 63 65 67 68 69
26 59 60 62 64 66 68 70 71 72
27 62 63 65 67 69 71 73 74 75
28 64 66 67 69 72 74 76 77 78
29 67 68 70 72 74 76 78 80 81
30 69 71 72 74 77 79 81 82 83
31 71 73 74 76 79 81 83 85 86
32 73 75 76 79 81 83 86 87 88
33 75 77 78 81 83 86 88 89 90
34 77 79 80 83 85 88 90 91 92`

const CC = `
14 86 88 91 95 100 104 107 110 112
15 97 99 102 106 111 115 119 122 124
16 108 111 114 118 123 128 132 134 137
17 120 123 126 130 135 140 144 147 149
18 132 135 138 143 148 153 157 160 162
19 145 147 150 155 161 166 170 173 175
20 157 159 163 168 173 179 183 186 188
21 169 172 175 180 186 191 196 199 201
22 181 184 187 193 198 204 209 212 214
23 193 196 199 205 210 216 221 224 227
24 204 207 211 216 222 228 233 236 239
25 215 218 222 227 233 239 245 248 251
26 225 228 232 238 244 250 256 259 262
27 234 238 242 248 254 261 267 270 273
28 243 247 251 257 264 270 277 280 283
29 251 256 260 266 273 280 286 290 293
30 259 264 268 274 281 288 295 299 302
31 266 271 275 282 289 296 303 307 311
32 273 278 282 289 296 304 311 315 318
33 279 284 289 295 303 311 318 322 326
34 285 290 295 302 309 317 324 328 332`

const CA = `
14 69 71 73 77 81 86 89 92 95
15 79 81 83 87 92 96 100 103 106
16 89 91 93 98 103 108 112 115 118
17 99 102 104 109 114 119 124 127 130
18 110 113 116 121 126 131 136 139 142
19 121 124 127 132 138 143 148 152 155
20 132 136 139 144 150 155 161 164 167
21 143 147 150 156 162 168 173 177 180
22 154 159 162 167 173 180 186 189 193
23 165 170 173 179 185 192 198 202 205
24 176 181 184 190 197 203 210 214 217
25 186 191 195 201 208 215 222 226 229
26 196 201 205 212 219 226 233 238 241
27 206 211 215 222 230 237 245 249 253
28 215 220 225 232 240 248 256 260 264
29 224 229 234 242 250 258 266 271 276
30 233 238 243 251 260 269 277 282 287
31 241 246 252 260 269 279 287 292 298
32 249 254 260 269 279 288 298 303 308
33 257 262 269 278 288 298 308 313 319
34 265 270 277 287 298 308 318 324 330`

const CF = `
14 10 10 11 12 13 14 15 16 17
15 12 13 14 15 16 17 18 19 20
16 15 16 17 18 19 20 22 22 23
17 19 19 20 21 22 24 25 26 26
18 22 22 23 24 26 27 28 29 30
19 25 26 26 28 29 30 31 32 33
20 28 29 30 31 32 33 35 35 36
21 31 32 33 34 35 36 38 38 39
22 34 35 35 37 38 39 40 41 42
23 36 37 38 39 41 42 43 44 45
24 39 40 41 42 43 45 46 47 47
25 41 42 43 44 46 47 48 49 50
26 43 44 45 46 48 49 51 51 52
27 46 46 47 49 50 52 53 54 55
28 48 48 49 51 52 54 55 56 57
29 50 50 51 53 54 56 57 58 59
30 51 52 53 55 56 58 60 60 61
31 53 54 55 57 59 60 62 63 64
32 55 56 57 59 61 62 64 65 66
33 57 58 60 61 63 65 66 67 68
34 59 60 61 63 65 67 68 69 70`

/** Os percentis de cada coluna da tabela. */
export const PERCENTIS = [2.5, 5, 10, 25, 50, 75, 90, 95, 97.5] as const

function ler(t: string): Map<number, number[]> {
  const m = new Map<number, number[]>()
  for (const linha of t.trim().split('\n')) {
    const [s, ...v] = linha.trim().split(/\s+/).map(Number)
    m.set(s, v)
  }
  return m
}

export const TABELAS = { dbp: ler(DBP), cc: ler(CC), ca: ler(CA), cf: ler(CF) }
export type Medida = keyof typeof TABELAS

/** As semanas que o simulador oferece (as da tabela, de 14 a 34). */
export const SEMANAS_DO_SIMULADOR = [14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34] as const
export const SEMANA_PADRAO = 20

/** A linha da semana: os nove percentis, em mm. */
export function linhaDaTabela(m: Medida, semanas: number): number[] {
  const l = TABELAS[m].get(Math.round(semanas))
  if (!l) throw new Error(`Semana fora da tabela: ${semanas}.`)
  return l
}

/** O percentil 50 da semana, mm. */
export const p50 = (m: Medida, semanas: number) => linhaDaTabela(m, semanas)[4]

const NOME: Record<Medida, string> = {
  dbp: 'DBP (externo-interno)', cc: 'Circunferência cefálica', ca: 'Circunferência abdominal', cf: 'Comprimento do fêmur',
}

/** O texto do cartão: percentil 50 e a faixa do 5 ao 95 da semana. */
export function textoDaMedida(m: Medida, semanas: number): string {
  const l = linhaDaTabela(m, semanas)
  return `${NOME[m]} com ${semanas} semanas: percentil 50 de ${l[4]} mm (percentis 5 a 95: ${l[1]} a ${l[7]} mm)`
}

export const FONTE_HADLOCK = 'Hadlock et al., American Journal of Obstetrics and Gynecology, 1985'

/**
 * Peso fetal estimado (Etapa E, 04/12/2026): a fórmula de quatro medidas de Hadlock FP, Harrist RB, Sharman RS, Deter
 * RL, Park SK, "Estimation of fetal weight with the use of head, body, and femur measurements: a prospective study",
 * American Journal of Obstetrics and Gynecology, 1985;151(3):333-7. Medidas em cm, peso em gramas:
 * log10(peso) = 1,3596 − 0,00386·CA·CF + 0,0064·CC + 0,00061·DBP·CA + 0,0424·CA + 0,174·CF.
 */
export function pesoHadlock(dbpMm: number, ccMm: number, caMm: number, cfMm: number): number {
  const [dbp, cc, ca, cf] = [dbpMm, ccMm, caMm, cfMm].map((x) => x / 10)
  return 10 ** (1.3596 - 0.00386 * ca * cf + 0.0064 * cc + 0.00061 * dbp * ca + 0.0424 * ca + 0.174 * cf)
}

/** O texto do peso estimado com as quatro medidas do percentil 50 da semana (é o peso do feto do simulador). */
export function textoDoPeso(semanas: number): string {
  const g = pesoHadlock(p50('dbp', semanas), p50('cc', semanas), p50('ca', semanas), p50('cf', semanas))
  const arred = g < 1000 ? Math.round(g / 10) * 10 : Math.round(g / 50) * 50
  return `Peso fetal estimado pela fórmula de Hadlock (DBP, CC, CA e CF), com as medidas do percentil 50 da OMS de ${semanas} semanas: cerca de ${arred.toLocaleString('pt-BR')} g`
}

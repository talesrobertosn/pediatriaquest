/**
 * Plausibilidade dos marcos PROPOSTOS pela leitura automática da ATQ (nucleo/autoMarcos), 14/12/2026.
 *
 * Função pura: recebe o que o detector propôs (cabeças com centro e raio, eixos dos canais, lágrimas e
 * trocânteres menores), as dimensões da imagem e a escala (mm/px, ou null sem calibração) e diz, para cada
 * marco, se ele pode entrar no plano. Não mede nada novo e não muda nenhuma conta: só reprova o absurdo
 * (cabeça sobre o sacro, na asa do ilíaco, no forame obturador, do tamanho da pelve, as duas do mesmo lado).
 *
 * Todas as regras abaixo são REGRAS DE SANIDADE DO MODELO EDUCACIONAL: relações anatômicas grosseiras de uma
 * radiografia AP da bacia (direito do paciente à esquerda da imagem), com folgas largas de propósito. Os
 * limites numéricos NÃO vêm de fonte clínica e não servem para diagnóstico nem para medir nada; servem só
 * para que uma leitura claramente errada não apareça como marco. Reprovado = "marque à mão".
 *
 * Fase 2 (14/12/2026): as faixas relativas (em raios da cabeça ou larguras da diáfise) foram calibradas em
 * 19 radiografias abertas com gabarito manual (avaliação do Reconhecer), sempre com folga além do que o
 * gabarito mostrou. Princípio: um marco errado na tela é pior que "marque à mão"; na dúvida, reprova.
 */
import type { Vec } from './geometria'

type Lado = 'D' | 'E'

export interface PropostaCabeca { centro: Vec; raio: number; confianca: number }
/**
 * eixo do canal: x = a + b·y (px), com o primeiro e o último ponto lidos. `larguraDiafise` (opcional) = largura
 * entre os picos das corticais (px), referência de tamanho do fêmur daquele lado.
 */
export interface PropostaCanal { a: number; b: number; proximal: Vec; distal: Vec; confianca: number; larguraDiafise?: number }
export interface PropostaMarcos {
  cabeca: Partial<Record<Lado, PropostaCabeca>>
  canal: Partial<Record<Lado, PropostaCanal>>
  lagrimas?: { D: Vec; E: Vec; confianca: number }
  trocanterMenor?: Partial<Record<Lado, { ponto: Vec; confianca: number }>>
}
export type ChaveMarco = 'cabecaD' | 'cabecaE' | 'canalD' | 'canalE' | 'lagrimas' | 'trocanterD' | 'trocanterE'
export interface Veredito { aceito: boolean; motivo: string; confiancaAjustada: number }
export type Plausibilidade = Partial<Record<ChaveMarco, Veredito>>

/**
 * Limites da regra de sanidade (modelo educacional, SEM fonte clínica). Largos de propósito: só pegam o
 * absurdo. Exportados para os testes e para quem quiser mostrar por que um marco caiu. Entre parênteses, o
 * que o gabarito das 19 radiografias abertas mostrou (fase 2).
 */
export const LIMITES_SANIDADE = {
  /** eixo do canal "aproximadamente vertical" na imagem: até 10° da vertical (gabarito: −7° a +8°) */
  inclinacaoCanalMaxGraus: 10,
  /** canal com menos perfis coerentes que isto não ancora nada (gabarito: canais certos com 0,77 a 1) */
  confiancaCanalMin: 0.5,
  /** o eixo do canal fica fora do terço central da imagem (gabarito: 9% a 23% e 78% a 90% da largura) */
  tercoCentral: [1 / 3, 2 / 3] as [number, number],
  /** a cabeça fica afastada da linha média por pelo menos o próprio raio (nada sobre o sacro ou a sínfise) */
  afastamentoLinhaMediaMinRaios: 1,
  /** diâmetro da cabeça até 30% da largura de referência da pelve (distância entre os canais ou a imagem) */
  diametroMaxFracaoPelve: 0.3,
  /** razão entre os raios das duas cabeças (maior/menor) (gabarito: até 1,59, recapeamento contra cabeça nativa) */
  razaoRaiosMax: 1.6,
  /** diferença de altura entre os centros das cabeças, em raios médios (gabarito sem luxação: até 0,48) */
  difAlturaMaxRaios: 0.9,
  /** distância medial da cabeça ao eixo do canal, em larguras da diáfise (gabarito: 0,8 a 3,3) */
  medialEixoWs: [0.3, 3.8] as [number, number],
  /** raio da cabeça em larguras da diáfise (gabarito: 0,8 a 1,7; o círculo lido sai um pouco maior) */
  raioWs: [0.7, 2.1] as [number, number],
  /** sem a largura da diáfise: o eixo do canal passa lateral à cabeça, a no máximo 4 raios dela */
  distanciaEixoMaxRaios: 4,
  /** diferença relativa entre as distâncias cabeça-eixo dos dois lados (simetria grosseira) */
  assimetriaEixoMax: 0.6,
  /**
   * raio da cabeça em mm, só com escala: faixa larga de sanidade sem fonte clínica. O piso fica abaixo dos
   * 15 mm do exemplo porque a escala pode vir de uma esfera cujo diâmetro real a pessoa não sabe.
   */
  raioMm: [12, 35] as [number, number],
  /** a cabeça fica acima do início do canal, mas não mais que 10 raios acima */
  alturaSobreCanalMaxRaios: 10,
  /**
   * Lágrimas automáticas DESLIGADAS (fase 2, 14/12/2026): mesmo com as cabeças certas, a lágrima lida erra por
   * pouco mais de 1 raio em cerca de 4 de cada 10 lados e nenhuma medida da imagem separa os erros dos acertos.
   * Enquanto for assim, a lágrima é sempre "marque à mão"; as faixas abaixo valem quando ela for religada.
   */
  lagrimasAutomaticas: false,
  /** lágrima: medial à sua cabeça (gabarito: 0,1 a 2,6 raios) e abaixo do centro dela (gabarito: 0,6 a 3 raios) */
  lagrimaMedialRaios: [0.05, 2.8] as [number, number],
  lagrimaAbaixoRaios: [0.4, 3.2] as [number, number],
  /** as duas lágrimas na mesma altura, em raios (gabarito sem luxação: até 0,5) */
  lagrimaDifAlturaMaxRaios: 0.8,
  /** trocânter menor: abaixo do centro da cabeça (gabarito: 2,3 a 4,9 raios) e medial ao eixo (gabarito: 0,75 a 2,0) */
  trocanterAbaixoRaios: [2.2, 5.2] as [number, number],
  trocanterMedialEixoRaios: [0.5, 2.3] as [number, number],
} as const

const MARQUE = 'Marque à mão.'
const sinalMedial = (l: Lado) => (l === 'D' ? 1 : -1) // AP padrão: o medial do lado direito é +x na imagem
const nomeCab = (l: Lado) => (l === 'D' ? 'direita' : 'esquerda')
const xEixo = (c: PropostaCanal, y: number) => c.a + c.b * y

/**
 * Avalia cada marco proposto. Ordem: canais (sozinhos), cabeças (sozinhas, ancoradas no canal do mesmo lado, e
 * depois o par), lágrimas e trocânteres (que dependem das cabeças aceitas). Um marco que não foi proposto não aparece.
 */
export function avaliarPlausibilidade(prop: PropostaMarcos, dims: { w: number; h: number }, mmPorPx: number | null): Plausibilidade {
  const L = LIMITES_SANIDADE
  const out: Plausibilidade = {}
  const ok = (confianca: number, motivo = 'coerente com a anatomia grosseira da bacia'): Veredito => ({ aceito: true, motivo, confiancaAjustada: confianca })
  const nao = (motivo: string): Veredito => ({ aceito: false, motivo: `${motivo} ${MARQUE}`, confiancaAjustada: 0 })
  const meioImagem = dims.w / 2

  // ---- canais: aproximadamente verticais, cada um no seu lado da imagem e fora do terço central (sínfise)
  const tgMax = Math.tan((L.inclinacaoCanalMaxGraus * Math.PI) / 180)
  for (const l of ['D', 'E'] as Lado[]) {
    const c = prop.canal[l]
    if (!c) continue
    const lado = (c.proximal.x - meioImagem) * sinalMedial(l) < 0
    const central = (x: number) => x > L.tercoCentral[0] * dims.w && x < L.tercoCentral[1] * dims.w
    if (!Number.isFinite(c.a) || !Number.isFinite(c.b)) out[`canal${l}`] = nao('Eixo do canal inválido.')
    else if (Math.abs(c.b) > tgMax) out[`canal${l}`] = nao(`Eixo do canal inclinado ${Math.round((Math.atan(Math.abs(c.b)) * 180) / Math.PI)}° da vertical (a diáfise é quase vertical na AP).`)
    else if (!lado) out[`canal${l}`] = nao('Eixo do canal do lado errado da imagem.')
    else if (central(c.proximal.x) || central(c.distal.x)) out[`canal${l}`] = nao('Eixo do canal no terço central da imagem (sínfise ou sacro, não o fêmur).')
    else if (c.distal.y <= c.proximal.y) out[`canal${l}`] = nao('Eixo do canal sem extensão para baixo.')
    else if (c.confianca < L.confiancaCanalMin) out[`canal${l}`] = nao('Poucos perfis coerentes na diáfise.')
    else out[`canal${l}`] = ok(c.confianca)
  }
  const canalOk = (l: Lado) => (out[`canal${l}`]?.aceito ? prop.canal[l] : undefined)

  // linha média e largura de referência: pelos dois canais aceitos (na altura pedida) ou pela imagem
  const cD = canalOk('D'), cE = canalOk('E')
  const linhaMedia = (y: number) => (cD && cE ? (xEixo(cD, y) + xEixo(cE, y)) / 2 : meioImagem)
  const larguraPelve = (y: number) => (cD && cE ? Math.abs(xEixo(cE, y) - xEixo(cD, y)) : dims.w)

  // ---- cabeças, uma a uma: sem canal aceito do mesmo lado, a cabeça não entra (nada a ancora no fêmur)
  const individual: Partial<Record<Lado, Veredito>> = {}
  for (const l of ['D', 'E'] as Lado[]) {
    const k = prop.cabeca[l]
    if (!k) continue
    const { centro: c, raio: r } = k, s = sinalMedial(l)
    const mid = linhaMedia(c.y)
    const cn = canalOk(l)
    let v: Veredito | undefined
    if (!(r > 0) || !Number.isFinite(c.x) || !Number.isFinite(c.y)) v = nao('Círculo inválido.')
    else if (c.x < 0 || c.y < 0 || c.x > dims.w || c.y > dims.h) v = nao('Centro fora da imagem.')
    // lado D do paciente fica à esquerda da linha média na imagem: (mid − x) > 0 para D; (x − mid) > 0 para E
    else if ((mid - c.x) * s < L.afastamentoLinhaMediaMinRaios * r) v = nao(`Cabeça ${nomeCab(l)} sobre a linha média ou do outro lado (sacro, sínfise).`)
    else if (2 * r > L.diametroMaxFracaoPelve * larguraPelve(c.y)) v = nao('Círculo grande demais para a largura da pelve.')
    else if (mmPorPx && (r * mmPorPx < L.raioMm[0] || r * mmPorPx > L.raioMm[1]))
      v = nao(`Raio de ${(r * mmPorPx).toFixed(0)} mm fora da faixa de sanidade (${L.raioMm[0]} a ${L.raioMm[1]} mm, sem fonte clínica).`)
    else if (!cn) v = nao(`Sem eixo do fêmur ${l === 'D' ? 'direito' : 'esquerdo'} aceito para ancorar a cabeça ${nomeCab(l)}.`)
    else {
      const dMedial = (c.x - xEixo(cn, c.y)) * s // > 0: cabeça medial ao eixo (o eixo passa lateral a ela)
      const ws = cn.larguraDiafise && cn.larguraDiafise > 0 ? cn.larguraDiafise : undefined
      if (dMedial <= 0) v = nao(`O eixo do canal passa medial à cabeça ${nomeCab(l)} (a cabeça fica medial à diáfise).`)
      else if (ws ? dMedial > L.medialEixoWs[1] * ws : dMedial > L.distanciaEixoMaxRaios * r) v = nao(`Cabeça ${nomeCab(l)} medial demais ao eixo do fêmur (forame obturador?).`)
      else if (ws && dMedial < L.medialEixoWs[0] * ws) v = nao(`Cabeça ${nomeCab(l)} em cima do eixo do fêmur (colo ou trocânter, não a cabeça).`)
      else if (ws && (r < L.raioWs[0] * ws || r > L.raioWs[1] * ws)) v = nao(`Raio da cabeça ${nomeCab(l)} fora de proporção com a diáfise do mesmo lado.`)
      else if (c.y >= cn.proximal.y) v = nao(`Cabeça ${nomeCab(l)} abaixo do início do canal (a cabeça fica no fêmur proximal).`)
      else if (cn.proximal.y - c.y > L.alturaSobreCanalMaxRaios * r) v = nao(`Cabeça ${nomeCab(l)} longe demais acima do fêmur (asa do ilíaco?).`)
    }
    individual[l] = v ?? ok(k.confianca)
  }

  // ---- o par: as duas propostas precisam se confirmar (mesma altura, raios parecidos). Se uma caiu, a outra cai
  // junto (mesma leitura, mesma falha provável). Uma cabeça sozinha também não entra: sem o par não há como
  // separar a cabeça certa de um círculo no lugar certo (cabeça destruída, luxação alta).
  const kD = prop.cabeca.D, kE = prop.cabeca.E
  if (kD && kE) {
    const vD = individual.D!, vE = individual.E!
    let parFalha: string | undefined
    if (!vD.aceito || !vE.aceito) parFalha = `A cabeça ${!vD.aceito ? 'direita' : 'esquerda'} foi reprovada, então o par não se confirma.`
    else {
      const rm = (kD.raio + kE.raio) / 2
      const razao = Math.max(kD.raio, kE.raio) / Math.min(kD.raio, kE.raio)
      if (razao > L.razaoRaiosMax) parFalha = `Raios das duas cabeças muito diferentes (razão ${razao.toFixed(1).replace('.', ',')}).`
      else if (Math.abs(kD.centro.y - kE.centro.y) > L.difAlturaMaxRaios * rm) parFalha = 'Cabeças em alturas muito diferentes.'
      else if (kD.centro.x >= kE.centro.x) parFalha = 'Cabeças direita e esquerda trocadas de lado.'
      else if (cD && cE) {
        const dD = (kD.centro.x - xEixo(cD, kD.centro.y)) * sinalMedial('D'), dE = (kE.centro.x - xEixo(cE, kE.centro.y)) * sinalMedial('E')
        if (Math.abs(dD - dE) / ((dD + dE) / 2) > L.assimetriaEixoMax) parFalha = 'Distância entre cabeça e eixo do fêmur muito diferente entre os lados.'
      }
    }
    out.cabecaD = vD.aceito && !parFalha ? vD : vD.aceito ? nao(parFalha!) : vD
    out.cabecaE = vE.aceito && !parFalha ? vE : vE.aceito ? nao(parFalha!) : vE
  } else {
    for (const l of ['D', 'E'] as Lado[]) {
      const v = individual[l]
      if (!v) continue
      out[`cabeca${l}`] = v.aceito ? nao('Sem a outra cabeça para conferir o par.') : v
    }
  }
  const cabOk = (l: Lado) => (out[`cabeca${l}`]?.aceito ? prop.cabeca[l] : undefined)

  // ---- lágrimas: só com as duas cabeças aceitas; cada uma medial e abaixo da sua cabeça, as duas na mesma altura
  if (prop.lagrimas) {
    const g = prop.lagrimas, hD = cabOk('D'), hE = cabOk('E')
    if (!L.lagrimasAutomaticas) out.lagrimas = nao('Lágrimas automáticas desligadas: a leitura ainda erra a lágrima com frequência.')
    else if (!hD || !hE) out.lagrimas = nao('As lágrimas dependem das duas cabeças, e elas não foram aceitas.')
    else {
      const perto = (p: Vec, k: PropostaCabeca, l: Lado) => {
        const med = ((p.x - k.centro.x) * sinalMedial(l)) / k.raio, abaixo = (p.y - k.centro.y) / k.raio
        return med >= L.lagrimaMedialRaios[0] && med <= L.lagrimaMedialRaios[1] && abaixo >= L.lagrimaAbaixoRaios[0] && abaixo <= L.lagrimaAbaixoRaios[1]
      }
      if (g.D.x >= g.E.x) out.lagrimas = nao('Lágrimas trocadas de lado.')
      else if (!perto(g.D, hD, 'D') || !perto(g.E, hE, 'E')) out.lagrimas = nao('Lágrima fora da parede medial do acetábulo (longe da cabeça, lateral ou acima dela).')
      else if (Math.abs(g.D.y - g.E.y) > L.lagrimaDifAlturaMaxRaios * ((hD.raio + hE.raio) / 2)) out.lagrimas = nao('Lágrimas em alturas muito diferentes.')
      else out.lagrimas = ok(g.confianca)
    }
  }

  // ---- trocânter menor: abaixo da cabeça aceita, medial ao eixo aceito, na altura do fêmur proximal
  for (const l of ['D', 'E'] as Lado[]) {
    const t = prop.trocanterMenor?.[l]
    if (!t) continue
    const k = cabOk(l), cn = canalOk(l)
    if (!k || !cn) { out[`trocanter${l}`] = nao('O trocânter menor depende da cabeça e do eixo do mesmo lado, que não foram aceitos.'); continue }
    const abaixo = (t.ponto.y - k.centro.y) / k.raio, dEixo = ((t.ponto.x - xEixo(cn, t.ponto.y)) * sinalMedial(l)) / k.raio
    if (abaixo < L.trocanterAbaixoRaios[0] || abaixo > L.trocanterAbaixoRaios[1]) out[`trocanter${l}`] = nao('Trocânter menor fora da altura do fêmur proximal.')
    else if (dEixo < L.trocanterMedialEixoRaios[0] || dEixo > L.trocanterMedialEixoRaios[1]) out[`trocanter${l}`] = nao('Trocânter menor fora da cortical medial do fêmur.')
    else out[`trocanter${l}`] = ok(t.confianca)
  }
  return out
}

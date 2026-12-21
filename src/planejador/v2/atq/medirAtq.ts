/**
 * Medir sozinho da ATQ: leva a leitura da PELVE AP (a mesma da transtrocantérica e do colo do fêmur: motor por casos
 * modelo + rede de pelve no aparelho + círculo clássico, juntos em nucleo/motor/pelve.ts) aos marcos da ATQ, e junta o
 * que essa leitura não cobre (lágrimas e trocânter menor) do detector clássico da ATQ (nucleo/autoMarcos.ts).
 *
 * Convenção da leitura da pelve: o conjunto "A" (cabecaA/B, diafA/B) é o quadril da ESQUERDA da imagem e o "C"
 * (cabecaCA/CB, diafCA/CB) o da direita. Na ATQ, o lado D é a esquerda da imagem (marcando "o lado direito (esquerda da
 * imagem)"). Então A → D e C → E.
 *
 * Níveis pela calibração de confiança do Medir sozinho (nucleo/motor/calibracao.ts, limiaresMedir): cabeça e eixo
 * com a rede usam os limiares da pelve com a rede; lágrimas e trocânter menor vêm do detector clássico, sem medida
 * em radiografia nova suficiente para "alta": nunca passam de "moderada". Abaixo do limiar "moderada" o marco não
 * entra: fica em "falta, marque você". Puro (testado em planejador/testes/atqMedir.test.ts).
 */
import type { Vec } from '../../nucleo/geometria'
import type { Lado } from '../../nucleo/plano'
import type { MarcoSugerido, NivelMotor } from '../../nucleo/motor/contrato'
import { limiaresMedir, nivelCom, type Limiares } from '../../nucleo/motor/calibracao'
import { detectarLagrimas, detectarTrocanterMenor, filtrarPlausiveis, type CabecaDetectada, type CanalDetectado, type MarcoDetectado, type ResultadoMarcos } from '../../nucleo/autoMarcos'
import type { ImagemCinza } from '../../nucleo/visao'
import { FUSAO } from '../../nucleo/motor/pelve'
import { cabecaSemeada } from '../../nucleo/motor/cabeca'

/** Os pares do motor de pelve que viram marcos da ATQ (A = esquerda da imagem = lado D). */
export const MAPA_PELVE_ATQ: Record<Lado, { cabeca: [string, string]; eixo: [string, string] }> = {
  D: { cabeca: ['cabecaA', 'cabecaB'], eixo: ['diafA', 'diafB'] },
  E: { cabeca: ['cabecaCA', 'cabecaCB'], eixo: ['diafCA', 'diafCB'] },
}
/**
 * Marcos da ATQ que a leitura da pelve não dá: ficam com o detector clássico ou com a pessoa. O trocânter maior (a
 * ponta, pontaTroc da transtrocantérica) e os ísquios não são marcos do plano da ATQ: não entram.
 */
export const SO_CLASSICO = ['lágrimas', 'trocânter menor'] as const

/** Limiares da ATQ: com a rede, os da pelve com a rede (transtrocantérica); sem ela, os gerais. */
export const limiaresAtq = (rede: boolean): Limiares => limiaresMedir('transtrocanterica', { rede })

/** Pontos no arco de cima de um círculo (de medial a lateral), como a pessoa marca a borda da cabeça. */
export function bordaDoCirculo(c: Vec, r: number, n = 7): Vec[] {
  return Array.from({ length: n }, (_, i) => {
    const a = Math.PI * (1.1 + (0.8 * i) / (n - 1)) // 198° a 342°: o domo (y para baixo na imagem)
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }
  })
}

const nomeLado = (l: Lado, f = true) => (l === 'D' ? (f ? 'direita' : 'direito') : (f ? 'esquerda' : 'esquerdo'))

export interface LeituraAtq {
  /** no formato do detector da ATQ (aplicarLeitura), em px da imagem original */
  leitura: ResultadoMarcos
  /** o nível de cada marco aceito, pela calibração (chave = nome do item no relatório) */
  limiares: Limiares
  /** marcos do plano que ficam para a pessoa */
  faltam: string[]
  /** de onde veio cada marco aceito, para o relatório */
  fonte: Record<string, 'rede' | 'classico'>
}

/**
 * Junta a leitura da pelve (`pelve`: os marcos fundidos, em px da imagem lida, `k` = px lidos por px da imagem
 * original; null se a rede não rodou) com a do detector clássico da ATQ (`classica`, já em px da imagem original).
 */
/** Cabeça só pela rede (sem o par dos casos modelo), nunca "alta": na avaliação da pelve, um círculo só não bastou. */
export const CONF_CABECA_SO_REDE = 0.55

export interface LeituraPelve {
  /** os marcos depois da junção (fundirPelve) */
  fundidos: MarcoSugerido[]
  /** o que a rede propôs, cru (para a cabeça que a junção não colocou porque os casos modelo não acharam aquele lado) */
  rede?: MarcoSugerido[]
  /** a imagem lida, em cinza (para conferir a cabeça da rede com o círculo clássico) */
  visao?: ImagemCinza
}

export function juntarLeituraAtq(pelveEntrada: MarcoSugerido[] | LeituraPelve | null, k: number, classica: ResultadoMarcos,
  /** a imagem em cinza do detector clássico (escala `e`): com ela, trocânter menor e lágrimas que o clássico não achou
   * (porque não achou a cabeça ou o canal) são procurados de novo a partir da cabeça e do eixo da rede */
  semente?: { im: ImagemCinza; e: number }): LeituraAtq {
  const pl: LeituraPelve | null = Array.isArray(pelveEntrada) ? { fundidos: pelveEntrada } : pelveEntrada
  const pelve = pl?.fundidos ?? null
  const rede = !!pelve
  const R = new Map((pl?.rede ?? []).filter((m) => m.p).map((m) => [m.id, m]))
  const lim = limiaresAtq(rede)
  const teto = lim.alta - 0.01
  const P = new Map((pelve ?? []).filter((m) => m.p).map((m) => [m.id, m]))
  const volta = (p: Vec): Vec => ({ x: p.x / k, y: p.y / k })
  // marcos do clássico procurados de novo a partir da rede (o clássico achou só parte, ou nada, da cabeça e do canal)
  const resemeados: string[] = []
  const out: ResultadoMarcos = { detector: rede ? 'pelve-rede+classico' : 'classico-v1', cabeca: {}, trocanterMenor: {}, canal: {}, avisos: [], descartados: [...(classica.descartados ?? [])] }
  const fonte: Record<string, 'rede' | 'classico'> = {}
  const faltam: string[] = []
  const baixa = (marco: string, c: number) => { out.descartados!.push({ marco, confianca: c, motivo: 'confiança baixa: marque você' }); faltam.push(marco) }

  for (const l of ['D', 'E'] as Lado[]) {
    const { cabeca: [ia, ib], eixo: [ea, eb] } = MAPA_PELVE_ATQ[l]
    // cabeça: com a rede, só a leitura da pelve (o círculo clássico sozinho errou metade das vezes); sem ela, a clássica
    const nomeCab = `Cabeça femoral ${nomeLado(l)} (centro e contorno)`
    const a = P.get(ia), b = P.get(ib)
    if (rede) {
      const c = a && b ? Math.min(a.confianca, b.confianca) : 0
      const ra = R.get(ia), rb = R.get(ib)
      if (a?.p && b?.p && c >= lim.media) {
        const pa = volta(a.p), pb = volta(b.p), centro = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }, raio = Math.hypot(pa.x - pb.x, pa.y - pb.y) / 2
        const v: CabecaDetectada = { centro, raio, borda: bordaDoCirculo(centro, raio) }
        out.cabeca[l] = { valor: v, confianca: c, detalhe: a.motivo ?? 'cabeça pela leitura da pelve' }
        fonte[nomeCab] = 'rede'
      } else if (ra?.p && rb?.p) {
        // os casos modelo não acharam este lado: a cabeça da rede (centro corrigido do viés para cima, como na junção),
        // ajustada ao círculo achado na imagem quando ele concorda; sempre "moderada"
        const rn = Math.hypot(ra.p.x - rb.p.x, ra.p.y - rb.p.y) / 2
        let c0 = { x: (ra.p.x + rb.p.x) / 2, y: (ra.p.y + rb.p.y) / 2 + FUSAO.viesRede * rn }, r0 = rn, conf = false
        const cc = pl?.visao ? cabecaSemeada(pl.visao, c0, rn) : undefined
        if (cc && Math.hypot(cc.centro.x - c0.x, cc.centro.y - c0.y) <= FUSAO.centroConcorda * rn && cc.raio / rn >= FUSAO.raioConcorda[0] && cc.raio / rn <= FUSAO.raioConcorda[1]) { c0 = cc.centro; r0 = cc.raio; conf = true }
        const centro = volta(c0), raio = r0 / k
        out.cabeca[l] = { valor: { centro, raio, borda: bordaDoCirculo(centro, raio) }, confianca: Math.min(ra.confianca, CONF_CABECA_SO_REDE),
          detalhe: conf ? 'cabeça pela rede, contorno confirmado na imagem (sem o par dos casos modelo): confira' : 'cabeça pela rede (centro corrigido), sem confirmação: confira' }
        fonte[nomeCab] = 'rede'
      } else baixa(nomeCab, c)
    } else if (classica.cabeca[l]) {
      const m = classica.cabeca[l]!
      if (m.confianca >= lim.media) { out.cabeca[l] = { ...m, confianca: Math.min(m.confianca, teto) }; fonte[nomeCab] = 'classico' } else baixa(nomeCab, m.confianca)
    } else faltam.push(nomeCab)

    // eixo da diáfise: a reta da rede; os perfis do canal (largura, istmo) do clássico do mesmo lado, se ele achou
    const nomeEixo = `Eixo do canal femoral ${nomeLado(l, false)}`
    const da = P.get(ea), db = P.get(eb), cl = classica.canal[l]
    if (rede) {
      const c = da && db ? Math.min(da.confianca, db.confianca) : 0
      if (da?.p && db?.p && c >= lim.media) {
        const p1 = volta(da.p), p2 = volta(db.p)
        const [prox, dist] = p1.y <= p2.y ? [p1, p2] : [p2, p1]
        const bb = (dist.x - prox.x) / ((dist.y - prox.y) || 1), aa = prox.x - bb * prox.y
        // os perfis do clássico só valem se o canal dele é o mesmo osso (centro a menos de 1/4 do raio da cabeça... ou 15 px)
        const tol = Math.max(15, 0.25 * (out.cabeca[l]?.valor.raio ?? 60))
        const mesmo = cl && cl.valor.perfis.length > 0 && cl.valor.perfis.every((q) => Math.abs(q.centro - (aa + bb * q.y)) <= 2 * tol)
        const v: CanalDetectado = { a: aa, b: bb, proximal: prox, distal: dist, perfis: mesmo ? cl!.valor.perfis : [], validos: mesmo ? cl!.valor.validos : 0, total: mesmo ? cl!.valor.total : 0, istmo: mesmo ? cl!.valor.istmo : undefined }
        out.canal[l] = { valor: v, confianca: c, detalhe: da.motivo ?? 'eixo da diáfise pela rede' }
        fonte[nomeEixo] = 'rede'
      } else baixa(nomeEixo, c)
    } else if (cl) {
      if (cl.confianca >= lim.media) { out.canal[l] = { ...cl, confianca: Math.min(cl.confianca, teto) }; fonte[nomeEixo] = 'classico' } else baixa(nomeEixo, cl.confianca)
    } else faltam.push(nomeEixo)

    // trocânter menor: só o clássico (a leitura da pelve não tem esse marco); no máximo "moderada"
    const nomeTm = `Trocânter menor ${nomeLado(l, false)}`
    let tm = classica.trocanterMenor[l]
    if (!tm && semente && fonte[nomeCab] === 'rede' && fonte[nomeEixo] === 'rede') {
      const { im, e } = semente, cb = out.cabeca[l]!.valor, cn = out.canal[l]!.valor
      const t = detectarTrocanterMenor(im, { centro: { x: cb.centro.x * e, y: cb.centro.y * e }, raio: cb.raio * e, borda: [] }, { ...cn, a: cn.a * e, perfis: [] }, l === 'D' ? 1 : -1)
      if (t) { tm = { ...t, valor: { x: t.valor.x / e, y: t.valor.y / e }, detalhe: `${t.detalhe}; procurado a partir da cabeça e do eixo da rede` }; resemeados.push(nomeTm) }
    }
    if (tm && tm.confianca >= lim.media) { out.trocanterMenor[l] = { ...tm, confianca: Math.min(tm.confianca, teto) }; fonte[nomeTm] = 'classico' }
    else if (tm) baixa(nomeTm, tm.confianca)
    else faltam.push(nomeTm)
  }
  const nomeLag = 'Lágrimas e linha bilágrima'
  let lg = classica.lagrimas as MarcoDetectado<{ D: Vec; E: Vec }> | undefined
  if (!lg && semente && out.cabeca.D && out.cabeca.E && fonte['Cabeça femoral direita (centro e contorno)'] === 'rede' && fonte['Cabeça femoral esquerda (centro e contorno)'] === 'rede') {
    const { im, e } = semente, esc = (c: CabecaDetectada): CabecaDetectada => ({ centro: { x: c.centro.x * e, y: c.centro.y * e }, raio: c.raio * e, borda: [] })
    const t = detectarLagrimas(im, esc(out.cabeca.D.valor), esc(out.cabeca.E.valor))
    if (t) { lg = { ...t, valor: { D: { x: t.valor.D.x / e, y: t.valor.D.y / e }, E: { x: t.valor.E.x / e, y: t.valor.E.y / e } }, detalhe: `${t.detalhe}; procuradas a partir das cabeças da rede` }; resemeados.push(nomeLag) }
  }
  if (lg && lg.confianca >= lim.media) { out.lagrimas = { ...lg, confianca: Math.min(lg.confianca, teto) }; fonte[nomeLag] = 'classico' }
  else if (lg) baixa(nomeLag, lg.confianca)
  else faltam.push(nomeLag)
  // o que foi procurado de novo passa pela mesma regra de sanidade do detector (só o veredito: as confianças ficam)
  if (semente && resemeados.length) {
    const v = filtrarPlausiveis(out, { w: semente.im.w / semente.e, h: semente.im.h / semente.e }, null)
    for (const l of ['D', 'E'] as Lado[]) {
      const n = `Trocânter menor ${nomeLado(l, false)}`
      if (resemeados.includes(n) && out.trocanterMenor[l] && !v.trocanterMenor[l]) { delete out.trocanterMenor[l]; delete fonte[n]; faltam.push(n) }
    }
    if (resemeados.includes(nomeLag) && out.lagrimas && !v.lagrimas) { out.lagrimas = undefined; delete fonte[nomeLag]; faltam.push(nomeLag) }
  }
  // o que foi aceito não aparece também como "marque à mão" (descartado antes pelo clássico)
  out.descartados = out.descartados!.filter((d) => !fonte[d.marco])
  // com a rede, o que o clássico disse da cabeça e do canal (e o que ele não achou, mas foi achado de novo) sai do relatório
  out.avisos = classica.avisos.filter((a) => !rede || !/^(Cabeça femoral|Canal femoral)/.test(a))
    .filter((a) => !resemeados.some((n) => a.startsWith(n.split(' e ')[0].replace(/s$/, ''))) && !(resemeados.includes(nomeLag) && a.startsWith('Lágrimas')))
  if (rede) out.descartados = out.descartados!.filter((d) => !/^(Cabeça femoral|Eixo do canal)/.test(d.marco) || faltam.includes(d.marco) && d.motivo.startsWith('confiança baixa'))
  return { leitura: out, limiares: lim, faltam, fonte }
}

export const nivelAtq = (c: number, lim: Limiares): NivelMotor => nivelCom(c, lim)

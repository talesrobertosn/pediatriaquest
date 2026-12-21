/**
 * Os atlas do "Medir sozinho": cada caso real do app (as configurações das ferramentas guiadas por marcos) com os
 * pontos iniciais postos à mão, mais os atlas extras (radiografias abertas marcadas só para isto, atlasExtras.ts).
 *
 * Uma "ferramenta" do motor = uma incidência com o mesmo conjunto de marcos. Casos com a mesma rota e os mesmos
 * marcos na mesma vista (ex.: pé em perfil, pé plano e pé cavo) viram atlas da mesma ferramenta. Casos com duas
 * incidências lado a lado (rádio distal PA e perfil) viram uma ferramenta por vista.
 *
 * Não entram como marcos do motor: a calibração (calA, calB: o objeto de escala é de cada imagem), o traço da
 * fratura e o degrau (são do paciente, não da anatomia) e os pontos de implante (o passo Implante é de outro motor).
 */
import type { Vec } from '../../nucleo/geometria'
import type { Config } from '../fraturas/Fratura'
import type { Vista } from '../catalogo/entrega'
import { incidenciaDosMarcos } from './incidencias'
import { ATLAS_EXTRAS } from './atlasExtras'

export interface AtlasDescritor {
  /** chave do caso + vista */
  id: string
  ferramenta: string
  /** chave da configuração de onde veio (ou do caso base, nos extras) */
  chave: string
  url: string
  /** tamanho em que os marcos foram postos (a imagem é desenhada nesse tamanho) */
  w: number
  h: number
  marcos: Record<string, Vec>
  /** imagem bilateral (pelve, os dois joelhos): espelhar troca o lado de interesse */
  simetrico: boolean
  /** mm por px na escala de exemplo do caso (para dar o erro em mm na avaliação); NaN sem escala */
  mmPx: number
  /** deslocamento da vista dentro da imagem composta do caso (px) */
  x0: number
  incidencia?: Vista
  extra?: boolean
}

// bloqLatC e bloqMedC são auxiliares do molde contralateral, sem etapa de marcação.
const FORA = /^(calA|calB|traco.*|deg[AB]|bloqLatC|bloqMedC|pontaC|entradaC)$/

/** Marcos do motor de uma configuração: os iniciais menos calibração, traço, degrau e implante. */
export function marcosDoMotor(c: Config): string[] {
  const impl = new Set(c.implante?.marcos ?? [])
  return Object.keys(c.inicial).filter((k) => !FORA.test(k) && !impl.has(k))
}

const simetrico = (c: Config) => c.etapas.some((e) => e.lado === 'outro') || Object.keys(c.inicial).some((k) => /C[AB]$/.test(k))

export function descritoresDeConfigs(cfgs: Readonly<Record<string, Config>>, extras = ATLAS_EXTRAS): AtlasDescritor[] {
  const out: AtlasDescritor[] = []
  const nomePorAssinatura = new Map<string, string>()
  for (const [chave, c] of Object.entries(cfgs)) {
    if (c.semImagem || !c.imagens.length) continue
    const ids = marcosDoMotor(c)
    const mm = c.regua?.mm ?? 25
    const mmPx = c.inicial.calA && c.inicial.calB ? mm / Math.hypot(c.inicial.calA.x - c.inicial.calB.x, c.inicial.calA.y - c.inicial.calB.y) : NaN
    c.imagens.forEach((im, vi) => {
      const dentro = (p: Vec) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= im.x && p.x < im.x + im.w && p.y >= 0 && p.y < im.h
      const marcos: Record<string, Vec> = {}
      for (const k of ids) if (dentro(c.inicial[k])) marcos[k] = { x: c.inicial[k].x - im.x, y: c.inicial[k].y }
      if (Object.keys(marcos).length < 3) return
      const assinatura = `${c.rota}|${Object.keys(marcos).sort().join(',')}`
      if (!nomePorAssinatura.has(assinatura)) nomePorAssinatura.set(assinatura, c.imagens.length > 1 ? `${chave}#${vi + 1}` : chave)
      const naVista = c.inicial.calA && c.inicial.calB && dentro(c.inicial.calA) && dentro(c.inicial.calB)
      const escalaValida = naVista && Number.isFinite(mmPx) && mmPx > 0
      out.push({ id: c.imagens.length > 1 ? `${chave}#${vi + 1}` : chave, ferramenta: nomePorAssinatura.get(assinatura)!, chave, url: im.url, w: im.w, h: im.h, marcos,
        incidencia: incidenciaDosMarcos(c.etapas, Object.keys(marcos)), simetrico: simetrico(c), mmPx: escalaValida ? mmPx : NaN, x0: im.x })
    })
  }
  for (const e of extras) {
    const base = out.find((d) => d.ferramenta === e.ferramenta)
    if (!base) continue
    out.push({ id: e.id, ferramenta: e.ferramenta, chave: base.chave, url: e.url, w: e.w, h: e.h, marcos: e.marcos, incidencia: base.incidencia, simetrico: base.simetrico, mmPx: e.mmPx ?? NaN, x0: 0, extra: true })
  }
  return out
}

/** As ferramentas (do motor) de uma configuração do app, uma por vista. */
export function ferramentasDaChave(todos: AtlasDescritor[], chave: string): string[] {
  return [...new Set(todos.filter((d) => d.chave === chave && !d.extra).map((d) => d.ferramenta))]
}

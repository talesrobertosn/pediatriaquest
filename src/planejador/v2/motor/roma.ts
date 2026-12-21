import type { ChPerfil } from '../../modulos/casoJoelhoPerfil'
import { LIMIAR_MEDIA, type MotorMarcos, type MarcoSugerido } from '../../nucleo/motor/contrato'

// TruhnLab/RadiographLandmarkMatching@96414a09, measurements.py, kpt_names_knee_lateral (índices a partir de zero).
const indices = { articularSup: 0, articularInf: 1, patelaInf: 2, tuberosidade: 3, patelaSup: 23 } satisfies Partial<Record<ChPerfil, number>>
const rota = '/planejamento-cirurgico/__roma/'
type Resposta = { anatomy?: unknown; projection?: unknown; config_tag?: unknown; landmarks?: unknown; matching?: { mean_confidence?: unknown; procrustes_px?: unknown; cycle_px?: unknown; distance_px?: unknown } }

const OQ5 = 'knee_lateral_oq5_v1'
const dentro = (v: unknown, max: number) => typeof v === 'number' && v >= 0 && v <= max
export function lerRoma(r: Resposta, w: number, h: number, esquema = 'knee_lateral'): MarcoSugerido[] {
  const pts = r?.landmarks, escore = r?.matching?.mean_confidence
  const cinco = esquema === OQ5
  const mapa = cinco ? { articularSup: 0, articularInf: 1, patelaInf: 2, tuberosidade: 3, patelaSup: 4 } : indices
  if (r?.anatomy !== 'knee' || r.projection !== 'lateral' || r.config_tag !== esquema || (!cinco && esquema !== 'knee_lateral') ||
      !Array.isArray(pts) || pts.length !== (cinco ? 5 : 25) || !pts.every(p => Array.isArray(p) && p.length === 2 &&
        Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[0] >= 0 && p[0] < w && p[1] >= 0 && p[1] < h))
    throw new Error('Vista ou coordenadas incompatíveis com o joelho em perfil.')
  if (cinco) {
    if (!dentro(r.matching?.procrustes_px, 50) || !dentro(r.matching?.cycle_px, 20) || !dentro(r.matching?.distance_px, 25))
      throw new Error('Correspondência geométrica insuficiente.')
  } else if (typeof escore !== 'number' || !Number.isFinite(escore) || escore < LIMIAR_MEDIA || escore > 1)
    throw new Error('Correspondência global insuficiente.')
  if (new Set(Object.values(mapa).map(i => pts[i].join(','))).size !== 5)
    throw new Error('O modelo devolveu pontos sobrepostos.')
  // O servidor já desfaz eventual espelhamento. O escore é do conjunto e nunca libera aplicação automática.
  return Object.entries(mapa).map(([id, i]) => ({
    id, p: { x: pts[i][0], y: pts[i][1] }, confianca: 0, motivo: 'Correspondência global do RoMa, sem avaliação individual.',
  }))
}

function png(img: ImageData): Promise<Blob> {
  const c = document.createElement('canvas')
  c.width = img.width; c.height = img.height
  c.getContext('2d')!.putImageData(img, 0, 0)
  return new Promise((ok, falha) => c.toBlob(b => b ? ok(b) : falha(new Error('Falha ao gerar PNG.')), 'image/png'))
}

export function motorRoma(signal: AbortSignal, codificar = png): MotorMarcos {
  return {
    ferramenta: 'joelho-perfil', versao: 'roma-96414a09',
    async detectar(img, dica) {
      const t = performance.now()
      if (!import.meta.env.DEV || !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))
        throw new Error('RoMa disponível somente em desenvolvimento local.')
      const op = { signal, credentials: 'omit', redirect: 'error', mode: 'same-origin', cache: 'no-store', referrerPolicy: 'no-referrer' } as const
      const health = await fetch(rota + 'health', op)
      const info = health.ok && await health.json()
      if ((info?.schema_id !== undefined && info.schema_id !== OQ5) || info?.status !== 'ok' || info.model_loaded !== true || info.auth_required !== false ||
          !Array.isArray(info.supported) || !info.supported.includes('knee_lateral'))
        throw new Error('Serviço local indisponível ou sem referências de joelho em perfil.')
      const body = new FormData()
      body.set('anatomy', 'knee'); body.set('projection', 'lateral')
      if (dica?.mmPx && Number.isFinite(dica.mmPx) && dica.mmPx > 0) body.set('mpp', String(dica.mmPx))
      body.set('image', await codificar(img), 'imagem.png')
      const resposta = await fetch(rota + 'process', { ...op, method: 'POST', body })
      if (!resposta.ok) throw new Error('O serviço local não obteve uma correspondência.')
      const marcos = lerRoma(await resposta.json(), img.width, img.height, info.schema_id)
      return { marcos, ms: performance.now() - t }
    },
  }
}

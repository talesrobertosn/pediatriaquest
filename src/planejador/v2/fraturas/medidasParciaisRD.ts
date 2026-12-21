import type { Incidencia } from '../catalogo/entrega'
import { degrauEGapRadioDistal, tiltVolar } from '../../nucleo/radioDistal'
import type { Vec } from '../../nucleo/geometria'
import type { Medida } from '../Tela'

type Vista = 'ap' | 'perfil'
type Requisito = { vista: Vista; mm?: boolean; marcos: string[] }

// Mesmos argumentos usados pelas funções de nucleo/radioDistal.ts, sem substituir pontos faltantes.
const requisitos: Record<string, Requisito> = {
  '2.1-inclinacao-radial': { vista: 'ap', marcos: ['eixoA', 'eixoB', 'cantoUlnar', 'estiloide'] },
  '2.2-altura-radial': { vista: 'ap', mm: true, marcos: ['eixoA', 'eixoB', 'estiloide', 'cabecaUlna'] },
  '2.3-variancia-ulnar': { vista: 'ap', mm: true, marcos: ['eixoA', 'eixoB', 'cantoUlnar', 'cabecaUlna'] },
  '2.4-tilt-volar': { vista: 'perfil', marcos: ['eixoLA', 'eixoLB', 'bordaVolar', 'bordaDorsal'] },
  '2.5-degrau-articular': { vista: 'ap', mm: true, marcos: ['eixoA', 'eixoB', 'degA', 'degB'] },
  '2.6-gap-articular': { vista: 'ap', mm: true, marcos: ['eixoA', 'eixoB', 'degA', 'degB'] },
  '2.7-gota-de-lagrima': { vista: 'perfil', marcos: ['eixoLA', 'eixoLB', 'gotaBase', 'gotaPonta'] },
  '2.8-distancia-anteroposterior': { vista: 'perfil', mm: true, marcos: ['bordaVolar', 'bordaDorsal'] },
}

export function medidasParciaisRD(itens: Medida[], incidencia: Incidencia, postos: ReadonlySet<string>, escala: Vista | undefined, dicom = false): Medida[] {
  return itens.filter((m) => {
    const req = m.ajuda && requisitos[m.ajuda.id]
    if (!req || (incidencia !== 'ap-perfil' && req.vista !== incidencia)) return false
    if (req.mm && (escala !== req.vista || !dicom && (!postos.has('calA') || !postos.has('calB')))) return false
    return req.marcos.every((id) => postos.has(id)) && m.val !== '—'
  })
}

/** Usa as dependências dos cartões e os valores sem arredondamento do núcleo. */
export function dadosDiscussaoRD(p: Record<string, Vec>, incidencia: Incidencia, postos: ReadonlySet<string>, mmPx: number, escala: Vista | undefined, exemplo: boolean, dicom = false) {
  const ap = exemplo || incidencia === 'ap' || incidencia === 'ap-perfil'
  const perfil = exemplo || incidencia === 'perfil' || incidencia === 'ap-perfil'
  const calibrada = ap && escala === 'ap' && (dicom || (postos.has('calA') && postos.has('calB'))) && Number.isFinite(mmPx) && mmPx > 0
  const completos = (id: string) => requisitos[id].marcos.every((k) => postos.has(k))
  const tilt = perfil && completos('2.4-tilt-volar') ? -tiltVolar({ prox: p.eixoLA, dist: p.eixoLB }, p.bordaVolar, p.bordaDorsal) : NaN
  const articular = calibrada && completos('2.5-degrau-articular') ? degrauEGapRadioDistal({ prox: p.eixoA, dist: p.eixoB }, p.degA, p.degB, mmPx) : undefined
  const degrau = articular?.degrauMm ?? NaN
  const deslocamento = articular?.gapMm ?? NaN
  return { exemplo, ap, perfil, calibrada, medidas: {
    tiltDorsalGraus: Number.isFinite(tilt) ? tilt : undefined,
    degrauArticularMm: Number.isFinite(degrau) ? degrau : undefined,
    deslocamentoArticularMm: Number.isFinite(deslocamento) ? deslocamento : undefined,
  } }
}

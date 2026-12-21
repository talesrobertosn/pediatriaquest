import { discutirCondutaRD } from '../../src/planejador/nucleo/condutaRadioDistal'

/** Os limites que o núcleo já usa (com a fonte AAOS/ASSH 2020), lidos de dentro dele. */
export function condutaRadioDistalLimites() {
  const r = discutirCondutaRD({ revisados: true, apDisponivel: true, perfilDisponivel: true, calibracaoConfirmada: true })
  const lim = Object.fromEntries(r.criterios.map((c) => [c.id, c.limite]))
  return { tilt: lim.tilt, degrau: lim.degrau, encurtamento: lim.encurtamento }
}

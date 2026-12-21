import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { lerRoma, motorRoma } from '../../src/planejador/v2/motor/roma'

const resposta = () => ({
  anatomy: 'knee', projection: 'lateral', config_tag: 'knee_lateral', laterality_corrected: true,
  landmarks: Array.from({ length: 25 }, (_, i) => [i, i + 1]), matching: { mean_confidence: 0.89 },
})
const saude = { status: 'ok', model_loaded: true, auth_required: false, supported: ['knee_lateral'] }
const fetchLocal = vi.fn()
const codificar = vi.fn(async () => new Blob(['pixels'], { type: 'image/png' }))
const rodar = () => motorRoma(new AbortController().signal, codificar).detectar({ width: 50, height: 50 } as ImageData, { mmPx: 0.2 })
beforeEach(() => {
  vi.stubGlobal('location', { hostname: 'localhost' })
  vi.stubGlobal('fetch', fetchLocal)
})
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

it('consulta saúde e envia só PNG e parâmetros ao proxy local, sem duplicar espelhamento', async () => {
  fetchLocal.mockResolvedValueOnce(Response.json(saude)).mockResolvedValueOnce(Response.json(resposta()))
  const r = await rodar()
  expect(fetchLocal.mock.calls[0][0]).toBe('/planejamento-cirurgico/__roma/health')
  const [url, op] = fetchLocal.mock.calls[1]
  expect(url).toBe('/planejamento-cirurgico/__roma/process')
  expect(op).toMatchObject({ method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error' })
  expect(Object.fromEntries(op.body)).toMatchObject({ anatomy: 'knee', projection: 'lateral', mpp: '0.2', image: { name: 'imagem.png' } })
  expect(r.marcos.map(m => [m.id, m.p?.x])).toEqual([['articularSup', 0], ['articularInf', 1], ['patelaInf', 2], ['tuberosidade', 3], ['patelaSup', 23]])
  expect(r.marcos.every(m => m.confianca === 0)).toBe(true)
})
it('bloqueia fora de localhost antes da rede', async () => {
  vi.stubGlobal('location', { hostname: 'example.com' })
  await expect(rodar()).rejects.toThrow()
  expect(fetchLocal).not.toHaveBeenCalled()
})
it.each([{ model_loaded: false }, { supported: ['knee_axial'] }, { auth_required: true }])('não envia pixels se %j', async alteracao => {
  fetchLocal.mockResolvedValueOnce(Response.json({ ...saude, ...alteracao }))
  await expect(rodar()).rejects.toThrow()
  expect(codificar).not.toHaveBeenCalled()
  expect(fetchLocal).toHaveBeenCalledTimes(1)
})
it.each([400, 422])('não propõe marcos em HTTP %i', async status => {
  fetchLocal.mockResolvedValueOnce(Response.json(saude)).mockResolvedValueOnce(new Response(null, { status }))
  await expect(rodar()).rejects.toThrow()
})
it.each([{ anatomy: 'hip' }, { projection: 'axial' }, { config_tag: 'knee_ap' }, { landmarks: [] }, { matching: { mean_confidence: null } }, { matching: { mean_confidence: 0.2 } }])('recusa resposta %j', alteracao => {
  expect(() => lerRoma({ ...resposta(), ...alteracao }, 50, 50)).toThrow()
})
it.each([NaN, Infinity, -1, 50])('recusa coordenada %s', x => {
  const r = resposta()
  r.landmarks[1][0] = x
  expect(() => lerRoma(r, 50, 50)).toThrow()
})

it('separa os cinco marcos locais dos 25 da API original e exige consistência geométrica', () => {
  const tag = 'knee_lateral_oq5_v1'
  const r = { ...resposta(), config_tag: tag, landmarks: resposta().landmarks.slice(0, 5),
    matching: { procrustes_px: 12, cycle_px: 3, distance_px: 4 } }
  expect(() => lerRoma(r, 50, 50)).toThrow()
  expect(lerRoma(r, 50, 50, tag)[4]).toMatchObject({ id: 'patelaSup', p: { x: 4, y: 5 }, confianca: 0 })
  r.matching.cycle_px = 21
  expect(() => lerRoma(r, 50, 50, tag)).toThrow()
})

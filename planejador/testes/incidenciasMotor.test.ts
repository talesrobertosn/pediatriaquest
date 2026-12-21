import { describe, expect, it } from 'vitest'
import { CFG } from '../../src/planejador/v2/fraturas/Fratura'
import { incidenciaAoReabrir } from '../../src/planejador/v2/link'
import { atlasParaLeitura } from '../../src/planejador/v2/motor/leituraIncidencia'
import { descritoresDeConfigs } from '../../src/planejador/v2/motor/atlasCasos'
import { opcoesDasEtapas, motivoBloqueioMotor, tipoVista, incidenciaDosMarcos, idsDaIncidencia, faltaIncidencia } from '../../src/planejador/v2/motor/incidencias'
const etapas = [{ vista: 'PA', marcos: ['radial', 'ulnar'] }, { vista: 'perfil', marcos: ['volar', 'dorsal'] }, { vista: 'axial', marcos: ['axial'] }]
describe('incidências declaradas', () => {
  it.each([
    ['colo-femur', 'axial', 'ap-axial'],
    ['metacarpo', 'obliqua', 'pa-obliqua'],
  ] as const)('%s aceita o par correto e mantém marcação manual', (chave, vista, par) => {
    const passos = CFG[chave].etapas.slice(1, -1)
    expect(opcoesDasEtapas(passos).map(({ v }) => v)).toEqual(['ap', vista, par, 'nao-sei'])
    expect(faltaIncidencia(passos, par)).toBe(false)
    expect(idsDaIncidencia(passos, par)).toEqual([...new Set(passos.flatMap((e) => e.marcos))])
    for (const i of ['ap', 'perfil', 'ap-perfil', vista, 'nao-sei'] as const) expect(faltaIncidencia(passos, i)).toBe(true)
    expect(incidenciaAoReabrir('nao-sei', par)).toBe(par)
    expect(motivoBloqueioMotor(true, par, 1, true)).toBeTruthy()
    const atlas = descritoresDeConfigs({ [chave]: CFG[chave] }, [])
    expect(atlasParaLeitura(atlas, par)).toEqual([])
    expect(atlasParaLeitura(atlas, 'perfil')).toEqual([])
    expect(atlasParaLeitura(atlas, vista)).toHaveLength(vista === 'axial' ? 1 : 0)
  })
  it('não atribui a vista de um marco conhecido a outro sem etapa', () => {
    expect(incidenciaDosMarcos(etapas, ['radial', 'semEtapa'])).toBeUndefined()
  })
  it('só calcula a escala com duas pontas distintas no mesmo recorte', () => {
    const base = CFG['colo-femur']
    const [ap, axial] = base.imagens
    const calA = { x: ap.x + 1, y: 1 }
    const escalas = (x: number) => descritoresDeConfigs({
      caso: { ...base, inicial: { ...base.inicial, calA, calB: { x, y: 1 } } },
    }, []).map(d => d.mmPx)
    expect(escalas(ap.x + 2)).toEqual([base.regua?.mm ?? 25, NaN])
    expect(escalas(axial.x)).toEqual([NaN, NaN])
    expect(escalas(calA.x)).toEqual([NaN, NaN])
  })
  it('preserva o atlas AP sem sugerir os auxiliares do molde contralateral', () => {
    const caso = CFG['transtrocanterica:esquerda']
    const [ap] = descritoresDeConfigs({ caso }, [])
    expect(ap.incidencia).toBe('ap')
    expect(ap.marcos).not.toHaveProperty('bloqLatC')
    expect(ap.marcos).not.toHaveProperty('bloqMedC')
    expect(caso.inicial.bloqLatC).toBeDefined()
  })
  it('AP/PA não inclui perfil ou axial', () => { expect(idsDaIncidencia(etapas, 'ap')).toEqual(['radial', 'ulnar']); expect(tipoVista('axial')).toBe('axial') })
  it('perfil não recebe pontos frontais', () => { expect(idsDaIncidencia(etapas, 'perfil')).toEqual(['volar', 'dorsal']) })
  it('ambas mantêm as duas vistas na mesma ficha', () => { expect(idsDaIncidencia(etapas, 'ap-perfil')).toEqual(['radial','ulnar','volar','dorsal']); expect(faltaIncidencia(etapas.slice(0,2), 'ap-perfil')).toBe(false); expect(faltaIncidencia(etapas, 'ap-perfil')).toBe(true) })
  it('mapeia pela etapa e recusa vista mista ou sem metadados', () => { expect(incidenciaDosMarcos(etapas,['volar','dorsal'])).toBe('perfil'); expect(incidenciaDosMarcos(etapas,['radial','volar'])).toBeUndefined(); expect(incidenciaDosMarcos(etapas,['outro'])).toBeUndefined() })
  it('impede resultado completo quando falta a complementar', () => { expect(faltaIncidencia(etapas,'ap')).toBe(true); expect(faltaIncidencia(etapas,'perfil')).toBe(true); expect(faltaIncidencia(etapas,'nao-sei')).toBe(true); expect(faltaIncidencia(etapas.slice(0, 1),'nao-sei')).toBe(false) })
})

it('não roda vistas diferentes sobre o mesmo arquivo sem divisão', () => {
  expect(motivoBloqueioMotor(true, 'nao-sei', 2, false)).toBeTruthy()
  expect(motivoBloqueioMotor(true, undefined, 1, true)).toBeTruthy()
  expect(motivoBloqueioMotor(true, 'ap', 2, true)).toBeTruthy()
  expect(motivoBloqueioMotor(true, 'ap-perfil', 2, true)).toBeTruthy()
  expect(motivoBloqueioMotor(true, 'perfil', 1, true)).toBeUndefined()
  expect(motivoBloqueioMotor(false, 'nao-sei', 2, true)).toBeUndefined()
})

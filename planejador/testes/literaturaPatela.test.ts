import './laudosDeTeste'
import { describe, expect, it } from 'vitest'
import dados from '../../docs/planejador/conteudo/laudo/patela.json'
import { INICIAL_PERFIL } from '../../src/planejador/modulos/casoJoelhoPerfil'
import { medirPerfil } from '../../src/planejador/nucleo/perfilJoelho'
import { lerLinhas } from '../../src/planejador/v2/laudo/avaliar'
import { textoReferencia, SEM_REFERENCIA } from '../../src/planejador/v2/laudo/referencias'
import type { DadosLaudo } from '../../src/planejador/v2/laudo/tipos'
import { FRASES_TUTORIAL } from '../../src/planejador/v2/tutorial/frases'

describe('Perfil do joelho e altura patelar', () => {
  it('orienta os dez pontos, distinguindo polo ósseo e superfície articular', () => {
    for (const id of Object.keys(INICIAL_PERFIL)) expect(FRASES_TUTORIAL['joelho-perfil.' + id]).toBeTruthy()
    expect(FRASES_TUTORIAL['joelho-perfil.articularInf']).toContain('antes da ponta óssea')
  })

  it.each(['eixo', 'planalto'])('pontos coincidentes no %s não interrompem as duas razões independentes', (linha) => {
    const m = INICIAL_PERFIL
    const r = medirPerfil(linha === 'eixo' ? { ...m, eixoDist: m.eixoProx } : { ...m, planaltoP: m.planaltoA })
    expect(r.slopeGraus).toBeNaN()
    expect(r.blackburnePeel).toBeNaN()
    expect(r.insallSalvati).toBe(medirPerfil(m).insallSalvati)
    expect(r.catonDeschamps).toBe(medirPerfil(m).catonDeschamps)
  })

  it.each([
    ['insall-salvati', '1,20', '1,201', '101–104'],
    ['caton-deschamps', '1,20', '1,201', '1178'],
    ['blackburne-peel', '1,06', '1,061', '241–242'],
  ])('inclui o limite de %s e não amplia a faixa até o centésimo seguinte', (id, limite, acima, pagina) => {
    const avaliar = (val: string) => lerLinhas(dados as DadosLaudo, [{ id, rot: id, val }])[0].statusFaixa
    expect(avaliar(limite)).toBe('normal')
    expect(avaliar(acima)).toBe('alterado')
    expect(textoReferencia('joelho-perfil', { id, val: limite })).toContain(pagina)
  })

  it('não importa para o slope anatômico uma faixa de corte de ATJ', () => {
    expect(textoReferencia('joelho-perfil', { id: 'slope', val: '7', un: '°' })).toBe(SEM_REFERENCIA)
  })
})

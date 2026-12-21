/**
 * Radiografia própria (revisão de 15/12/2026, P2): os pontos do caso de exemplo, levados à imagem da pessoa, são só
 * sugestão. Abrir a imagem não produz medida, laudo nem plano até a pessoa marcar.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { carregarLaudos } from '../../src/planejador/v2/laudo/dados'
import { ROTAS } from '../../src/planejador/v2/areas'
import { semMarcos, NOTA_MARCAR } from '../../src/planejador/v2/sugestao'
import { CONFIGS_FRATURA, FraturaTela, cfgPropria } from '../../src/planejador/v2/fraturas/Fratura'
import { TraumaTela } from '../../src/planejador/v2/fraturas/Trauma'
import { JoelhoTela } from '../../src/planejador/v2/joelho/Joelho'
import { OsteotomiaTela } from '../../src/planejador/v2/joelho/Osteotomia'
import { useJoelhoAP } from '../../src/planejador/v2/motor/useJoelhoAP'
import { CurtoTela } from '../../src/planejador/v2/joelho/Curto'
import { PerfilTela } from '../../src/planejador/v2/joelho/Perfil'
import { casoProprio as casoJoelhoProprio } from '../../src/planejador/v2/joelho/comum'
import { PlacaTela, casoProprio as casoPlacaProprio } from '../../src/planejador/v2/placa/Placa'
import { CASOS } from '../../src/planejador/modulos/casoPanoramica'
import { CASO_KITCHEN } from '../../src/planejador/modulos/casoSchatzkerReal'

const rx = { url: 'blob:sua-radiografia', w: 1200, h: 900, nome: 'sua.jpg' }
const abrir = async () => {}
const html = (c: FunctionComponent<never>, props: object) => renderToStaticMarkup(createElement(c as FunctionComponent<object>, props))
// número com vírgula decimal seguido de unidade clínica: "122,1°", "42,5 mm", "1,02" de razão
const NUMERO_CLINICO = /\d+,\d+\s*(°|mm\b|%)/

describe('radiografia própria: nada de medida antes dos marcos da pessoa', () => {
  // renderização no servidor: os avisos de useLayoutEffect do React não interessam aqui
  beforeAll(async () => {
    // A Casca prepara os laudos antes de renderizar. Sem isso o teste negativo passaria por falta de dados.
    await Promise.all(Object.keys(ROTAS).map(carregarLaudos))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('semMarcos tira todos os valores', () => {
    const r = semMarcos([{ rot: 'Colo-diáfise', val: '122,1', un: '°', destaque: true, nota: 'outro lado 129,4°' }])
    expect(r).toEqual([{ rot: 'Colo-diáfise', val: '—', nota: NOTA_MARCAR }])
  })

  it('transtrocantérica: sem medida, sem laudo e sem "Marcos prontos" ao abrir', () => {
    // o botão de planejar só existe no modo "Planejar a cirurgia" (no "Só medir", padrão das fraturas, não há implante)
    vi.stubGlobal('localStorage', { getItem: () => 'planejar', setItem: () => undefined })
    const c = cfgPropria(CONFIGS_FRATURA.transtrocanterica, rx)
    const h = html(FraturaTela, { rota: 'transtrocanterica', chave: 'transtrocanterica', c, propria: true, aoAbrir: abrir })
    vi.unstubAllGlobals()
    // U2-L1 começa em Calibrar. O laudo e as ações de planejamento pertencem às etapas seguintes.
    expect(h).toContain('Faltam 2 pontos')
    expect(h).toContain('Seguir só com ângulos e proporções')
    expect(h).not.toContain('v-med-val')
    expect(h).not.toContain('Marcos prontos')
    expect(h).not.toContain('Planejar sozinho')
    expect(h).not.toMatch(/Colo-diáfise[^<]*<\/div><div[^>]*class="v-med-val">\d/)
    expect(h.replace(/<span class="v-selo[^]*?<\/span>/g, '')).not.toMatch(NUMERO_CLINICO)
  })

  it('todas as telas de fratura (todas as Configs): nenhum número clínico ao abrir a radiografia própria', () => {
    for (const [chave, cfg] of Object.entries(CONFIGS_FRATURA)) {
      if (cfg.semImagem) continue
      const rota = chave.split(':')[0]
      const h = html(FraturaTela, { rota, chave, caso: chave === rota ? undefined : chave.split(':')[1], c: cfgPropria(cfg, rx), propria: true, aoAbrir: abrir })
      const semSelo = h.replace(/<(span|button) class="v-selo[^]*?<\/(span|button)>/g, '')
      expect(semSelo, chave).not.toMatch(/class="v-med-val">\d/)
      expect(h, chave).not.toContain('Marcos prontos')
    }
  })

  it('o caso de exemplo continua com as medidas (nada muda fora da radiografia própria)', () => {
    const c = CONFIGS_FRATURA.transtrocanterica
    const h = html(FraturaTela, { rota: 'transtrocanterica', chave: 'transtrocanterica', c, propria: false, aoAbrir: abrir })
    // A escala ilustrativa não permite decidir a competência da parede pelo critério AO/OTA.
    // A ausência de calibração não significa que faltem pontos do exemplo.
    expect(h).not.toContain('v-falta-marcar')
    expect(h).not.toContain(NOTA_MARCAR)
    expect(h).toContain('Cervicodiafisário de 122,1°')
    expect(h).toContain('Calibre a imagem para classificar as medidas em milímetros')
    expect(h).toContain('Faltam medidas para orientar')
  })

  it('distingue a origem da escala da referência clínica no selo da imagem', () => {
    const caso = CASOS.find(c => c.regua)!
    for (const tela of [JoelhoTela, OsteotomiaTela]) {
      const h = html(tela, { caso, propria: false, aoAbrir: abrir })
      expect(h).toMatch(/class="v-selo v-selo-escala[^"]*"><i><\/i>[^<]+mm\/px · régua da imagem · referência: sem fonte cadastrada/)
    }
  })
  it('joelho AP começa na calibração e disponibiliza o detector no Marcar', () => {
    const perna = { ...rx, w: 128, h: 1024 }
    const telas = [
      html(JoelhoTela, { caso: casoJoelhoProprio(CASOS[0], perna), propria: true, incidencia: 'ap', aoAbrir: abrir }),
      html(CurtoTela, { rx: { ...rx, incidencia: 'ap' }, aoAbrir: abrir }),
    ]
    for (const h of telas) {
      expect(h).toContain('Calibrar')
      expect(h).not.toContain('Sugerir centros')
      expect(h).not.toContain('em treino')
    }
    const perfil = html(CurtoTela, { rx: { ...rx, incidencia: 'perfil' }, aoAbrir: abrir })
    expect(perfil).not.toContain('Sugerir centros')
    for (const filme of ['curto', 'panoramica'] as const) {
      const Detector = () => {
        const auto = useJoelhoAP(filme === 'curto' ? rx : perna, filme, new Set<string>(), undefined, () => {})
        expect(auto.item.rot).toBe('Medir sozinho')
        return auto.painel(false)
      }
      const painel = renderToStaticMarkup(createElement(Detector))
      expect(painel).toContain('Medir sozinho · Joelho AP')
      expect(painel).toContain('Sugerir centros')
    }
  })

  it('joelho e osteotomia exigem vista frontal quando a incidência é conhecida', () => {
    const props = { caso: casoJoelhoProprio(CASOS[0], rx), propria: true, aoAbrir: abrir }
    for (const tela of [JoelhoTela, OsteotomiaTela]) {
      for (const incidencia of ['perfil', 'axial', 'obliqua', 'ap-perfil', 'ap-axial', 'pa-obliqua']) {
        expect(html(tela, { ...props, incidencia })).toContain('panorâmica frontal isolada')
      }
      expect(html(tela, { ...props, incidencia: 'ap' })).toContain('Faltam')
    }
  })

  it('planalto (trauma), joelho, osteotomia, joelho curto, perfil e placa: sem medida ao abrir', () => {
    const telas: [string, string][] = [
      ['trauma', html(TraumaTela, { rx, aoAbrir: abrir })],
      ['joelho', html(JoelhoTela, { caso: casoJoelhoProprio(CASOS[0], rx), propria: true, aoAbrir: abrir })],
      ['osteotomia', html(OsteotomiaTela, { caso: casoJoelhoProprio(CASOS[0], rx), propria: true, aoAbrir: abrir })],
      ['joelho-curto', html(CurtoTela, { rx, aoAbrir: abrir })],
      ['joelho-perfil', html(PerfilTela, { rx, aoAbrir: abrir })],
      ['placa', html(PlacaTela, { C: casoPlacaProprio(CASO_KITCHEN, rx), propria: true, aoAbrir: abrir })],
    ]
    for (const [nome, h] of telas) {
      expect(h, nome).toContain('Faltam')
      expect(h, nome).not.toMatch(/class="v-med-val">\d/)
    }
  })
})

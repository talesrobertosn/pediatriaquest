import { describe, expect, it } from 'vitest'
import { avaliarAlinhamento, type MarcosMembro } from '../../src/planejador/nucleo/membro'
import { planejarATJ } from '../../src/planejador/nucleo/atj'
import { medirPerfil } from '../../src/planejador/nucleo/perfilJoelho'
import { vec } from '../../src/planejador/nucleo/geometria'
import { CASOS } from '../../src/planejador/modulos/casoPanoramica'
import {
  FRASE_EDUCACIONAL, NOME_PRODUTO, dadosAtj, dadosHto, dadosPanoramica, dadosPerfil, dadosSchatzker, montarRodape, n1, nomeArquivo,
} from '../../src/planejador/ui/dadosExportacao'

const data = new Date(2026, 11, 11, 10, 0, 0)
const marcos = CASOS[0].lados.D as MarcosMembro
const al = avaliarAlinhamento(marcos, 0.9)
const plano = planejarATJ(marcos, { filosofia: 'mecanico', espessuraFemoralDistalMm: 9, espessuraTibialMm: 10 }, 0.9)

describe('rodapé e nome do arquivo', () => {
  it('monta a faixa com marca, módulo, escala, data e a frase educacional', () => {
    const r = montarRodape({ modulo: 'HTO', regiao: 'Joelho', lateralidade: 'Direito', escala: { tipo: 'estimada', texto: 'estimada · 0,90 mm/px' } }, data)
    expect(r.titulo).toBe(NOME_PRODUTO)
    expect(r.linhas).toEqual(['HTO · Joelho · Direito', 'Escala: estimada · 0,90 mm/px', 'Gerado em 11/12/2026'])
    expect(r.aviso).toBe(FRASE_EDUCACIONAL)
    expect(r.aviso).toBe('Educacional · não validado clinicamente')
  })
  it('nome do arquivo sem acento, em minúsculas, com a data', () => {
    expect(nomeArquivo('Placa e Parafusos', data)).toBe('surgical-planner-placa-e-parafusos-2026-12-11.png')
    expect(nomeArquivo('Alinhamento ATJ — Joelho!', data)).toBe('surgical-planner-alinhamento-atj-joelho-2026-12-11.png')
    expect(nomeArquivo('???', data)).toBe('surgical-planner-modulo-2026-12-11.png')
  })
  it('formata número em pt-BR com menos tipográfico', () => {
    expect(n1(-3.04)).toBe('−3,0')
    expect(n1(-0.01)).toBe('0,0')
    expect(n1(NaN)).toBe('—')
  })
})

describe('tabela de medidas por módulo', () => {
  it('HTO: antes, osteotomia e depois, com escala estimada', () => {
    const d = dadosHto({ lado: 'D', calibrado: false, mmPx: 0.9, alvoPct: 62.5, antes: al, osteo: { anguloGraus: 8.2, abre: true, alturaMm: 9.4, comprimentoMm: 60, depois: al } })
    expect(d.grupos.map((g) => g.titulo)).toEqual(['Antes', 'Osteotomia (Miniaci)', 'Depois (previsto)'])
    const ost = d.grupos[1].linhas
    expect(ost.find((l) => l.nome === 'Ângulo de correção')!.valor).toBe('8,2°')
    expect(ost.find((l) => l.nome.startsWith('Cunha de abertura'))!.valor).toBe('≈ 9,4 mm')
    expect(d.escala.tipo).toBe('estimada')
    expect(d.lateralidade).toBe('Direito')
  })
  it('HTO com erro de conta não inventa osteotomia', () => {
    const d = dadosHto({ lado: 'E', calibrado: true, mmPx: 0.5, alvoPct: 60, antes: al, erro: 'sem solução' })
    expect(d.grupos).toHaveLength(1)
    expect(d.avisos).toContain('sem solução')
    expect(d.escala.tipo).toBe('calibrada')
  })
  it('ATJ: lista alinhamento nativo e cortes da filosofia', () => {
    const d = dadosAtj({ lado: 'D', calibrado: false, mmPx: 0.9, fil: 'cinematico', espessuraFemurMm: 9, espessuraTibiaMm: 10, al, plano })
    expect(d.grupos[1].titulo).toContain('Cinemático')
    const nomes = d.grupos[1].linhas.map((l) => l.nome)
    expect(nomes).toEqual(['Espessura do componente femoral distal', 'Espessura tibial (base + inserto)', 'Corte femoral', 'Corte tibial', 'HKA previsto'])
    expect(d.grupos[0].linhas.find((l) => l.nome === 'HKA')!.valor).toBe(n1(al.hka180, '°'))
  })
  it('Panorâmica: só inclui a seção ativa', () => {
    const base = { lado: 'D' as const, calibrado: false, mmPx: 0.9, caso: 'Panorâmica', al, nivel: 'tibia' as const, alvoPct: 62.5 }
    const a = dadosPanoramica({ ...base, secao: 'atj', atj: { fil: 'mecanico', plano } })
    expect(a.grupos).toHaveLength(2)
    expect(a.grupos[1].titulo).toContain('Artroplastia')
    const b = dadosPanoramica({ ...base, secao: 'osteo', atj: { fil: 'mecanico', plano }, osteo: { anguloGraus: 5, abre: false, alturaMm: 4, comprimentoMm: 50, depois: al } })
    expect(b.grupos[1].titulo).toContain('tíbia proximal')
    expect(b.grupos[1].linhas.some((l) => l.nome === 'Cunha de fechamento')).toBe(true)
    expect(a.grupos[0].linhas.some((l) => l.nome === 'MAD')).toBe(true)
  })
  it('Perfil: índices, faixas e escala por razões', () => {
    const r = medirPerfil({
      patelaSup: vec(-90, -150), patelaInf: vec(-95, -40), articularSup: vec(-90, -150), articularInf: vec(-90, -50),
      tuberosidade: vec(-95, 80), cantoTibia: vec(-40, 0), planaltoA: vec(-40, 0), planaltoP: vec(40, 10), eixoProx: vec(0, 0), eixoDist: vec(0, 100),
    })
    const d = dadosPerfil({ r, sit: { is: 'dentro', cd: 'alta', bp: 'baixa' }, faixas: { is: '0,8 a 1,2', cd: '0,6 a 1,2', bp: '0,54 a 1,06' } })
    expect(d.escala.tipo).toBe('razoes')
    const l = d.grupos[0].linhas
    expect(l.map((x) => x.nome)).toEqual(['Insall-Salvati', 'Caton-Deschamps', 'Blackburne-Peel'])
    expect(l[0].nota).toContain('dentro da faixa')
    expect(l[1].nota).toContain('acima da faixa')
    expect(d.grupos[1].linhas[0].valor).toMatch(/°$/)
  })
  it('Placa e parafusos: materiais e parafusos só com a redução completa', () => {
    const e = {
      tipo: 'bloqueada' as const, larguraPlanaltoMm: 77, mmPx: 0.176, elevar: 0, afundamentoMm: 6, aberturaMm: 2, descidaMm: 3, margemMm: 2, lateralidade: 'Direito' as const,
      parafusos: [{ id: 'C1', tipo: 'bloqueado', diametroMm: 3.5, comprimentoMm: 60 }], alertas: [{ parafusoId: 'C1', texto: 'perto da articulação' }],
      materiais: [{ descricao: 'Placa: genérica', quantidade: 1 }],
    }
    const nao = dadosSchatzker(e)
    expect(nao.materiais).toBeUndefined()
    expect(nao.grupos.some((g) => g.titulo.startsWith('Fixação'))).toBe(false)
    const sim = dadosSchatzker({ ...e, elevar: 1 })
    expect(sim.materiais).toEqual([{ descricao: 'Placa: genérica', quantidade: 1 }])
    const fix = sim.grupos.find((g) => g.titulo.startsWith('Fixação'))!
    expect(fix.titulo).toContain('bloqueada')
    expect(fix.linhas.find((l) => l.nome === 'Parafusos')!.nota).toBe('comprimentos (mm): C1 60')
    expect(sim.avisos.some((a) => a.startsWith('C1:'))).toBe(true)
    expect(sim.limitacoes.length).toBeGreaterThan(2)
  })
})

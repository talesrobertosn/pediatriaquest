/** Moldes em radiografia própria. A redução já foi marcada pela pessoa.
 * Não extrapola a profundidade a partir da incidência única. */
import { dist, soma, vec } from '../../nucleo/geometria'
import { comprimentoProjetado, contornoProjetado } from '../../nucleo/moldeProjetado'
import { SEM_FONTE } from '../../nucleo/autoFraturas'
import { REFERENCIAS_CALCANEO } from '../../nucleo/calcaneo'
import { Etiqueta, Molde, MOLDE, caminhoPts } from '../VisorSvg'
import { COR, f1 } from '../joelho/comum'
import { Parafuso } from '../moldes/implantes'
import type { Config, Etapa, Implante } from './Fratura'
import { comPlanejar, escolhaReducao, type Planejador, type Pontos } from './ladoSao'

interface Peca {
  nome: string
  marcos: [string, string] | [string, string, string]
  tipo: 'placa' | 'eixo' | 'canulado'
}
interface Modelo {
  rota: string
  vista: string
  instrucao: string
  inicial: Pontos
  rotulos: Record<string, string>
  etapas: Etapa[]
  pecas: Peca[]
  tecnica: string
  fonte: string
  regra: string
  alerta: string
}
const chave = (x: string) => 'molde_' + x
const diam = REFERENCIAS_CALCANEO.parafusoTuberosidadeMm

function configurar(m: Modelo): Config {
  const chaves = m.etapas.flatMap(e => e.marcos)
  const pontos = (p: Pontos) => Object.fromEntries(chaves.map(c => [chave(c), p[c]]))
  const contorno = (p: Pontos, { marcos }: Peca) => {
    const [a, b, c] = marcos.map(x => p[chave(x)])
    return c ? contornoProjetado(a, c, b) : contornoProjetado(a, b)
  }
  const medidas = (p: Pontos, mm: number) => m.pecas.map(peca => ({
    rot: peca.nome, val: f1(comprimentoProjetado(contorno(p, peca), mm)), un: 'mm',
    nota: 'Comprimento projetado', mais: m.fonte + ' · conferir. ' + m.alerta,
  }))
  const rotulos = { ...m.rotulos }
  for (const c of chaves) rotulos[chave(c)] = 'Molde · ' + rotulos[c]
  const valido = (p: Pontos) => chaves.every(c => Number.isFinite(p[c]?.x) && Number.isFinite(p[c]?.y))
    && m.pecas.every(({ marcos }) => marcos.every((x, i) => marcos.slice(0, i).every(y => dist(p[x], p[y]) > 0)))
  const plano: Planejador = {
    chaves,
    reduzir: p => ({ p, escolha: escolhaReducao('Marcada por você', 'O molde usa a posição reduzida indicada nos marcos, sem simular outra redução.') }),
    planejar: (p, mm, _o, _sao, ctx) => {
      if (!ctx.medido || !(mm > 0) || !valido(p)) return null
      const impl = pontos(p)
      return {
        impl, opcoes: { marcado: 1 }, resumo: medidas(impl, mm),
        escolhas: [
          { rot: 'Técnica selecionada', valor: m.tecnica, fonte: m.fonte, regra: m.regra },
          { rot: 'Extensão', valor: 'Entre os pontos marcados', fonte: null, regra: 'Contorno em projeção, sem tamanho de catálogo. ' + SEM_FONTE },
        ],
        avisos: [m.alerta, 'A medida em uma vista não define o comprimento real do implante. Confira nas demais incidências.'],
      }
    },
    rotuloSao: p => p[chaves[0]],
  }
  const desenho: Implante = {
    inicial: pontos(m.inicial), marcos: chaves.map(chave), opcoes: {},
    frase: 'Confira os comprimentos projetados e arraste as extremidades para ajustar o molde.',
    ocultos: o => o.marcado ? [] : chaves.map(chave),
    controles: () => null, medidas: (p, mm, o) => o.marcado ? medidas(p, mm) : [], aviso: () => m.alerta,
    desenho: (p, mm, k, o) => !!o.marcado && <>{m.pecas.map(peca => {
      const linha = contorno(p, peca)
      const a = linha[0], b = linha[linha.length - 1]
      const texto = peca.tipo === 'canulado' ? 'Ø ' + f1(diam.valor!) + ' × ' : ''
      return <g key={peca.nome} style={{ pointerEvents: 'none' }}>
        {peca.tipo === 'canulado'
          ? <Parafuso a={a} b={b} tipo="canulado" diamMm={diam.valor!} mmPx={mm} k={k} />
          : <Molde d={caminhoPts(linha, false)} k={k} cor={peca.tipo === 'placa' ? MOLDE.ciano : MOLDE.ambar} larg={peca.tipo === 'placa' ? 3 : 1.2} veu={0} />}
        <Etiqueta referencia="sem" p={soma(a, vec(6 * k, -10 * k))} k={k}>{texto}{f1(comprimentoProjetado(linha, mm))} mm</Etiqueta>
      </g>
    })}</>,
  }
  const implante = comPlanejar(desenho, plano)
  return {
    rota: m.rota, largura: 1000, altura: 1000, credito: '', imagens: [],
    semImagem: { titulo: m.vista, texto: m.instrucao, frase: m.vista },
    inicial: { calA: vec(50, 930), calB: vec(180, 930), ...m.inicial }, rotulos,
    etapas: [
      { titulo: 'Calibrar', acao: m.vista + '. Marque a referência de tamanho conhecido no plano do osso.', marcos: ['calA', 'calB'] },
      ...m.etapas, { titulo: 'Conferir', acao: 'Confira a redução e a escala.', marcos: [] },
    ],
    linhas: [['calA', 'calB', COR.calib]],
    medidas: (p, mm, medido) => medido && valido(p) ? medidas(pontos(p), mm) : [],
    curto: t => t,
    outroLado: { chaves, acao: 'Repita as marcas na mesma ordem no lado são da mesma imagem, com a mesma escala.' },
    implante: { ...implante, planejar: (p, mm, o, ctx) => {
      if (!valido(p)) return null
      const r = implante.planejar!(p, mm, o, ctx)
      // A redução já foi marcada na imagem. Não há uma segunda posição para alternar.
      if (r) r.opcoes.reducaoPlano = 0
      return r
    } },
  }
}

export const MOLDES_PROJECAO: Record<string, Config> = {
  'cotovelo:umero-distal': configurar({
    rota: 'cotovelo', vista: 'AP do cotovelo adulto com as duas colunas do úmero distal',
    instrucao: 'Use uma imagem calibrável com a redução já conferida. Para o molde paralelo, marque cada crista de proximal para distal.',
    inicial: { mA: vec(400, 190), mB: vec(360, 450), mC: vec(230, 690), lA: vec(600, 230), lB: vec(640, 460), lC: vec(770, 690), cap: vec(710, 750), tro: vec(310, 750) },
    rotulos: { mA: 'medial proximal', mB: 'meio da crista medial', mC: 'medial distal', lA: 'lateral proximal', lB: 'meio da crista lateral', lC: 'lateral distal', cap: 'capítulo', tro: 'tróclea' },
    etapas: [
      { titulo: 'Medial', acao: 'Na crista medial reduzida, marque o início, o meio da curva e o fim do molde.', marcos: ['mA', 'mB', 'mC'] },
      { titulo: 'Lateral', acao: 'Na crista lateral reduzida, marque o início, o meio da curva e o fim do molde.', marcos: ['lA', 'lB', 'lC'] },
      { titulo: 'Eixo', acao: 'Marque os extremos do eixo do capítulo à tróclea.', marcos: ['cap', 'tro'] },
    ],
    pecas: [
      { nome: 'Medial', tipo: 'placa', marcos: ['mA', 'mB', 'mC'] },
      { nome: 'Lateral', tipo: 'placa', marcos: ['lA', 'lB', 'lC'] },
      { nome: 'Eixo capítulo–tróclea', tipo: 'eixo', marcos: ['cap', 'tro'] },
    ],
    tecnica: 'Dupla placa paralela', fonte: 'RW39 e CA62, p. 2798', regra: 'As placas acompanham as cristas medial e lateral. A linha representa o eixo capítulo–tróclea.',
    alerta: 'RW39 e CA62 · conferir a fossa do olécrano, a cartilagem, os ligamentos colaterais, o nervo radial e a largura da tróclea. O AP não confirma o trajeto do parafuso.',
  }),
  'acetabulo:molde': configurar({
    rota: 'acetabulo', vista: 'AP da pelve com o anel inteiro e os dois acetábulos',
    instrucao: 'Abra uma imagem calibrável com redução conferida. O molde acompanha a borda pélvica. Para avaliar corredores ósseos é necessária TC.',
    inicial: { bordaA: vec(130, 210), bordaB: vec(240, 480), bordaC: vec(460, 700) },
    rotulos: { bordaA: 'borda pélvica posterior', bordaB: 'meio da curva', bordaC: 'borda pélvica anterior' },
    etapas: [{ titulo: 'Borda pélvica', acao: 'Na borda pélvica reduzida, marque o início posterior do molde, o meio da curva e o fim anterior.', marcos: ['bordaA', 'bordaB', 'bordaC'] }],
    pecas: [{ nome: 'Borda pélvica', tipo: 'placa', marcos: ['bordaA', 'bordaB', 'bordaC'] }],
    tecnica: 'Placa de reconstrução de 3,5 mm', fonte: 'RW51', regra: 'Molde curvo sobre a borda pélvica, sem trajetórias de parafusos.',
    alerta: 'RW51 · conferir em várias incidências. A radiografia não exclui parafuso intra-articular. Avaliar corredores na TC. Atenção ao ciático, à corona mortis e aos vasos ilíacos externos.',
  }),
  'calcaneo:lingua': configurar({
    rota: 'calcaneo', vista: 'Perfil do calcâneo inteiro com tuberosidade e processo anterior',
    instrucao: 'Molde da técnica de Tornetta para o padrão em língua já identificado por você. Use um perfil com redução conferida e escala.',
    inicial: { tubSup: vec(850, 360), tubInf: vec(850, 620), antSup: vec(220, 400), antInf: vec(220, 580) },
    rotulos: { tubSup: 'tuberosidade superior', tubInf: 'tuberosidade inferior', antSup: 'processo anterior superior', antInf: 'processo anterior inferior' },
    etapas: [
      { titulo: 'Tuberosidade', acao: 'Na tuberosidade reduzida, marque as entradas superior e inferior.', marcos: ['tubSup', 'tubInf'] },
      { titulo: 'Processo anterior', acao: 'No processo anterior, marque o limite de cada linha, primeiro o superior e depois o inferior.', marcos: ['antSup', 'antInf'] },
    ],
    pecas: [{ nome: 'Superior', tipo: 'canulado', marcos: ['tubSup', 'antSup'] }, { nome: 'Inferior', tipo: 'canulado', marcos: ['tubInf', 'antInf'] }],
    tecnica: 'Língua · dois canulados de ' + f1(diam.valor!) + ' mm', fonte: diam.fonte, regra: 'Da tuberosidade ao processo anterior, conforme a técnica selecionada.',
    alerta: 'RW67 · conferir a pele posterior, o alinhamento em varo e a relação com a faceta posterior. O perfil não confirma a posição na axial.',
  }),
}

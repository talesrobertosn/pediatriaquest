import { alertaCobb } from '../laudo/criteriosColuna'
/** Cobb coronal. A sugestão compara platôs marcados, sem inferir níveis, implantes ou correção. */
import { anguloCobb, inclinacaoPlato, ladoConvexoNaImagem, REFERENCIAS_COLUNA, sugerirTerminais, type Plato } from '../../nucleo/coluna'
import { medio, vec, type Vec } from '../../nucleo/geometria'
import { aj } from '../ajuda'
import { f1 } from '../joelho/comum'
import { Etiqueta, Traco } from '../VisorSvg'
import type { Medida } from '../Tela'
import type { Config, Etapa } from './Fratura'
import { corEtapa } from './coresMarcar'
import { SegP } from './SegPergunta'

const FONTE = 'Tachdjian, 6ª ed., cap. 9, p. 143–144 · Campbell, 15ª ed., cap. 40'
const [min, max] = REFERENCIAS_COLUNA.erroMedidaCobbGraus.faixas[0].faixa!
const ERRO = `Erro de medida de ${min} a ${max}° (Campbell, cap. 40)`
const idsDosPlatos = (comparar: boolean) => comparar ? ['v1s', 'v1i', 'v2s', 'v2i', 'v3s', 'v3i'] : ['sup', 'inf']
const PARES = [{ v: 12, r: '1 e 2' }, { v: 13, r: '1 e 3' }, { v: 23, r: '2 e 3' }]
type Pontos = Record<string, Vec>
type Leitura = { erro: string } | { sugestao: string } | {
  sup: Plato; inf: Plato; valor: number; par?: string; corSup: string; corInf: string
}

function ler(p: Pontos, comparar: boolean, escolha = 0): Leitura {
  const ids = idsDosPlatos(comparar)
  const platos = ids.map(id => ({ a: p[id + 'A'], b: p[id + 'B'] }))
  if (platos.some(x => !x.a || !x.b || !Number.isFinite(inclinacaoPlato(x)))) return { erro: 'Confira os dois cantos de cada platô.' }
  const altura = platos.map(x => medio(x.a, x.b).y)
  if (altura.some((y, i) => i > 0 && y <= altura[i - 1])) return { erro: 'Confira a ordem dos platôs, de cima para baixo.' }
  let a = 0, b = 1
  const par = PARES.find(x => x.v === escolha)
  if (comparar) {
    if (!par) {
      const sup = platos.filter((_, i) => i % 2 === 0).map(inclinacaoPlato)
      const inf = platos.filter((_, i) => i % 2 === 1).map(inclinacaoPlato)
      const s = sugerirTerminais(sup, inf)
      if (!s || s.sup === s.inf || s.cobb === 0) return { erro: 'Sem sugestão entre vértebras distintas. Confira os platôs e escolha o par.' }
      return { sugestao: `${s.sup + 1} e ${s.inf + 1}` }
    }
    a = 2 * (Math.floor(par.v / 10) - 1)
    b = 2 * (par.v % 10 - 1) + 1
  }
  const sup = platos[a], inf = platos[b]
  return { sup, inf, valor: anguloCobb(sup, inf), par: comparar ? par?.r : undefined, corSup: corEtapa(a), corInf: corEtapa(b) }
}

function medidas(l: Leitura): Medida[] {
  if ('erro' in l) return [{ rot: 'Cobb', val: '—', nota: l.erro }]
  if ('sugestao' in l) return [{ rot: 'Par sugerido', val: l.sugestao, nota: 'Confira e escolha o par para medir.', mais: FONTE + ' · conferir' }]
  const lado = ladoConvexoNaImagem(l.sup, l.inf)
  return [
    { rot: 'Cobb', val: f1(l.valor), un: '°', destaque: true, ajuda: aj('coluna', 'cobb'),
      atencao: alertaCobb(l.valor),
      nota: (lado ? `Convexidade à ${lado} da imagem` : 'Platôs paralelos') + ' · entre observadores, 7,2°',
      mais: `Morrissy et al., 1990, p. 320. Com as mesmas vértebras terminais, a variação cai para 6,3°. Registre os níveis e compare na mesma incidência. O ângulo isolado não define conduta. ${ERRO} · ${FONTE} · conferir` },
    ...(l.par ? [{ rot: 'Terminais escolhidas', val: l.par, nota: 'Ordem de marcação, de cima para baixo.' }] : []),
  ]
}

function tracado(l: Leitura, k: number) {
  if (!('valor' in l)) return null
  const prolongar = ({ a, b }: Plato, cor: string) => {
    const x = (b.x - a.x) * 0.6, y = (b.y - a.y) * 0.6
    return <Traco a={vec(a.x - x, a.y - y)} b={vec(b.x + x, b.y + y)} k={k} cor={cor} larg={2} tracejado />
  }
  const direita = l.sup.a.x > l.sup.b.x ? l.sup.a : l.sup.b
  return <>{prolongar(l.sup, l.corSup)}{prolongar(l.inf, l.corInf)}
    <Etiqueta referencia={['coluna', 'cobb']} p={vec(direita.x + 14 * k, direita.y - 12 * k)} k={k} cor={l.corSup}>{f1(l.valor)}°</Etiqueta></>
}

export function configurarCobb(comparar = false): Config {
  const inicial: Pontos = { calA: vec(60, 1540), calB: vec(220, 1540) }
  const etapas: Etapa[] = [{ titulo: 'Calibrar', acao: 'O ângulo dispensa escala.', marcos: ['calA', 'calB'] }]
  const linhas: Config['linhas'] = [['calA', 'calB', '#7fd3ff']]
  const rotulos: Record<string, string> = {}
  const ids = idsDosPlatos(comparar)
  ids.forEach((id, i) => {
    const superior = i % 2 === 0, face = superior ? 'superior' : 'inferior'
    const n = Math.floor(i / 2) + 1
    const titulo = comparar ? `${n}ª vértebra · platô ${face}` : superior ? 'Terminal de cima' : 'Terminal de baixo'
    const alvo = comparar ? `da ${n}ª vértebra` : `da vértebra terminal ${superior ? 'de cima' : 'de baixo'}`
    const a = id + 'A', b = id + 'B'
    // Coordenadas de inicialização do visor, sem valor clínico. A imagem própria começa sem pontos confirmados.
    const y = 420 + i * (comparar ? 140 : 700)
    inicial[a] = vec(380, y); inicial[b] = vec(620, y)
    etapas.push({ titulo, vista: 'PA', acao: `Marque os dois cantos do platô ${face} ${alvo}.`, marcos: [a, b] })
    rotulos[a] = `${titulo}, canto 1`; rotulos[b] = `${titulo}, canto 2`
    linhas.push([a, b, corEtapa(i)])
  })
  etapas.push({ titulo: 'Conferir', acao: 'Confira os platôs e a convexidade na imagem.', marcos: [] })
  return {
    rota: 'coluna', largura: 1000, altura: 1600, imagens: [], credito: '', inicial, etapas, linhas, rotulos,
    semImagem: { titulo: 'Abra a panorâmica da coluna em pé', texto: 'Vista frontal, de preferência PA, da cervical até as cristas ilíacas. Inclua toda a curva.',
      frase: 'Use a radiografia frontal da coluna inteira em pé. O ângulo dispensa calibração.' },
    semMarcador: 'O ângulo de Cobb dispensa escala.',
    opcoes: comparar ? { par: 0 } : {},
    controlesMarcar: (o, set) => <>
      {comparar && <SegP cheio pergunta="Quais terminais você confirma?" opcoes={[{ v: 0, r: 'Sugerir' }, ...PARES]}
        valor={o.par ?? 0} aoMudar={par => set({ ...o, par })} />}
      <p className="v-nota">{comparar ? 'Marque os dois platôs de cada uma das três vértebras, de cima para baixo. A sugestão compara as inclinações. Confira o par.' : 'Em cada ponta da curva, escolha a vértebra mais inclinada para a concavidade.'} Se o metal esconder um platô, confira se é possível identificar as bordas.</p>
      <p className="v-nota">{ERRO}. {FONTE} <span className="v-conferir">conferir</span></p>
    </>,
    medidas: (p, _mm, _medido, o) => medidas(ler(p, comparar, o.par)),
    laudoPendente: ms => !ms.some(m => m.ajuda?.id === 'cobb' && m.un === '°' && m.val !== '—'),
    extras: (p, _mm, k, _passo, _etapa, _medido, o) => tracado(ler(p, comparar, o.par), k),
    curto: t => t.replace('Terminal de cima', 'Cima').replace('Terminal de baixo', 'Baixo').replace('ª vértebra · platô ', 'ª '),
    comparar: { href: '#/coluna', rot: 'Voltar ao perfil lombar (espondilolistese)' },
  }
}

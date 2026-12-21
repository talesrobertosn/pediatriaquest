import type { LinhaLaudo, ResultadoLaudo } from './avaliar'
import type { Fonte } from './tipos'

export type EstadoCriterio = 'dentro' | 'fora' | 'conferir' | 'pendente' | 'contexto'
export interface Criterio {
  titulo: string
  valor: string
  referencia: string
  estado: EstadoCriterio
  fontes: Fonte[]
}
export interface Complementos {
  rotacao?: number
  sagital?: number
  encurtamento?: number
}

const comparar = (passa: boolean): EstadoCriterio => passa ? 'dentro' : 'fora'

/** Compara a grandeza descrita pela fonte, sem somar critérios nem escolher tratamento.
 * Referências só entram quando o laudo identifica livro, capítulo e página. */
export function criteriosTratamento(r: ResultadoLaudo, contexto: Record<string, string>, extra: Complementos = {}): Criterio[] {
  const lista: Criterio[] = []
  if (r.posOp) return lista
  const linha = (id: string) => r.linhas.find(l => l.id === id && !l.posOp)
  const incluir = (titulo: string, valor: string, referencia: string, estado: EstadoCriterio, ids: string[]) => {
    const fontes = ids.map(id => r.dados.fontes[id])
    if (!fontes.length || fontes.some(f => !f?.livro || !f.capitulo || !(f.pagLivro || f.pagPdf))) return
    lista.push({ titulo, valor, referencia, estado, fontes })
  }
  const num = (l?: LinhaLaudo) => l && !l.aproximado && !l.emDiametros && /^[+−-]?\d+(?:[,.]\d+)?$/.test(l.val.trim()) && l.num != null && Number.isFinite(l.num) ? l.num : undefined
  const medida = (id: string, unidade: string, referencia: string, analisar: (x: number) => EstadoCriterio, ...fontes: string[]) => {
    const l = linha(id)
    if (!l || l.un !== unidade) return
    const x = num(l)
    incluir(l.rot, (l.aproximado ? '≈ ' : '') + l.val + ' ' + l.un,
      l.aproximado ? 'Calibre a imagem. ' + referencia : referencia,
      x === undefined ? 'pendente' : l.limitrofe ? 'conferir' : analisar(x), fontes)
  }
  const classe = (id: string, texto: string, ...fontes: string[]) => {
    const c = r.classificacoes.find(x => x.def.id === id)
    if (!c) return
    const valor = c.def.classes.find(x => x.id === c.escolhida)?.rotulo
    incluir(c.def.nome, valor ?? 'Escolha na classificação', texto, valor ? 'contexto' : 'pendente', fontes)
  }
  const informado = (titulo: string, x: number | undefined, texto: string, fn: (x: number) => EstadoCriterio, fonte: string, unidade = '°') => {
    const valido = x != null && Number.isFinite(x) && x >= 0
    incluir(titulo, valido ? x.toLocaleString('pt-BR', { maximumFractionDigits: 20 }) + unidade : 'Sem medida', texto, valido ? fn(x) : 'pendente', [fonte])
  }
  switch (r.dados.ferramenta) {
    case 'tornozelo': {
      const teto = linha('2.2-espaco-superior')
      const superior = teto?.un === 'mm' ? num(teto) : undefined
      const vista = contexto.incidencia
      if (vista === 'estresse') {
        medida('2.1-espaco-medial', 'mm', 'Estresse até 4 mm. Um corte isolado não comprova estabilidade.', x => x < 0 ? 'pendente' : comparar(x <= 4), 'campbell15-59-3328', 'rwa10-65-3310')
      } else {
        medida('2.1-espaco-medial', 'mm', `Na mortalha, abaixo de 5 mm e até 2 mm acima do superior (${superior == null ? 'pendente' : superior.toLocaleString('pt-BR') + ' mm'}). Confirme a incidência e a carga. A medida isolada não comprova estabilidade.`,
          x => vista !== 'mortalha' || superior == null || superior < 0 || x < 0 ? 'pendente' : comparar(x < 5 && x <= superior + 2), 'rwa10-65-3304', 'rwa10-65-3310')
      }
      classe('weber', 'A, B e C descrevem o nível da fíbula em relação à sindesmose. Verifique também a congruência da mortalha e a lesão medial.', 'campbell15-59-3322', 'rwa10-65-3304')
      break
    }
    // O planalto tem comparação própria após confirmar o padrão lateral e marcar os lábios do traço.
    case 'colo-do-femur':
      medida('2.3-pauwels', '°', 'A inclinação descreve o traço. O app usa a perpendicular à diáfise. Confira a rotação antes de classificar por Pauwels.', () => 'contexto', 'campbell15-60-3431')
      medida('2.4-tilt-posterior', '°', 'Confira a orientação do perfil. A estimativa com cordas livres não reproduz integralmente o protocolo de Palm. Sem comparação automática.', () => 'contexto', 'campbell15-60-3431')
      classe('garden', 'I e II sem desvio, III e IV com desvio. A concordância entre os estágios é baixa. Considere idade e condição clínica.', 'campbell15-60-3431', 'campbell15-60-3434')
      break
    case 'transtrocanterica':
      medida('2.5-lwt', 'mm', 'Confira a integridade da parede lateral. A espessura isolada não estabelece estabilidade.', () => 'contexto', 'campbell15-60-3453')
      classe('ao-ota', 'O Campbell descreve 31A3 e muitas 31A2 como instáveis. Confirme o padrão do traço e a parede lateral.', 'campbell15-60-3449', 'campbell15-60-3454')
      break
    case 'diafises-haste':
      if (contexto.osso === 'tíbia') {
        const fonte = 'rwa10-63-3182'
        medida('2.4-desvio-angular', '°', 'Tíbia no AP, varo ou valgo abaixo de 5°.', x => comparar(Math.abs(x) < 5), fonte)
        informado('Encurtamento da tíbia', extra.encurtamento, 'Abaixo de 10 a 12 mm conforme o autor. Use o encurtamento anatômico medido à parte. A diferença dos trajetos de haste na AP não serve para esta comparação.', x => x < 10 ? 'dentro' : x < 12 ? 'conferir' : 'fora', fonte, ' mm')
        informado('Angulação no perfil', extra.sagital, 'Tíbia, abaixo de 5 a 10° conforme o autor.', x => x < 5 ? 'dentro' : x < 10 ? 'conferir' : 'fora', fonte)
        informado('Diferença de rotação', extra.rotacao, 'Tíbia, de 0 a 10°.', x => comparar(x <= 10), fonte)
      } else if (contexto.osso === 'fêmur') {
        medida('2.4-desvio-angular', '°', 'Fêmur na AP, até 5°. Referência de alinhamento após fixação. Confira também o perfil.', x => comparar(Math.abs(x) <= 5), 'rwa10-57-2849')
        informado('Angulação no perfil', extra.sagital, 'Fêmur, até 5° em cada plano após fixação.', x => comparar(x <= 5), 'rwa10-57-2849')
        informado('Diferença de rotação', extra.rotacao, 'Fêmur, até 15° no livro. Jaarsma e colaboradores consideraram 15° ou mais em TC comparativa após haste (J Orthop Trauma, 2004, p. 403). Confira o método no limite.', x => x === 15 ? 'conferir' : comparar(x < 15), 'rwa10-57-2850')
      }
      break
    case 'umero-proximal':
      medida('2.2-angulacao-neer', '°', 'Neer considera desvio de pelo menos 1 cm ou angulação de pelo menos 45° em cada segmento. O desvio da referência cabeça-diáfise na AP não classifica as partes.', () => 'contexto', 'rwa10-36-1336')
      break
    case 'clavicula':
      medida('2.1-encurtamento-hill', 'mm', 'O livro discute encurtamento de 1,5 a 2 cm como fator prognóstico. A projeção pode superestimar a sobreposição de Hill. Confira a posição.', () => 'contexto', 'rwa10-34-1196', 'rwa10-34-1197')
      medida('2.3-encurtamento-lazarides', 'mm', 'Compare os lados em incidência simétrica. Pode haver assimetria prévia. A diferença de comprimento não equivale à sobreposição de Hill.', () => 'contexto', 'rwa10-34-1197')
      medida('2.4-desvio-larguras', 'larguras', 'No algoritmo, o desvio supera uma largura da diáfise. Confira a projeção.', x => x < 0 ? 'pendente' : comparar(x <= 1), 'rwa10-34-1220')
      break
    case 'escafoide':
      medida('2.2-desvio-foco', 'mm', 'Cooney descreve desvio acima de 1 mm entre os sinais de instabilidade. O degrau e o afastamento na PA são componentes projetadas. Confira o alinhamento e o desvio em outros planos.', () => 'contexto', 'green7-16-735')
      break
    case 'supracondiliana-infantil': {
      const l = linha('2.4-linha-umeral-anterior')
      if (l) incluir(l.rot, l.val, 'No perfil verdadeiro, a linha umeral anterior atravessa o capítulo. A posição varia com a idade. Confira a ossificação e a sobreposição dos côndilos.', /^Terço /.test(l.val) ? 'dentro' : /^(Atrás|À frente)/.test(l.val) ? 'fora' : 'pendente', ['rwc10-14-1335', 'rwc10-14-1288'])
      medida('2.1-baumann', '°', 'Com a perpendicular à diáfise, cerca de 9 a 26°. Compare com o outro lado.', x => comparar(x >= 9 && x <= 26), 'rwc10-14-1288')
      classe('gartland', 'Tipo I abaixo de 2 mm. No tipo II, confira a cortical posterior. Cominuição medial pode causar varo mesmo com pouco desvio.', 'rwc10-14-1296', 'rwc10-14-1297', 'rwc10-14-1328')
      break
    }
    case 'olecrano':
      medida('2.2-fracao-incisura', '%', 'A fração da incisura não equivale à quantidade de osso ressecado. Confira o desvio e a estabilidade do cotovelo.', () => 'contexto', 'rwa10-40-1694')
      classe('mayo', 'Mayo I sem desvio, II desviada e estável, III instável. O livro descreve tratamento sem cirurgia quando não há desvio ou em idosos com comorbidades. Confira a congruência umeroulnar e o mecanismo extensor.', 'rwa10-40-1692', 'rwa10-40-1694')
      break
  }
  return lista
}

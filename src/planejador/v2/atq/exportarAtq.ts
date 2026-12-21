import type { Avaliacao, Plano } from '../../nucleo/plano'
import { desenhar } from './desenhoCatalogo'
import { CORES, type Camada, type EstiloImplante, type Vista } from '../../ui/desenho'
import { baixarJpeg, baixarLaudo, type FormatoLaudo } from '../exportar'
import { avaliarLaudo, fmt, fonteCurta, rotStatus, unidade } from '../laudo/avaliar'
import { ehPosOp, laudoDe } from '../laudo/dados'
import type { MedidaLida } from '../laudo/tipos'

interface DadosAtq {
  chave: string
  plano: Plano
  av: Avaliacao
  medidas: MedidaLida[]
  exemploEscala: boolean
  textoFora: string[]
}

/** Mesmos cartões da tela em qualquer etapa, inclusive quando o usuário ainda não abriu Conferir. */
export function resumoAtq({ chave, plano, av, medidas, exemploEscala, textoFora }: DadosAtq) {
  const dados = laudoDe(chave), posOp = ehPosOp(chave)
  const escala = exemploEscala ? 'Escala de exemplo · milímetros aproximados' : plano.calibracao.descricao
  const titulo = `${dados?.titulo ?? 'Artroplastia total do quadril'} · ${plano.nome} · lado ${plano.lado === 'D' ? 'direito' : 'esquerdo'}`
  const { cupula: c, haste: h } = plano
  const cupula = c && `Cúpula ${c.tamanho}`
  const haste = h && `Haste ${h.tamanho} ${h.variante === 'std' ? 'Padrão' : 'Alto'}`
  const implantes = [c && `${cupula}, ${fmt(c.inclinacao)}°`, h && `${haste}, cabeça ${fmt(h.cabecaMm)} mm`].filter(Boolean).join(' · ')
  const offset = posOp ? av.pre[plano.lado].offsetGlobalMm : av.reducao?.offsetGlobalMm
  const cobertura = av.cupula?.coberturaLateralPct
  const extras = [
    offset != null && `Offset global ${fmt(offset)} ${av.unidade}`,
    cobertura != null && `Cobertura lateral (2D) ${fmt(cobertura, 0)}%`,
  ].filter(Boolean).join(' · ')
  const validas = medidas.filter(m => m.val !== '—' && (av.calibrada || m.un !== 'mm'))
  const finais = validas.filter(m => m.id !== 'inclinacao-cupula').map(m => `${m.rot} ${m.val}${unidade(m.un ?? '')}`).join(' · ')
  const jpeg = [`OrtoQuestões Planejador · ${titulo} · uso educacional`, implantes, finais, extras, escala, ...textoFora].filter(Boolean)

  const pdf = [posOp ? 'Avaliação pós-operatória' : 'Planejamento da ATQ', escala, implantes, extras, ...textoFora].filter(Boolean)
  if (dados && validas.length) {
    const r = avaliarLaudo(dados, validas, { escalaExemplo: exemploEscala, posOp })
    const fontes = new Set<string>()
    for (const l of r.linhas) {
      for (const id of l.def?.fontes ?? []) if (dados.fontes[id]) fontes.add(fonteCurta(dados.fontes[id]))
      const status = rotStatus(l.status)
      const faixa = l.faixaTexto.startsWith(status) ? l.faixaTexto : [status, l.faixaTexto].filter(Boolean).join(', ')
      pdf.push(`${l.rot} ${l.val}${unidade(l.un)} — ${faixa}`)
    }
    pdf.push((r.posOp ?? r).sintese.frase)
    const classes = r.classificacoes.flatMap(c => c.def.classes.filter(k => k.id === c.valor).map(k => `${c.def.nome} — ${k.rotulo}`))
    pdf.push(classes.length ? `Classificação sugerida · ${classes.join(', ')}` : 'Sem classificação definida para estas medidas')
    if (fontes.size) pdf.push(`Fontes · ${[...fontes].join(' / ')}`)
  } else pdf.push('Sem medidas para avaliar. Confira a calibração e os marcos.')
  return { titulo, jpeg, pdf, cupula, haste }
}

interface Exportacao extends DadosAtq {
  imagem: { fonte: CanvasImageSource; w: number; h: number }
  camada: Camada
  estilo: EstiloImplante
  vista: Vista
  credito?: string
  linhas: string[]
}

export function exportarAtq(d: Exportacao, formato?: FormatoLaudo) {
  const { imagem, plano, av, camada, estilo, vista, credito } = d
  const { titulo, pdf, cupula, haste } = resumoAtq(d)
  const nome = `planejamento-atq-${plano.id}`
  const largura = Math.max(1800, imagem.w), escala = largura / imagem.w
  const altura = Math.round(imagem.h * escala)
  // A haste reconstruída acompanha a mesma translação aplicada no visor.
  const t = camada === 'reconstrucao' && av.reducao ? av.reducao.translacaoMm : { x: 0, y: 0 }
  const k = plano.calibracao.mmPorPx
  const chamadas = []
  if (!plano.catalogoAtq && camada !== 'original' && cupula && plano.cupula) chamadas.push({ texto: cupula, cor: CORES.cupula, ...plano.cupula.centro })
  if (!plano.catalogoAtq && camada !== 'original' && haste && plano.haste) chamadas.push({ texto: haste, cor: CORES.haste, x: plano.haste.origem.x + t.x / k, y: plano.haste.origem.y + t.y / k })
  const visiveis = chamadas.filter(p => p.x >= 0 && p.x <= imagem.w && p.y >= 0 && p.y <= imagem.h).sort((a, b) => a.y - b.y)
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d')!
  const fs = Math.round(largura / 62), font = `700 ${fs}px system-ui, sans-serif`
  ctx.font = font
  const margem = visiveis.length ? Math.ceil(Math.max(...visiveis.map(p => ctx.measureText(p.texto).width)) + fs * 2) : 0
  const esquerda = plano.lado === 'D', x = esquerda ? margem : 0
  cv.width = largura + margem; cv.height = Math.max(altura, visiveis.length * fs * 3)
  const y = (cv.height - altura) / 2
  const dpr = largura / 1000
  desenhar(ctx, imagem.fonte, imagem, { a: escala / dpr, b: 0, c: 0, d: escala / dpr, e: x / dpr, f: y / dpr }, dpr, plano, av,
    { camada, opacidadeImplantes: 0.95, ladoOperado: plano.lado, mostrarMedidas: false, ocultarMarcos: true, marcosDiscretos: true, estiloImplante: estilo }, vista)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = esquerda ? 'right' : 'left'
  visiveis.forEach((p, i) => {
    const borda = esquerda ? margem : largura, linha = cv.height * (i + 1) / (visiveis.length + 1)
    ctx.beginPath(); ctx.moveTo(borda, linha); ctx.lineTo(x + p.x * escala, y + p.y * escala)
    ctx.strokeStyle = '#05080a'; ctx.lineWidth = fs / 5; ctx.stroke()
    ctx.strokeStyle = p.cor; ctx.lineWidth = fs / 10; ctx.stroke()
    ctx.fillStyle = p.cor; ctx.fillText(p.texto, borda + (esquerda ? -fs : fs), linha)
  })
  const linhas = [...d.linhas.slice(1), ...(plano.catalogoAtq ? [] : pdf).filter(t => /^(Classificação sugerida|Sem classificação definida|Fontes ·)/.test(t))]
  if (formato) baixarLaudo({ formato, fonte: cv, w: cv.width, h: cv.height, titulo, linhas, credito, nome, laudo: true, catalogo: !!plano.catalogoAtq,
    cores: { 'Tamanho da cúpula': CORES.cupula, 'Inclinação da cúpula': CORES.cupula, Haste: CORES.haste, Cabeça: CORES.haste, Cobertura: CORES.cupula, Offset: CORES.haste, Discrepância: CORES.linha } })
  else baixarJpeg(cv, { largura: cv.width, altura: cv.height, linhas: [d.linhas[0], ...linhas], nome, credito })
}

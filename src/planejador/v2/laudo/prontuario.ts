/**
 * "Copiar para o prontuário": texto limpo, em português, para a evolução do paciente. Sem dado de paciente (o app
 * não tem nenhum): data, incidência, lado, medidas, conclusão e o aviso de escala quando há. Puro, testado.
 */
import { referenciaMedida, textoReferencia } from './referencias'
import { alertaGota, rotStatus, unidade, type LinhaLaudo, type ResultadoLaudo } from './avaliar'

export interface OpcoesTexto {
  data: Date; incidencia?: string; lado?: '' | 'D' | 'E'; completo?: boolean; pos?: boolean
  /** implantes e tamanhos do modo Planejar, já em texto ("Parafuso 85 mm") */
  implantes?: string[]
  /** linhas extras já prontas (ex.: planejado × realizado da ATQ) */
  extras?: string[]
  /** linha da orientação pelos critérios (criterios.ts), quando houver */
  criterios?: string
}

export const dataBr = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
const ponto = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`)

/** A mesma referência acompanha o resultado na tela, no texto curto e no completo. */
function entradaReferencia(l: LinhaLaudo) {
  return {
    id: l.id ?? undefined, rot: l.rot, val: l.val, valorExato: l.num ?? undefined, un: l.un, nota: l.nota, faixa: l.chaveFaixa,
  }
}

export function referenciaLinha(chave: string, l: LinhaLaudo): string {
  return textoReferencia(chave, entradaReferencia(l), l.aproximado || l.emDiametros)
}

/** A faixa ilustrada só vale quando a mesma técnica tem fonte e permite comparação. */
export function podeCompararLinha(chave: string, l: LinhaLaudo): boolean {
  if (l.aproximado || l.emDiametros || l.num === null) return false
  return !!referenciaMedida(chave, entradaReferencia(l)).estado
}

function medidaBase(l: LinhaLaudo, lados: number, sep: string): string {
  const lado = l.lado && lados > 1 ? ` ${l.lado}` : ''
  return l.texto ? `${l.sigla}${lado}${sep}${l.texto.toLowerCase()}` : `${l.sigla}${lado}${sep}${l.val}${unidade(l.un)}${l.aproximado ? ' (aprox.)' : ''}`
}

const AVISO_MEDICO = 'a conferir pelo médico'
/** Linhas opcionais comuns aos dois tamanhos (implantes, planejado × realizado, critérios). */
function linhasExtras(o: OpcoesTexto): string[] {
  return [...(o.implantes?.length ? [ponto(`Implante planejado: ${o.implantes.join(', ')}`)] : []), ...(o.extras ?? []).map(ponto), ...(o.criterios ? [o.criterios] : [])]
}

export interface EntradaGenerica {
  data: Date
  /** "joelho em radiografia curta", "osteotomia do joelho" */
  titulo: string
  lado?: '' | 'D' | 'E'
  incidencia?: string
  /** cada medida já escrita ("aLDFA: 85,3°"); vazia = nenhuma marcada */
  medidas: string[]
  classificacoes?: string[]
  implantes?: string[]
  extras?: string[]
  /** "escala de exemplo, milímetros aproximados" etc. */
  escala?: string
  criterios?: string
}
/** Módulos sem laudo com faixas (osteotomia, joelho curto, hexápode…): mesmo formato, só com o que a tela mediu. */
export function textoProntuarioGenerico(e: EntradaGenerica): string {
  const lado = e.lado === 'D' ? ', lado direito' : e.lado === 'E' ? ', lado esquerdo' : ''
  const tit = /^[A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]/.test(e.titulo) ? e.titulo.charAt(0).toLowerCase() + e.titulo.slice(1) : e.titulo
  const cab = `RX ${e.incidencia ? `${tit}, ${e.incidencia}` : tit}${lado} (${dataBr(e.data)}).`
  const medidas = e.medidas.length ? e.medidas.map(ponto).join(' ') : 'Medidas não avaliadas (nenhuma marcada).'
  return [cab, medidas, ...(e.classificacoes ?? []).map((c) => ponto(`Classificação: ${c}`)), ...linhasExtras({ data: e.data, implantes: e.implantes, extras: e.extras, criterios: e.criterios }),
    `Medidas no OrtoQuestões Planejador${e.escala ? ` (${e.escala})` : ''}, ${AVISO_MEDICO}.`].join(' ')
}

export function textoProntuario(r: ResultadoLaudo, o: OpcoesTexto): string {
  const pos = !!(o.pos && r.posOp)
  const tituloPos = r.dados.posOperatorio?.titulo ?? 'Avaliação pós-operatória', ehPos = pos && /pós/i.test(tituloPos)
  const dupla = pos && r.sintese.frase !== r.posOp!.sintese.frase && r.linhas.some((l) => l.primaria && !l.posOp && l.def)
  const lado = o.lado === 'D' ? ', lado direito' : o.lado === 'E' ? ', lado esquerdo' : ''
  // só a incidência, sem a técnica entre parênteses ou depois do ponto e vírgula
  const inc = (o.incidencia ?? r.dados.incidencia ?? r.dados.titulo).split(/\s*[(;]/)[0].replace(/[.,]$/, '').trim()
  const minus = /^[A-ZÁÉÍÓÚ][a-záéíóúâêôãõç]/.test(inc) ? inc.charAt(0).toLowerCase() + inc.slice(1) : inc
  const cab = `RX${ehPos ? ' pós-operatório,' : ''} ${minus}${lado} (${dataBr(o.data)})`
  // No texto curto, o limite de dez nunca exclui um achado alterado ou limítrofe.
  const marcadas = r.linhas.filter((l) => l.num !== null || l.texto)
  const principais = marcadas.filter(l => l.primaria)
  const achados = marcadas.filter(l => l.status === 'alterado' || l.status === 'limitrofe')
  const outras = [...principais, ...marcadas.filter(l => !l.primaria)].filter(l => !achados.includes(l)).slice(0, Math.max(0, 10 - achados.length))
  const usar = o.completo ? marcadas : marcadas.filter(l => achados.includes(l) || outras.includes(l))
  const extras = linhasExtras(o)
  const classifs = r.classificacoes.filter((c) => c.valor)
  const nomeClasse = (c: (typeof classifs)[number]) => {
    const k = c.def.classes.find((x) => x.id === c.valor)
    const nome = c.def.nome.replace(/\s*\(([^)]+)\)$/, ' $1')
    return `${nome}: ${k?.rotulo ?? c.valor}${c.escolhida ? ' (escolhida na imagem)' : ''}`
  }
  const escala = r.emDiametros ? 'distâncias em diâmetros do parafuso, sem calibração' : r.aproximado ? 'escala não medida, milímetros aproximados' : ''
  const rodape = `Medidas no OrtoQuestões Planejador${escala ? ` (${escala})` : ''}, ${AVISO_MEDICO}.`
  const concl = pos ? r.posOp!.sintese.frase : r.sintese.frase
  if (!o.completo) {
    // o nome curto da classificação numérica usada ("Coughlin"); a escolhida pela imagem já está na síntese
    const classe = classifs.map((c) => ponto(`Classificação ${c.escolhida ? 'escolhida' : 'sugerida'}: ${nomeClasse(c).replace(/ \(escolhida na imagem\)$/, '')}`))
    const min = concl.charAt(0).toLowerCase() + concl.slice(1)
    const conclusao = pos ? `${tituloPos}: ${min}` : r.sintese.daRegra ? `Compatível com ${min}` : `Conclusão: ${min}`
    const medidas = usar.length ? usar.map((l) => ponto(`${medidaBase(l, r.lados.length, ': ')} · ${referenciaLinha(r.dados.ferramenta, l)}`)).join(' ') : 'Medidas não avaliadas (nenhuma marcada).'
    return [`${cab}.`, medidas, ...classe, ponto(conclusao), ...extras, rodape].join(' ')
  }
  const linhas = [`${cab}.`, '', 'Medidas:']
  for (const l of usar) {
    const status = l.aproximado ? 'calibre para classificar'
      : alertaGota(l) ? 'conferir'
      : l.num !== null && !podeCompararLinha(r.dados.ferramenta, l) ? 'sem classificação'
      : l.faixaTexto || rotStatus(l.status)
    linhas.push(`- ${medidaBase(l, r.lados.length, ' ')}: ${status} · ${referenciaLinha(r.dados.ferramenta, l)}`)
  }
  linhas.push('', `${pos ? tituloPos : 'Conclusão'}: ${ponto(concl)}`)
  if (dupla) linhas.push(`Fratura e alinhamento: ${ponto(r.sintese.frase)}`)
  for (const c of classifs) linhas.push(`${nomeClasse(c)}${c.escolhida ? '' : ` (sugerida; ${c.motivo})`}.`)
  const descr = pos ? r.posOp!.conduta : r.conduta.filter((g) => g.casou).flatMap((g) => g.itens)
  if (descr.length) {
    linhas.push('', 'O que os livros descrevem (a decisão é clínica):')
    for (const i of descr.slice(0, 5)) linhas.push(`- ${i.texto}${i.fonte ? ` (${i.fonte.curta})` : ''}`)
  }
  if (o.implantes?.length) linhas.push(ponto(`Implante planejado: ${o.implantes.join(', ')}`))
  for (const x of [...(o.extras ?? []).map(ponto), ...(o.criterios ? [o.criterios] : [])]) linhas.push(x)
  linhas.push('', rodape)
  return linhas.join('\n')
}

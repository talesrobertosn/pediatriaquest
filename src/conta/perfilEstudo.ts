/**
 * Etapa de formação e provas de interesse: perguntadas no cadastro, editáveis
 * no perfil e pedidas uma única vez a quem já tinha conta. Ficam nos metadados
 * do usuário (user_metadata), como nome e serviço, e alimentam as estatísticas
 * do painel do administrador.
 *
 * As provas e os nomes vêm da especialidade (especialidade/ped.ts): este arquivo não escreve o nome de
 * nenhuma prova. O valor gravado de cada prova é o `id` dela na especialidade, mais "atualizacao".
 * O valor "especialista" é quem já tem o título (no Ped, o pediatra).
 */
import { ESPECIALIDADE } from '../especialidade'

const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1)
const minuscula = (t: string) => t.charAt(0).toLocaleLowerCase('pt-BR') + t.slice(1)
/** "Pediatra": quem já tem o título, com inicial maiúscula. */
const ESPECIALISTA = maiuscula(ESPECIALIDADE.profissional)

export type Situacao = 'residente' | 'r4' | 'especialista' | 'estudante' | 'outro'
export type AnoResidencia = 'r1' | 'r2' | 'r3'
/** O `id` de uma prova da especialidade, ou "atualizacao". */
export type ProvaInteresse = string

export const SITUACOES: Array<[Situacao, string]> = [
  ['residente', `Residente de ${ESPECIALIDADE.area}`],
  ['r4', 'Residente de área de atuação (R4 em diante)'],
  ['especialista', ESPECIALISTA],
  ['estudante', 'Estudante de medicina'],
  ['outro', 'Outro profissional'],
]

export const ANOS: Array<[AnoResidencia, string]> = [['r1', 'R1'], ['r2', 'R2'], ['r3', 'R3']]

export const PROVAS: Array<[ProvaInteresse, string, string]> = [
  ...ESPECIALIDADE.provas.map((p): [ProvaInteresse, string, string] => [p.id, p.curto, minuscula(p.descricao.replace(/\.$/, ''))]),
  ['atualizacao', 'Atualização', 'estudo sem prova marcada'],
]

/** Rótulo do botão de prova no perfil (hoje, o próprio rótulo curto da prova). */
export const rotuloBotaoProva = (p: string, rotulo = rotuloProva(p)) => rotulo

/** Rótulo curto da etapa, para listas e tabelas ("R2", "R4 / fellowship"…). */
export function rotuloEtapa(situacao?: string | null, ano?: string | null): string {
  if (situacao === 'residente') return ano ? ANOS.find(([v]) => v === ano)?.[1] ?? 'Residente' : 'Residente (ano não informado)'
  return ({ r4: 'R4 em diante', especialista: ESPECIALISTA, estudante: 'Estudante', outro: 'Outro' } as Record<string, string>)[situacao ?? ''] ?? 'Não informado'
}

export const rotuloProva = (p: string) => PROVAS.find(([v]) => v === p)?.[1] ?? p

/** Provas sugeridas para a etapa: a pessoa pode desmarcar e marcar outras. */
export function provasSugeridas(situacao: string, ano: string): ProvaInteresse[] {
  // Só o que é certo sem conhecer a pessoa: o residente da área estuda para a prova de título (a `base`)
  // e quem já tem o título, para se manter em dia. As outras etapas escolhem sozinhas.
  void ano
  if (situacao === 'residente') return ['base']
  if (situacao === 'especialista') return ['atualizacao']
  return []
}

/** Lê as provas dos metadados (lista; aceita texto solto de versões antigas). */
export function lerProvas(valor: unknown): ProvaInteresse[] {
  const lista = Array.isArray(valor) ? valor : typeof valor === 'string' && valor ? valor.split(',') : []
  return lista.map(String).filter((p): p is ProvaInteresse => PROVAS.some(([v]) => v === p))
}

/** Se o perfil já diz a etapa (com o ano, para residentes) e ao menos uma prova. */
export function perfilEstudoCompleto(meta: Record<string, unknown> | undefined | null): boolean {
  if (!meta) return false
  const situacao = String(meta.situacao ?? '')
  if (!situacao) return false
  if (situacao === 'residente' && !meta.ano_residencia) return false
  return lerProvas(meta.provas_interesse).length > 0
}

/**
 * Atalho de um toque para a etapa (aviso "Complete seu perfil"): cada botão já diz
 * a situação e, para residente, o ano. Mesmos valores gravados pelo formulário completo.
 */
export const ETAPAS_RAPIDAS: Array<{ id: string; rotulo: string; situacao: Situacao; ano: AnoResidencia | '' }> = [
  { id: 'estudante', rotulo: 'Estudante', situacao: 'estudante', ano: '' },
  { id: 'r1', rotulo: 'R1', situacao: 'residente', ano: 'r1' },
  { id: 'r2', rotulo: 'R2', situacao: 'residente', ano: 'r2' },
  { id: 'r3', rotulo: 'R3', situacao: 'residente', ano: 'r3' },
  { id: 'r4', rotulo: 'R4 em diante', situacao: 'r4', ano: '' },
  { id: 'especialista', rotulo: ESPECIALISTA, situacao: 'especialista', ano: '' },
  { id: 'outro', rotulo: 'Outro', situacao: 'outro', ano: '' },
]

/** Qual atalho corresponde ao que já está gravado ('' quando nenhum). */
export function etapaRapidaDe(situacao: string, ano: string): string {
  return ETAPAS_RAPIDAS.find((e) => e.situacao === situacao && (e.situacao !== 'residente' || e.ano === ano))?.id ?? ''
}

/** Até quantos locais de trabalho extras a pessoa informa, e o tamanho de cada nome. */
export const LOCAIS_MAXIMO = 8
export const LOCAL_TAMANHO = 80

/**
 * Outros hospitais ou serviços onde a pessoa trabalha, além do principal (campo
 * `locais_trabalho` dos metadados). Limpa espaços, tira vazios e repetidos (sem
 * diferença de maiúscula e acento) e o que for igual ao serviço principal.
 */
export function lerLocais(valor: unknown, principal = ''): string[] {
  const lista = Array.isArray(valor) ? valor : typeof valor === 'string' && valor ? valor.split(/[;\n]/) : []
  const chave = (t: string) => t.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
  const vistos = new Set<string>(principal.trim() ? [chave(principal)] : [])
  const saida: string[] = []
  for (const bruto of lista) {
    const texto = String(bruto ?? '').replace(/\s+/g, ' ').trim().slice(0, LOCAL_TAMANHO)
    if (texto.length < 2 || vistos.has(chave(texto))) continue
    vistos.add(chave(texto)); saida.push(texto)
    if (saida.length >= LOCAIS_MAXIMO) break
  }
  return saida
}

/** Para quem a pergunta é "onde trabalha" (e não "onde faz residência" ou "faculdade"). */
export const trabalhaComoEspecialista = (situacao: string) => situacao === 'especialista' || situacao === 'outro'


// Os passos do crachá ficam num arquivo leve, porque o App os consulta em toda página.
export * from './passosPerfil'

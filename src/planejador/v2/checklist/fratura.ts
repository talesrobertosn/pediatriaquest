import { modelosTT, modeloTT } from '../../nucleo/implantes/catalogo/transtrocanterica'
import type { Medida } from '../Tela'
import type { IdTamanho } from '../ensino/explicaTamanhos'
import { SEM_REFERENCIA, textoReferencia } from '../laudo/referencias'
import { material, type ChecklistPlano, type Lado, type Material } from './plano'

// Lista positiva. Distâncias anatômicas, estimativa AP e posição dos furos não são materiais.
const nomes: Partial<Record<IdTamanho, string>> = {
  'tt-haste-comp': 'Haste · comprimento', 'tt-haste-diam': 'Haste · diâmetro',
  'tt-cefalico': 'Parafuso cefálico', 'tt-cefalico-manual': 'Parafuso cefálico',
  'tt-bloqueio': 'Bloqueio', 'tt-placa-furos': 'Placa',
  'haste-conjunto': 'Haste · comprimento × diâmetro', 'haste-bloqueio': 'Bloqueios', 'haste-bloqueio-manual': 'Bloqueios',
  'umero-cabeca': 'Parafusos da cabeça', 'umero-parafusos': 'Parafusos', 'umero-diafise': 'Parafusos da diáfise',
  'colo-comprimentos': 'Parafusos canulados', 'colo-comprimentos-manual': 'Parafusos canulados',
  'rd-placa': 'Placa · largura × comprimento', 'rd-distais': 'Parafusos distais · estimativa', 'rd-diafise': 'Parafusos da diáfise · estimativa',
  'tz-placa': 'Placa', 'tz-parafusos': 'Parafusos', 'tz-sindesmose': 'Sindesmose', 'tz-sindesmose-manual': 'Sindesmose',
  'placa-molde': 'Placa', 'escafoide-parafuso': 'Parafuso', 'clav-placa': 'Placa superior',
  'clav-parafusos': 'Parafusos', 'banda-fios': 'Fios', 'mao-fios': 'Fios',
}

export function checklistFratura(chave: string, medido: boolean, lado: Lado, medidas: Medida[], opc: Record<string, number>): ChecklistPlano {
  const materiais: Material[] = []
  const transtrocanterica = chave.split(':')[0] === 'transtrocanterica'
  const tt = transtrocanterica && medidas.some(m => m.tamanho === 'catalogo-comprimento') && modeloTT(opc.modeloTT)
  if (tt && tt.tipo === opc.tipo) {
    const item = (m: typeof tt) => m.fabricante + ' · ' + m.linha + ' · ' + m.tamanho + ' · cód. ' + m.id
    const ordem = (m: typeof tt) => m.tipo === 0 ? m.diametroMm : m.furos
    const opcoes = modelosTT.filter(m => m.linha === tt.linha && m.tipo === tt.tipo).sort((a,b) => ordem(a) - ordem(b))
    materiais.push(material(tt.tipo === 0 ? 'Haste' : 'Placa', medido, item(tt), 'referência: ' + tt.fabricante + ', catálogo p. 5', opcoes.map(item)))
    const mm = medidas.some(m => m.tamanho === 'catalogo-parafuso') && tt.parafusos.find(n => n === opc.cefalicoMm)
    const referencia = textoReferencia(chave, { faixa: tt.tipo === 0 ? 'hpf2-cefalico' : 'dhs-cefalico', un: 'mm' })
    materiais.push(material('Parafuso cefálico', medido, mm ? mm + ' mm' : undefined, referencia, tt.parafusos.map(n => n + ' mm')))
  }
  for (const m of medidas) {
    const nome = !transtrocanterica && m.tamanho === 'catalogo-comprimento'
      ? 'Placa · comprimento' : m.tamanho && nomes[m.tamanho]
    if (!nome) continue
    const valido = (m.un === 'mm' || m.un === 'furos') && /^\d+(?:[.,]\d+)?(?:\s*[·×]\s*\d+(?:[.,]\d+)?)*$/.test(m.val)
    const ref = textoReferencia(chave, m)
    materiais.push(material(nome, medido, valido ? m.val + ' ' + m.un : undefined,
      ref === SEM_REFERENCIA ? 'regra do modelo, sem fonte · ' + ref : ref))
  }
  if (!materiais.length) materiais.push(material('Implante e acessórios', false))
  return { medido, lado, materiais }
}

import { placasTibiais, type PlacaTibial } from '../../nucleo/implantes/placasPlanalto'
import { material, type ChecklistPlano, type Lado } from './plano'

export function checklistPlaca(medido: boolean, ladoCaso: string | undefined, placa: PlacaTibial | undefined, parafusos: (number | undefined)[]): ChecklistPlano {
  const lado: Lado = ladoCaso === 'Direito' ? 'D' : ladoCaso === 'Esquerdo' ? 'E' : ''
  const p = placasTibiais.find(t => t.codigo === placa?.codigo)
  const rotulo = (t: PlacaTibial) => t.rotulo + (t.sobConsulta ? ' · sob consulta' : '')
  const opcoes = p && placasTibiais.filter(t => t.linha === p.linha && t.lado === p.lado).sort((a,b) => a.furos - b.furos).map(rotulo)
  const quantidades = new Map<number, number>()
  for (const mm of parafusos) if (mm && Number.isFinite(mm) && mm > 0) quantidades.set(mm, (quantidades.get(mm) ?? 0) + 1)
  const lista = [...quantidades].map(([mm, n]) => n + ' × ' + String(mm).replace('.', ',') + ' mm')
  if (parafusos.includes(undefined)) lista.push('demais a confirmar')
  return { medido, lado, ladoPlaca: p && medido ? (p.lado === 'direita' ? 'D' : 'E') : undefined, materiais: [
    material('Placa', medido, p && rotulo(p), p && 'referência: ' + p.linha.fabricante + ', catálogo p. ' + p.linha.pagina + ', instruções de uso p. 43', opcoes),
    material('Parafusos · quantidade × comprimento', medido, lista.join(' · ')),
  ] }
}

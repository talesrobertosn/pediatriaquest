import { CATALOGO } from '../../nucleo/implantes'
import type { Plano } from '../../nucleo/plano'
import { material, generico, type ChecklistPlano } from './plano'

export function checklistAtq(p: Plano, medido: boolean): ChecklistPlano {
  const cup = CATALOGO.cupulas.find(c => c.id === p.cupula?.modelo)
  const haste = CATALOGO.hastes.find(h => h.id === p.haste?.modelo)
  const c = cup?.tamanhos.find(t => t.rotulo === p.cupula?.tamanho)
  const h = haste?.tamanhos.find(t => t.rotulo === p.haste?.tamanho)
  const cabeca = c?.cabecasCompativeisMm.find(mm => mm === p.haste?.cabecaMm)
  const colo = haste?.comprimentosColo.find(x => x.mm === p.haste?.colo)
  const variante = p.haste?.variante === 'std' ? 'padrão' : p.haste?.variante === 'ho' ? 'alto offset' : undefined
  const nomeHaste = (rotulo: string) => haste?.nome + ' · nº ' + rotulo + ' · ' + variante
  const cupulas = cup?.tamanhos.filter(t => cabeca && t.cabecasCompativeisMm.includes(cabeca)) ?? []
  const cupula = material('Cúpula', medido, cabeca ? c?.rotulo : undefined, generico, cupulas.map(t => t.rotulo))
  // Se a equipe marcar todas as reservas, as cabeças ainda devem servir em cada cúpula listada.
  const cabecas = c?.cabecasCompativeisMm.filter(mm => cupulas.every(t =>
    !cupula.reservas.includes(t.rotulo) || t.cabecasCompativeisMm.includes(mm)))
  return { lado: p.lado === 'D' || p.lado === 'E' ? p.lado : '', medido, materiais: [
    cupula,
    material('Haste', medido, h && variante ? nomeHaste(h.rotulo) : undefined, generico, haste?.tamanhos.map(t => nomeHaste(t.rotulo))),
    material('Cabeça', medido, cabeca ? cabeca + ' mm' : undefined, generico, cabecas?.map(mm => mm + ' mm')),
    material('Colo', medido, colo && colo.rotulo + ' mm', generico, haste?.comprimentosColo.map(t => t.rotulo + ' mm')),
    material('Inserto', false),
  ] }
}

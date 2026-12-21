import { SEM_REFERENCIA } from '../laudo/referencias'

export type Lado = 'D' | 'E' | ''
export interface Material {
  nome: string
  tamanho: string
  referencia: string
  reservas: string[]
}
export interface ChecklistPlano {
  lado: Lado
  medido: boolean
  materiais: Material[]
  ladoPlaca?: Lado
}

export const pendente = 'A confirmar'
export const generico = 'Molde genérico · regra do modelo, sem fonte · ' + SEM_REFERENCIA

/** Só nomes fixos entram no campo nome. Códigos e parâmetros pertencem a tamanho e dependem da escala. */
export function material(nome: string, medido: boolean, tamanho?: string, referencia = generico, opcoes: string[] = []): Material {
  if (!medido || !tamanho) return { nome, tamanho: pendente, referencia: SEM_REFERENCIA, reservas: [] }
  const i = opcoes.indexOf(tamanho)
  const reservas = i < 0 ? [] : [opcoes[i - 1], opcoes[i + 1]].filter(Boolean)
  return { nome, tamanho, referencia, reservas }
}

export function checklistJoelho(medido: boolean, femur: number, tibia: number): ChecklistPlano {
  return { lado: '', medido, materiais: [
    material('Componente femoral', medido, 'Espessura distal do modelo ' + femur + ' mm'),
    material('Componente tibial', medido, 'Espessura do modelo ' + tibia + ' mm'),
  ] }
}

export const preparo = {
  Posicionamento: ['Decúbito dorsal', 'Decúbito lateral direito', 'Decúbito lateral esquerdo', 'Decúbito ventral', 'Outro'],
  Mesa: ['Convencional', 'Radiotransparente', 'Com tração', 'Outra'],
  Fluoroscopia: ['Solicitar arco em C', 'Dispensada pela equipe'],
  Enxerto: ['Autólogo', 'Banco de tecidos', 'Sintético', 'Não previsto', 'Outro'],
}
export const lados = { D: 'Direito', E: 'Esquerdo', '': pendente }

export interface Escolhas {
  lado: Lado
  reservas: string[][]
  preparo: Record<string, string>
}
export function conflitoLado(plano: ChecklistPlano, lado: Lado) {
  return !!plano.ladoPlaca && plano.ladoPlaca !== lado
}

export const avisoEscala = 'Escala estimada ou não confirmada. Calibre antes de escolher os tamanhos.'

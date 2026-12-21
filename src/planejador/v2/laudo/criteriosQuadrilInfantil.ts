import { REFERENCIAS_QUADRIL_INFANTIL as R } from '../../nucleo/quadrilInfantil'
import { avaliarCriterios, type ConjuntoCriterios } from './criterios'

export const VIGILANCIA_PC: ConjuntoCriterios = {
  id: 'vigilancia-pc', nome: 'AACPDM',
  fonte: { titulo: 'Hip Surveillance in Cerebral Palsy', pagina: 'Referral e Radiography Practical Tool',
    url: 'https://www.aacpdm.org/publications/care-pathways/hip-surveillance-in-cerebral-palsy' },
  aplicacao: 'Encaminhamento na paralisia cerebral, com AP padronizada e núcleo visível.',
  criterios: [{ id: 'migracao-pc', rotulo: 'Migração de Reimers', medida: 'reimers', operador: '>',
    limite: R.migracaoReimersPct.encaminharAcima, unidade: '%', limiteTexto: '> 30%', fonte: { pagina: 'Referral' } }],
}

export function alertaMigracao(valor: number, vigilanciaPC: boolean) {
  return vigilanciaPC && Number.isFinite(valor)
    && avaliarCriterios(VIGILANCIA_PC, { reimers: valor }).linhas[0].fora === true
}

export const AVISO_IA = 'Variação entre observadores de ±3° em crianças de 6 meses a 2 anos (Spatz, 1997).'
export const AVISO_PC = 'Na paralisia cerebral, a diferença absoluta média entre observadores foi de 3,6 pontos percentuais (Kulkarni, tabela 1).'
export const AVISO_KLEIN = 'A variação entre observadores (±2,16 mm) pode superar o corte de 2 mm. Um resultado abaixo dele não exclui escorregamento (Green, 2009).'
export const AVISO_PERFIL = 'Em suspeita aguda ou instável, evite a posição de rã. A diretriz do Royal Children’s Hospital orienta AP, perfil com feixe horizontal e avaliação ortopédica urgente.'

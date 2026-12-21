import type { Plano } from '../nucleo/plano'

/**
 * Estado de cada uma das 12 etapas guiadas da ATQ, deduzido do plano (nada é marcado à mão).
 * 'feito' = o que a etapa pede já está no plano; 'conferir' = etapa de leitura, que só o usuário
 * pode julgar (qualidade da incidência, medidas, comparar); 'pendente' = falta fazer.
 */
export type EstadoPasso = 'feito' | 'conferir' | 'pendente'

export function estadoDosPassos(plano: Plano, temImagem: boolean): EstadoPasso[] {
  const m = plano.marcos, q = m[plano.lado]
  const calibrado = plano.calibracao.metodo !== 'nenhuma'
  const referencias = !!(m.lagrimaD && m.lagrimaE && q.bordaCabeca.length >= 3 && q.trocanterMenor && q.eixoProximal && q.eixoDistal)
  const leitura = (pronto: boolean): EstadoPasso => (pronto ? 'conferir' : 'pendente')
  return [
    temImagem ? 'feito' : 'pendente', // importar
    temImagem ? 'feito' : 'pendente', // lado (tem valor padrão; confirmar ao abrir a imagem)
    calibrado ? 'feito' : 'pendente', // calibrar
    leitura(temImagem), // qualidade da incidência
    referencias ? 'feito' : 'pendente', // referências
    leitura(referencias), // medidas
    plano.cupula ? 'feito' : 'pendente',
    plano.haste ? 'feito' : 'pendente',
    plano.haste ? 'conferir' : 'pendente', // cabeça e colo
    plano.cupula && plano.haste ? 'conferir' : 'pendente', // redução
    plano.cupula && plano.haste ? 'conferir' : 'pendente', // comparar
    'pendente', // exportar
  ]
}

/**
 * Próxima etapa a fazer depois de `atual`: a primeira que não está concluída (as de leitura contam,
 * porque o R1 precisa conferir). Sem nenhuma, fica na última (Exportar).
 */
export function proximoPasso(estados: EstadoPasso[], atual = -1): number {
  const i = estados.findIndex((e, k) => k > atual && e !== 'feito')
  return i < 0 ? estados.length - 1 : i
}

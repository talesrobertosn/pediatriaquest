import { modeloObstetrico, type ModeloPorCodigo } from './obstetricia/modelo'
import { modeloQuadrilBebe, tipoDeGrafValido } from './quadril-bebe/modelo'

/**
 * As cenas feitas por código, pela chave que a região manda ao trabalhador (Regiao.modelo): 'obstetricia:20',
 * 'quadril-bebe:IIc'. O trabalhador pinta o modelo no lugar das malhas; a página desenha as peças em 3D.
 */
export function modeloPorChave(chave: string): ModeloPorCodigo {
  const [tipo, valor] = chave.split(':')
  if (tipo === 'obstetricia') return modeloObstetrico(Number(valor))
  if (tipo === 'quadril-bebe') return modeloQuadrilBebe(tipoDeGrafValido(valor))
  throw new Error(`Modelo desconhecido: ${chave}`)
}

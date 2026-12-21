import { describe, expect, it } from 'vitest'
import { atlasParaLeitura } from '../../src/planejador/v2/motor/leituraIncidencia'
const atlas = [{ ferramenta: 'punho#1', incidencia: 'ap' as const }, { ferramenta: 'punho#2', incidencia: 'perfil' as const }, { ferramenta: 'sem-metadado' }, { ferramenta: 'punho#1', incidencia: 'ap' as const, extra: true }]
describe('filtro de incidência antes de sugerir ferramentas', () => {
  it('AP não compara nem sugere o atlas do perfil', () => { expect(atlasParaLeitura(atlas, 'ap')).toEqual([atlas[0]]) })
  it('perfil não compara com AP ou vista sem metadados', () => { expect(atlasParaLeitura(atlas, 'perfil')).toEqual([atlas[1]]) })
  it('não presume como dividir duas vistas compostas', () => { expect(atlasParaLeitura(atlas, 'ap-perfil')).toEqual([]) })
  it('permite sugestões não vinculantes quando a incidência é desconhecida', () => { expect(atlasParaLeitura(atlas, 'nao-sei')).toEqual(atlas.slice(0, 3)) })
})

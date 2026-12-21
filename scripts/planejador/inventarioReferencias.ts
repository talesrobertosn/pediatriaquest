/** Execute com npx vite-node scripts/planejador/inventarioReferencias.ts. Não grava no app nem acessa dados de pacientes. */
import { LAUDOS } from '../../src/planejador/v2/laudo/dados'
import { referenciaMedida } from '../../src/planejador/v2/laudo/referencias'

const ajuda = import.meta.glob<{ id: string, nome: string }[]>('../../docs/planejador/conteudo/ajuda/*.json', { eager: true, import: 'default' })
const faltam: string[] = []
let total = 0
for (const [chave, dados] of Object.entries(LAUDOS).sort(([a], [b]) => a.localeCompare(b))) {
  for (const [id, m] of Object.entries(dados.medidas)) {
    ++total
    if (referenciaMedida(chave, { id, rot: m.rotulos?.[0] }).fonte) continue
    const motivo = !m.faixas.some(f => f.status === 'normal') ? 'Sem faixa aplicável cadastrada'
      : !m.fontes?.length || m.semFonteLocal ? 'Falta fonte com página' : 'Conferir o corte, a técnica ou a população'
    faltam.push(`| ${chave} | ${id} | ${m.nome} | ${motivo} |`)
  }
}
console.log(`# N18 · Referências pendentes

Dos ${total} registros de medidas em ${Object.keys(LAUDOS).length} ferramentas do laudo, ${total - faltam.length} têm uma referência resolvida, incluindo valores pontuais e artigos identificados. Restam ${faltam.length} registros sem referência utilizável. Esse levantamento não atesta revisão clínica.

Conferir o método e a população na página indicada antes de publicar um corte. Quando só há uma média, o painel informa o valor sem declarar normalidade. Se a grandeza é descritiva, de calibração ou específica do implante, registrar a limitação em vez de criar uma faixa.

| Ferramenta | Identificador | Medida | Pendência |
| --- | --- | --- | --- |
${faltam.join('\n')}

## Itens da ajuda sem correspondência no laudo

| Arquivo | Identificador | Medida |
| --- | --- | --- |`)
for (const [arquivo, itens] of Object.entries(ajuda)) {
  const chave = arquivo.split('/').pop()!.split('.')[0]
  for (const { id, nome } of itens) {
    if (LAUDOS[chave]?.medidas[id] || (chave === 'pe' && (LAUDOS['pe-plano-cavo'].medidas[id] || LAUDOS['pe-halux'].medidas[id]))) continue
    console.log(`| ${chave} | ${id} | ${nome} |`)
  }
}
console.log(`
## Medidas sem identificação própria e técnicas que precisam de confirmação

- ATQ. Diâmetro da cabeça, offset global de cada lado e diferença entre os lados. O valor pontual de 135° do colo, em Tachdjian, p. 850, não define uma faixa para adultos.
- Ombro. Conferir em livro o limite inferior do ângulo crítico. A p. 2456 do Campbell, 15ª ed., só fundamenta a associação acima de 35°.
- Tornozelo. Na perpendicular, Rockwood e Green 10ª ed., tabela 65-2, p. 3304 do PDF, citam cerca de 83° e a comparação entre lados. Rolfe e colaboradores, p. 104, PMID 2807106, observaram média de 78,5° na mortalha. Sem veredito ou faixa de normalidade. Os limites de estresse em inversão do Greenspan, 6ª ed., p. 697 do PDF, não se aplicam à inclinação talar na mortalha estática.
- Rádio distal. Green, 7ª ed., p. 520, descreve cerca de 70° para a gota de lágrima. A tolerância de ±10° é regra do modelo, sem fonte. Conferir.
- Joelho. Linha de carga, alvo de osteotomia, ressecções e espessuras planejadas. Distinguir meta operatória e intervalo anatômico.
- Ver também o inventário de comparação, ressecções e implantes em [planejado × realizado](referencias-comparacao.md).

Para gerar esta lista após atualizar os laudos, execute \`npx vite-node scripts/planejador/inventarioReferencias.ts > docs/planejador/literatura/referencias-pendentes.md\`.`)

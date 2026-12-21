// As suítes de conferência cruzada usam o catálogo completo. Os testes de navegação
// partem do registro vazio e carregam cada laudo pela rota, como acontece na tela.
import { carregarLaudos } from '../../src/planejador/v2/laudo/dados'

const arquivos = import.meta.glob('../../docs/planejador/conteudo/laudo/*.json')
await Promise.all(Object.keys(arquivos).map(caminho => carregarLaudos(caminho.slice(caminho.lastIndexOf('/') + 1, -5))))

import type { ValorNormal } from '../normais'
import type { Regiao } from '../tipos'
import { DESENHO_DOS_TIPOS, modeloQuadrilBebe, TIPOS_DE_GRAF, tipoDeGrafValido } from './modelo'

export const FONTE_GRAF = 'Graf R., Journal of Pediatric Orthopedics, 1984'

/**
 * O quadril do bebê (Etapa B, 04/12/2026): o modelo feito por código (modelo.ts) de um quadril direito de cerca de 6
 * semanas, num dos tipos de Graf, com as linhas de Graf sobre a imagem no plano padrão.
 */
export function regiaoQuadrilBebe(tipoPedido?: string): Regiao {
  const tipo = tipoDeGrafValido(tipoPedido)
  const m = modeloQuadrilBebe(tipo)
  const graf: ValorNormal = {
    texto: 'Graf: tipo I com α de 60° ou mais (Ia com β até 55°); tipo IIa (antes de 3 meses) e IIb com α de 50° a 59°; IIc com α de 43° a 49° e β até 77°; D com α de 43° a 49° e β acima de 77°; III e IV com α abaixo de 43°, cabeça descentrada',
    fonte: FONTE_GRAF,
  }
  return {
    id: 'quadril-bebe',
    nome: `Quadril do bebê, ${DESENHO_DOS_TIPOS[tipo].nome.replace('Tipo ', 'tipo ')}`,
    artigo: 'o quadril do bebê',
    grupo: 'Membro inferior',
    resumo: 'Displasia do desenvolvimento: plano padrão de Graf, com os ângulos α e β',
    // A caixa em coordenadas do atlas (x e y com o sinal trocado em relação ao motor).
    caixa: { min: [-m.max[0], -m.max[1], m.min[2]], max: [-m.min[0], -m.min[1], m.max[2]], espacamentoMm: m.espacamentoMm },
    versao: `quadril-bebe-${tipo}-v1`,
    camadas: [],
    // De lado (o lado direito do bebê é o -x do atlas) e um pouco da frente.
    camera: [-560, -260, 140],
    centro: [-m.cabeca[0], -m.cabeca[1], m.cabeca[2]],
    distanciaCamera: 300,
    tendaoRaioMm: 0,
    papel: () => null,
    tendoes: {},
    vistas: [
      {
        id: 'graf', nome: 'Plano padrão de Graf (coronal)',
        procure: 'Bebê de lado, transdutor longitudinal sobre o trocânter maior. O plano certo tem três marcas: o ílio reto e paralelo ao transdutor, a borda inferior do ílio no fundo do acetábulo e o lábio. Só nele se medem os ângulos: α entre a linha de base (o ílio) e o teto ósseo; β entre a linha de base e o teto cartilaginoso (até o lábio).',
        alvo: 'cabeca_femoral', rotacaoDeg: 0, profundidadeMm: 40, frequenciaMHz: 12, phiDeg: 90,
      },
    ],
    nervos: [],
    vistaInicial: 'graf',
    modelo: `quadril-bebe:${tipo}`,
    variantes: {
      rotulo: 'Tipo de Graf',
      atual: tipo,
      opcoes: TIPOS_DE_GRAF.map((t) => ({ valor: t, nome: DESENHO_DOS_TIPOS[t].nome })),
    },
    graf: m.graf,
    nomes: m.nomes,
    valores: { cabeca_femoral: graf, labio_acetabular: graf, ilio: graf, teto_cartilaginoso: graf },
  }
}

export const QUADRIL_BEBE = regiaoQuadrilBebe('I')

/** Medartis APTUS Ordering Catalog v1, pp. 93–94. O par começa na esquerda. */
const pares = [
  [61, 'Padrão', 3, 84], [63, 'Padrão', 5, 102], [65, 'Padrão', 8, 131],
  [67, 'Padrão', 11, 161], [69, 'Padrão', 13, 182], [71, 'Padrão', 17, 214],
  [81, 'Média', 5, 109], [83, 'Média', 11, 167],
  [91, 'Estendida', 3, 101], [93, 'Estendida', 8, 147], [95, 'Estendida', 13, 199],
] as const

export const CATALOGO_OLE = 'https://medartis.com/fileadmin/Downloadcenter_global/Documents/Ordering_Catalog/Aptus/R_APTUS-00000000_v1_APTUS_Ordering_Catalog.pdf'
export const SITE_OLE = 'https://medartis.com/en/solutions/upper-extremities/aptus-elbow/olecranon-system-28'
export const placasOlecrano = pares.flatMap(([esq, modelo, furos, comprimento]) =>
  (['Direita', 'Esquerda'] as const).map(lado => {
    const id = lado === 'Direita' ? esq + 1 : esq
    const codigo = `A-4856.${id}${esq === 71 || esq === 95 ? 'S' : ''}`
    return {
      id, fabricante: 'Medartis', linha: 'APTUS · TriLock dorsal 2,8', modelo, lado, furos, comprimento, codigo,
      tamanho: `${lado} · ${modelo} · ${comprimento} mm · ${furos} furos`,
      pagina: modelo === 'Padrão' ? 93 : 94,
      perfil: id === 66,
    }
  }))

// O caso pronto mostra o lado direito. Esta é a peça identificada na malha do fabricante.
export const PLACA_OLE_INICIAL = 66
export const placaOle = (id = PLACA_OLE_INICIAL) => placasOlecrano.find(p => p.id === id)
export type PlacaOle = (typeof placasOlecrano)[number]

/** A-5800 e A-5850, catálogo p. 89. A lista não estabelece compatibilidade por furo. */
export const parafusosOleMm = [
  10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 45, 50, 55, 60, 65, 70, 75,
] as const

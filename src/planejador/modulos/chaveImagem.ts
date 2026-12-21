/**
 * Identidade de uma imagem aberta do aparelho para separar o trabalho (marcos, escala, desfazer) por
 * imagem: resumo SHA-256 do conteúdo, calculado no próprio navegador (nada é enviado nem guardado além
 * da sessão da aba). Duas imagens com o mesmo nome e tamanho, mas conteúdo diferente, têm chaves
 * diferentes; a mesma imagem aberta de novo tem a mesma chave e reencontra o trabalho dela.
 * Sem cálculo disponível, cai para nome + bytes + data de modificação + dimensões.
 */
export async function chaveDaImagem(f: Blob & { name?: string; lastModified?: number }, largura: number, altura: number): Promise<string> {
  try {
    const sub = globalThis.crypto?.subtle
    if (sub) {
      const d = new Uint8Array(await sub.digest('SHA-256', await f.arrayBuffer()))
      return `sha-${[...d.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')}-${largura}x${altura}`
    }
  } catch { /* sem cálculo: usa a alternativa */ }
  return `arq-${f.name ?? 'imagem'}-${f.size}-${f.lastModified ?? 0}-${largura}x${altura}`
}

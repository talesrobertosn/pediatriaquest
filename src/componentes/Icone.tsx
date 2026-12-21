/** Ícones desenhados em traço, 24×24, herdando currentColor. */

export const CAMINHOS: Record<string, string> = {
  certo: 'M4 12.5 9.5 18 20 6.5',
  errado: 'M6 6l12 12M18 6L6 18',
  estrela:
    'M12 3.5l2.6 5.5 5.9.8-4.3 4.2 1 6-5.2-2.8L6.8 20l1-6L3.5 9.8l5.9-.8z',
  mapa: 'M4 5h6v6H4zM14 5h6v6h-6zM4 13h6v6H4zM14 13h6v6h-6z',
  // Classificações (08/12/2026): negatoscópio com os tipos em degraus.
  classificacao: 'M3.5 4h17v12.5h-17zM9 20.5h6M12 16.5v4M7 13.5v-2M11 13.5V9.5M15 13.5v-6',
  shorts: 'M8 2.8h8a2.5 2.5 0 0 1 2.5 2.5v13.4a2.5 2.5 0 0 1-2.5 2.5H8a2.5 2.5 0 0 1-2.5-2.5V5.3A2.5 2.5 0 0 1 8 2.8zM10.5 9v6l4.8-3z',
  fechar: 'M6 6l12 12M18 6L6 18',
  esquerda: 'M14.5 5.5 8 12l6.5 6.5',
  direita: 'M9.5 5.5 16 12l-6.5 6.5',
  baixo: 'M5.5 9 12 15.5 18.5 9',
  cima: 'M5.5 15 12 8.5 18.5 15',
  busca: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2 21 21',
  alerta: 'M12 4 2.8 20h18.4zM12 10v4.5M12 17.4v.2',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7L11.5 6.8M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1.5-1.5',
  impressora:
    'M7 9V3.5h10V9M7 18H4.5v-7h15v7H17M7 14.5h10V21H7z',
  lixeira: 'M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5 7.5 21h9l1-14.5M10 10v7M14 10v7',
  sol: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12 1.8v2.2M12 20v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M1.8 12H4M20 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6',
  lua: 'M20 14.5A8.6 8.6 0 0 1 9.5 4 8.6 8.6 0 1 0 20 14.5z',
  riscar: 'M4 12h16M7 6.5c1.5-1.5 8.5-1.5 10 1.5M17 17.5c-1.5 1.5-8.5 1.5-10-1.5',
  filtro: 'M3.5 5.5h17l-6.5 7.5V20l-4-2v-5z',
  teclado:
    'M3 6.5h18v11H3zM6.5 10h.1M10 10h.1M13.5 10h.1M17 10h.1M6.5 14h11',
  reiniciar: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5',
  celular: 'M7 2.5h10v19H7zM10.5 18.5h3',
  compartilhar: 'M12 3.5v11M8 7.5l4-4 4 4M7 10.5H5.5v10h13v-10H17',
  baixar: 'M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15',
  interrogacao: 'M9 9a3 3 0 1 1 4 2.8c-.8.3-1 .9-1 1.7v.8M12 17.6v.2',
  livro: 'M12 6.3C10 4.7 6.6 4.2 3.5 4.5V18c3.1-.3 6.5.2 8.5 1.7 2-1.5 5.4-2 8.5-1.7V4.5c-3.1-.3-6.5.2-8.5 1.8zM12 6.3v13.4',
  // Resumos (13 e 14/11/2026): livros de pé numa prateleira, um deles inclinado (a Biblioteca); bem diferente do
  // livro aberto do Treinar, também na barra de baixo do celular.
  resumo: 'M3.5 19.5h17M5 18.5V6h3v12.5M9.5 18.5V4.5h3.2v14M14.2 18.6l2.6-12.9 3 .6-2.6 12.9z',
  calendario: 'M4.5 4.5h15v15h-15zM4.5 9.2h15M8 3v3M16 3v3M8 13h.01M12 13h.01M16 13h.01M8 16.6h.01M12 16.6h.01',
  grafico: 'M4 20V13M9.5 20V8M15 20v-5M20 20V4M3.5 20h17',
  usuario: 'M12 12.3a4.15 4.15 0 1 0 0-8.3 4.15 4.15 0 0 0 0 8.3zM4.5 20a7.5 7.5 0 0 1 15 0',
  raio: 'M13 3 5 14h5.3l-.9 7 7.6-11h-5.3z',
  fogo: 'M12 2.5c.6 2.4-.6 3.8-2 5.3-1.6 1.7-3 3.4-3 6a5 5 0 0 0 10 0c0-1.4-.5-2.4-1.2-3.4.1 1.6-.5 2.6-1.4 3-.5-2-2-2.8-2-4.6 0-1.1.6-1.9 1.2-2.6-.7.2-1.2.6-1.6 1.1-.3-1.7.2-3.3 2-4.8Z',
  olho: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  // Tela cheia do leitor (20/11/2026): quatro cantos que se abrem e, para sair, que se fecham.
  expandir: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  recolher: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  instagram:
    'M7.8 3.5h8.4a4.3 4.3 0 0 1 4.3 4.3v8.4a4.3 4.3 0 0 1-4.3 4.3H7.8a4.3 4.3 0 0 1-4.3-4.3V7.8a4.3 4.3 0 0 1 4.3-4.3zM12 8.1a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8zM17.1 6.8h.1',
  trofeu:
    'M8 3.5h8v5.5a4 4 0 0 1-8 0zM8 5.5H4.5V7A3.5 3.5 0 0 0 8 10.5M16 5.5h3.5V7a3.5 3.5 0 0 1-3.5 3.5M12 13v3.5M8.5 20.5h7M9.5 16.5h5v4h-5z',
  medalha:
    'M7.5 3h3l2.2 5.6M16.5 3h-3l-1.2 3M12 9.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12 12.5v5M10.5 13.6 12 12.5',
  bandeira: 'M5.5 21V4M5.5 4.5h11l-2.2 4 2.2 4h-11',
  lapis: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4',
  relogio: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  alvo: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.6v.8',
  cadeado: 'M6.5 10.5h11v10h-11zM8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5',
  coroa: 'M4 18.5h16M4.5 16 3.5 7.5l5 4 3.5-6 3.5 6 5-4-1 8.5z',
  grupo: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19.5a6.5 6.5 0 0 1 13 0M16 4.8a3.4 3.4 0 0 1 0 6.4M18 13.8a6.5 6.5 0 0 1 3.5 5.7',
  copiar: 'M9 9h11v11H9zM15 9V4H4v11h5',
  correio: 'M3.5 6h17v12h-17zM3.8 6.4 12 13l8.2-6.6',
  imagem: 'M3.5 5h17v14h-17zM3.5 16.5l5-5 4.5 4.5 2.8-2.8 4.7 4.7M16 8.6a1.3 1.3 0 1 0 .01 0',
  menu: 'M4 6.5h16M4 12h16M4 17.5h16',
  rota: 'M6 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 17H14a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h5.5',
  tocar: 'M8 5.5v13l10.5-6.5z',
  videoaula: 'M3 4.5h18v12.5H3zM10 8v5.5l4.6-2.75zM8 20.5h8',
  pausar: 'M9 5.5v13M15 5.5v13',
  ajustes: 'M4 7h9M17 7h3M15 4.5v5M4 17h3M11 17h9M9 14.5v5',
  // Atlas 3D: um cubo em perspectiva e um osso longo
  cubo: 'M12 3 20 7.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12 4 7.5',
  casa: 'M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z',
  // Ultrassom (04/12/2026): o transdutor linear e as ondas do feixe saindo da face
  transdutor: 'M10 2.5h4M9.5 2.5h5l.5 5 2.5 3v4h-11v-4l2.5-3zM6.5 14.5h11M8 18q4 1.8 8 0M6 21.2q6 2.6 12 0',
  osso: 'M8.5 6.2a2.4 2.4 0 1 0-3.3 3.3 2.4 2.4 0 1 0 3.3 3.3l6.3 6.3a2.4 2.4 0 1 0 3.3-3.3 2.4 2.4 0 1 0-3.3-3.3z',
  'olho-riscado':
    'M4 4l16 16M9.9 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.3 4M6.3 8.1A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1 0 1.9-.2 2.7-.5M9.9 9.9a3 3 0 0 0 4.2 4.2',
}

export type NomeIcone = keyof typeof CAMINHOS

export function Icone({
  nome,
  tamanho = 20,
  espesso = 1.8,
}: {
  nome: NomeIcone
  tamanho?: number
  espesso?: number
}) {
  const d = CAMINHOS[nome]
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={espesso}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flex: '0 0 auto' }}
    >
      <path d={d} />
    </svg>
  )
}

/** Estrela preenchida, para o estado "favoritada". */
export function EstrelaCheia({ tamanho = 20 }: { tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      style={{ flex: '0 0 auto' }}
    >
      <path d={CAMINHOS.estrela} />
    </svg>
  )
}

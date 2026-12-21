/** Ícones de traço fino (24×24), desenhados aqui: nenhuma biblioteca, nenhuma marca de terceiros. */
const D: Record<string, string> = {
  voltar: 'M15 18l-6-6 6-6',
  cortina: 'M12 3v18M4 5h16v14H4zM8.5 10l-2 2 2 2M15.5 10l2 2-2 2',
  vizinhos: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 11v2',
  busca: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  seta: 'M5 12h14M13 6l6 6-6 6',
  desfazer: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 010 11H11',
  refazer: 'M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 000 11H13',
  exportar: 'M12 3v12M7 8l5-5 5 5M5 15v4a2 2 0 002 2h10a2 2 0 002-2v-4',
  mais: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  painel: 'M4 5h16v14H4zM15 5v14',
  recolher: 'M9 4v4a1 1 0 01-1 1H4M20 9h-4a1 1 0 01-1-1V4M15 20v-4a1 1 0 011-1h4M4 15h4a1 1 0 011 1v4',
  ajustar: 'M4 9V5a1 1 0 011-1h4M15 4h4a1 1 0 011 1v4M20 15v4a1 1 0 01-1 1h-4M9 20H5a1 1 0 01-1-1v-4',
  mao: 'M8 13V5.5a1.5 1.5 0 013 0V12M11 11.5v-7a1.5 1.5 0 013 0V12M14 11.5V6.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1a6 6 0 01-5.2-3L3.6 14.2a1.5 1.5 0 012.5-1.6L8 15',
  esfera: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9',
  regua: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  ponto: 'M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M12 2v4M12 18v4M2 12h4M18 12h4',
  circulo: 'M12 12m-7 0a7 7 0 1014 0 7 7 0 10-14 0',
  linha: 'M5 19L19 5M5 19m-2 0a2 2 0 104 0 2 2 0 10-4 0M19 5m-2 0a2 2 0 104 0 2 2 0 10-4 0',
  varinha: 'M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5',
  camadas: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
  olho: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0',
  imagem: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a1.5 1.5 0 100-.01',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  check: 'M5 12l5 5 9-11',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5v.01',
  quadril: 'M5 7c2 0 4 1 5 3M19 7c-2 0-4 1-5 3M8 14a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0',
  arquivo: 'M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8zM14 3v5h5',
  girar: 'M20 11a8 8 0 10-2.3 5.7M20 4v7h-7',
  teclado: 'M3 7h18v11H3zM7 11h.01M11 11h.01M15 11h.01M8 14.5h8',
  salvar: 'M5 4h11l3 3v12a1 1 0 01-1 1H6a1 1 0 01-1-1zM8 4v5h7V4M8 20v-6h8v6',
  contraste: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 3v18',
  pdf: 'M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8zM14 3v5h5M8.5 13h7M8.5 16.5h5',
  fechar: 'M6 6l12 12M18 6L6 18',
  subir: 'M7 18.5a4.5 4.5 0 01-.7-8.95 6 6 0 0111.5-1.3A4.75 4.75 0 0117.5 18.5M12 12.5v8M8.8 15.5l3.2-3.2 3.2 3.2',
  esq: 'M14.5 6l-6 6 6 6',
  dir: 'M9.5 6l6 6-6 6',
  abaixo: 'M6 9.5l6 6 6-6',
  camera: 'M4 8h3l1.5-2.5h7L17 8h3v11H4zM12 10.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7',
  refazerTudo: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5',
}

export function Icone({ nome, tam = 20, larg = 1.8 }: { nome: keyof typeof D | string; tam?: number; larg?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={larg} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={D[nome] ?? D.ponto} />
    </svg>
  )
}

/** Selo da marca: um "O" e uma cruz, sem texto. */
export function SeloMarca() {
  return (
    <span className="v-marca-selo" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f4cf7c" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="8" /><path d="M12 8v8M8 12h8" stroke="#fff" /></svg>
    </span>
  )
}

/**
 * Guia rápido de cada módulo (botão "Ajuda"), em português, para o R1. Descreve só o que a tela faz:
 * nenhum alvo clínico, faixa ou indicação nova. O texto longo continua em docs/planejador/GUIA-RAPIDO.md.
 */
export interface Guia { titulo: string; passos: string[]; dicas: string[] }

const SALVAR = 'Salvar plano baixa um arquivo JSON só com marcos, números e opções, sem a imagem. Para retomar, volte ao módulo (com a mesma imagem, se for sua) e use Abrir plano. Exportar PNG e Relatório levam a escala e os avisos.'
const ZOOM = 'Aproximar: pinça com dois dedos, roda do mouse ou os botões de ampliar; "Ajustar à tela" volta ao todo. Aproximar não mexe em marcos nem na escala.'
const BANCADA: Guia = {
  titulo: 'Como usar este módulo',
  passos: [
    'O exemplo já vem aberto, com os marcos posicionados. Leia o "Próximo passo" acima da imagem: ele diz o que conferir.',
    'Arraste cada ponto que estiver fora do marco. No teclado: Tab até o ponto e as setas para mover.',
    'Confira a escala no painel: sem marcador de calibração ela é estimada (marcada com ≈ ou "estimada"); os ângulos não dependem dela, os milímetros sim.',
    '"Desfazer o último arraste" e "Refazer" voltam e reaplicam; "Restaurar exemplo" recomeça.',
    SALVAR,
  ],
  dicas: [ZOOM, 'Trocar de tela e voltar mantém os marcos nesta aba do navegador.'],
}

export const GUIAS: Record<string, Guia> = {
  tornozelo: {
    titulo: 'Fratura do tornozelo, exemplo guiado',
    passos: [
      'O exemplo abre sozinho: é uma radiografia real em AP de um tornozelo direito (marcador "R" da imagem) com fratura da fíbula distal, de fonte aberta (Hellerhoff, Wikimedia Commons, CC BY-SA 4.0; o crédito fica sob a imagem). A fíbula (lateral) fica à esquerda da imagem, o maléolo medial à direita.',
      'Siga as etapas do painel "Exemplo guiado" (ou o "Próximo passo" acima da imagem): calibrar, plafond, cúpula do tálus, espaço medial, espaço tibiofibular e traço da fíbula. Os pontos da etapa atual ficam destacados, com nome, e a vista ampliada mostra a região deles.',
      'Calibração: o exemplo não tem esfera nem régua, então os pontos azuis marcam uma distância suposta (25 mm) numa escala estimada (≈0,11 mm/px) e os milímetros saem aproximados. Na sua radiografia, leve-os às bordas opostas da esfera e informe o diâmetro dela. O ângulo não depende da escala; os milímetros sim.',
      'Arraste cada ponto com o dedo ou o mouse; no teclado, Tab até o ponto e as setas. O ponto ativo tem anel dourado e "●"; os botões de ajuste fino movem só ele. "Desfazer o último arraste" e "Refazer" voltam e reaplicam.',
      'O painel mede só o que os pontos definem: ângulo entre o plafond e a cúpula do tálus, espaço medial e espaço tibiofibular. Não há faixa, valor de referência, classificação nem implante.',
      SALVAR,
    ],
    dicas: [ZOOM, 'Numa radiografia sua o lado não é deduzido: confira a letra de lado e a incidência na própria imagem. O trabalho de uma imagem nunca passa para outra.'],
  },
  'radio-distal': {
    titulo: 'Fratura do rádio distal, exemplo guiado',
    passos: [
      'O exemplo abre sozinho: é uma radiografia real de um punho esquerdo (marcador "L" da imagem) com fratura do rádio distal, de fonte aberta (Lucien Monfils, Wikimedia Commons, CC BY-SA 4.0; o crédito fica sob a imagem). À esquerda está a PA (ulna à esquerda, rádio e estiloide radial à direita); à direita, o perfil (dorsal à esquerda, volar à direita). As duas vistas foram reduzidas na mesma proporção e a parte distal fica para cima. A vista ampliada diz no cabeçalho, acima da imagem, se mostra a PA ou o perfil.',
      'Siga as etapas do painel "Exemplo guiado" (ou o "Próximo passo" acima da imagem): calibrar, eixo do rádio na PA, superfície articular na PA, cabeça da ulna, eixo do rádio no perfil e bordas no perfil. Os pontos da etapa atual ficam destacados, com nome, e a vista ampliada mostra a região deles.',
      'Calibração: o exemplo não tem esfera nem régua, então os pontos azuis marcam uma distância suposta (25 mm) numa escala estimada (≈0,11 mm/px) e os milímetros saem aproximados. Na sua radiografia, leve-os às bordas opostas da esfera e informe o diâmetro dela. Os ângulos não dependem da escala; os milímetros sim. Em radiografias separadas, calibre cada uma.',
      'Eixo: as medidas usam a perpendicular ao eixo do rádio que você marcou (um eixo na PA e outro no perfil); o traço curto tracejado mostra essa perpendicular. Ponha os dois pontos do eixo no meio da diáfise, longe do traço.',
      'Arraste cada ponto com o dedo ou o mouse; no teclado, Tab até o ponto e as setas. O ponto ativo tem anel dourado e "●"; os botões de ajuste fino movem só ele. "Desfazer o último arraste" e "Refazer" voltam e reaplicam.',
      'O painel mede só o que os pontos definem e diz a geometria (qual ponto ou borda ficou mais distal), sem nome de desvio: inclinação da linha estiloide–canto ulnar, distância entre os dois ao longo do eixo, nível da ulna em relação ao canto ulnar e inclinação da linha das bordas no perfil. Não há faixa, valor de referência, classificação nem implante.',
      SALVAR,
    ],
    dicas: [ZOOM, 'Numa radiografia sua o lado e a incidência não são deduzidos: confira a letra de lado e a incidência na própria imagem. O trabalho de uma imagem nunca passa para outra.'],
  },
  transtrocanterica: {
    titulo: 'Fratura transtrocantérica, exemplo guiado',
    passos: [
      'O exemplo abre sozinho: é uma radiografia real da pelve em AP com fratura pertrocantérica não desviada do fêmur direito (lado do título da fonte; fica à esquerda da imagem), de fonte aberta (Hellerhoff, Wikimedia Commons, CC BY-SA 4.0; o crédito fica sob a imagem). O quadril esquerdo, íntegro, serve para comparar.',
      'Siga as etapas do painel "Exemplo guiado" (ou o "Próximo passo" acima da imagem): calibrar, cabeça, colo, eixo da diáfise, cortical medial, traço e lado contralateral. Os pontos da etapa atual ficam destacados e com nome.',
      'Calibração: leve os pontos azuis às bordas opostas da esfera e informe o diâmetro dela no painel. No exemplo, a fonte não informa o diâmetro: 25 mm é um valor suposto e a escala é estimada. Os ângulos não dependem da escala; os milímetros sim.',
      'Arraste cada ponto com o dedo ou o mouse; no teclado, Tab até o ponto e as setas. "Desfazer o último arraste" e "Refazer" voltam e reaplicam; "Restaurar exemplo" recomeça.',
      'O painel mede só o que os pontos definem: ângulo entre o eixo do colo e o da diáfise dos dois lados e a diferença, diâmetro da cabeça e a distância entre os pontos da cortical medial. Não há faixa, alvo, classificação nem implante.',
      SALVAR,
    ],
    dicas: [ZOOM, 'Trocar para a sua radiografia guarda o trabalho do exemplo nesta aba; voltar ao exemplo o reencontra. O trabalho de uma imagem nunca passa para outra.'],
  },
  quadril: {
    titulo: 'Artroplastia total do quadril, passo a passo',
    passos: [
      'Escolha um caso em Passos › Casos: "Pelve AP normal — ATQ direita planejada" já vem com os planos A e B. Ou abra a sua radiografia (PNG, JPEG ou DICOM): ela fica só neste aparelho.',
      'Siga o modo Guiado: lado operado, qualidade da incidência, calibração e marcos. Cada etapa diz o que marcar e a próxima aparece em seguida.',
      'Calibração: esfera de calibração, distância conhecida ou DICOM. A faixa acima da imagem mostra a escala em mm/px e a confiança; com confiança baixa, os milímetros são aproximados.',
      'Em Medidas: offset, centro de rotação, discrepância e os ângulos. Os implantes são genéricos e educacionais; compare estratégias nos planos A, B e C.',
      'Desfazer (↶) e Refazer (↷) valem para o plano ativo.',
      'Trocar de imagem (outro caso, o fantoma ou a sua radiografia) guarda o trabalho da anterior: "Guardado nesta aba" lista o que ficou. Para voltar, escolha de novo o mesmo caso, o fantoma ou o mesmo arquivo. Os planos de uma imagem nunca passam para outra.',
      'Recarregar a página sempre abre o caso padrão ("Pelve AP normal"): o trabalho das outras imagens e as imagens abertas não ficam guardados, e nada vai para servidor. Com alterações não salvas, o navegador pergunta antes de recarregar ou fechar.',
      'Para retomar depois: em cada imagem, "Salvar e exportar" › "Salvar plano (arquivo)" baixa um JSON com os planos A, B e C (sem a imagem). Na volta, use "Abrir plano salvo": um plano do fantoma reabre o fantoma sozinho; um plano de caso do acervo reabre o mesmo caso; um plano da sua radiografia pede que você abra antes a mesma imagem e avisa se for outra.',
      SALVAR,
    ],
    dicas: [ZOOM.replace('os botões de ampliar', '"Ajustar (F)"'), '"Vista limpa" esconde os rótulos da imagem; as medidas seguem no painel e no PNG.'],
  },
  joelho: {
    titulo: 'Eixo do membro, osteotomia e ATJ, passo a passo',
    passos: [
      'O exemplo é uma panorâmica real em carga, com os marcos posicionados. Confira cada ponto (cabeça do fêmur, centro do joelho, tornozelo e linhas articulares) e arraste o que estiver fora.',
      'Escala: sem marcador de calibração ela é estimada (≈ mm/px). Os ângulos (HKA, mLDFA, mMPTA) não dependem dela; MAD e milímetros dependem.',
      'No painel, escolha Osteotomia ou Artroplastia: os dois usam o mesmo eixo marcado.',
      'Ampliar: "⤢ Inteiro" ou "⤢ Joelho"; "◉ As duas" volta às vistas lado a lado.',
      '"Desfazer o último arraste" e "Refazer"; "Restaurar exemplo" recomeça.',
      SALVAR,
    ],
    dicas: [ZOOM, 'Trocar de tela e voltar mantém os marcos nesta aba do navegador.'],
  },
  alinhamento: {
    titulo: 'Filosofias de alinhamento da ATJ, passo a passo',
    passos: [
      'O exemplo é a mesma panorâmica real em carga, com os marcos posicionados. Confira e arraste o que estiver fora.',
      'Compare as filosofias: Mecânico, Anatômico, Cinemático e Cinemático restrito. Elas reproduzem descrições publicadas (e o CPAK de MacDessi 2021); não indicam conduta.',
      'A escala é estimada (≈ mm/px); os ângulos não dependem dela.',
      '"Desfazer o último arraste" e "Refazer"; "Restaurar exemplo" recomeça.',
      SALVAR,
    ],
    dicas: [ZOOM, 'Trocar de tela e voltar mantém os marcos nesta aba do navegador.'],
  },
  implantes: {
    titulo: 'Estúdio de implantes, passo a passo',
    passos: [
      'Na aba Tabela de PDF, toque em "Usar o exemplo fictício" (catálogo inventado, sem produto comercial) e siga o "Próximo passo".',
      'Confira o que cada coluna é, a procedência e salve o modelo (JSON). "Abrir modelo salvo (JSON)" reabre sem o PDF.',
      'Na aba Modelo 3D, abra a peça de referência sintética (40 × 20 × 10 mm) e confira a escala; as medidas seguem os eixos do arquivo.',
      'Desfazer e Refazer valem nas duas abas. Nada é guardado: recarregar a página zera.',
    ],
    dicas: ['Modelos importados são genéricos, com validação dimensional pendente: não servem para escolher implante.'],
  },
}

export const guiaDaRota = (rota: string): Guia => GUIAS[rota] ?? BANCADA

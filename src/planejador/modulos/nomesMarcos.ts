/**
 * Nome falado de cada marco da bancada (leitor de tela e foco pelo teclado). Só descreve o ponto:
 * não diz onde ele "deveria" ficar nem muda nenhum cálculo.
 */
const NOMES: Record<string, string> = {
  // panorâmica, HTO e ATJ
  quadril: 'centro da cabeça femoral', joelhoFemur: 'centro do joelho no fêmur', joelhoTibia: 'centro do joelho na tíbia', tornozelo: 'centro do tornozelo',
  condiloMedial: 'côndilo femoral medial', condiloLateral: 'côndilo femoral lateral', planaltoMedial: 'planalto tibial medial', planaltoLateral: 'planalto tibial lateral',
  dobradica: 'dobradiça da osteotomia', entrada: 'entrada da osteotomia', reguaA: 'régua, ponta 1', reguaB: 'régua, ponta 2',
  // AP curta do joelho
  femurDiafiseProximal: 'diáfise femoral, ponto proximal', femurDiafiseDistal: 'diáfise femoral, ponto distal',
  tibiaDiafiseProximal: 'diáfise tibial, ponto proximal', tibiaDiafiseDistal: 'diáfise tibial, ponto distal',
  // perfil do joelho
  patelaSup: 'polo superior da patela', patelaInf: 'polo inferior da patela', articularSup: 'superfície articular da patela, extremo superior',
  articularInf: 'superfície articular da patela, extremo inferior', tuberosidade: 'tuberosidade da tíbia', cantoTibia: 'canto anterossuperior da tíbia',
  planaltoA: 'planalto tibial, borda anterior', planaltoP: 'planalto tibial, borda posterior', eixoProx: 'eixo da tíbia, ponto proximal', eixoDist: 'eixo da tíbia, ponto distal',
  // redução de fratura no RX
  refA: 'planalto íntegro, ponto 1', refB: 'planalto íntegro, ponto 2', fragA: 'superfície do fragmento, ponto 1', fragB: 'superfície do fragmento, ponto 2',
  bordaTibia: 'borda tibial', bordaFemur: 'borda femoral', placaA: 'cortical da placa, ponto 1', placaM: 'cortical da placa, na curva da metáfise', placaB: 'cortical da placa, ponto 2',
  opostaA: 'cortical oposta, ponto 1', opostaB: 'cortical oposta, ponto 2', largA: 'largura, ponto 1', largB: 'largura, ponto 2',
  // placa no planalto (Schatzker)
  pl: 'borda do planalto lateral', pm: 'borda do planalto medial', nivel: 'nível articular de referência', af: 'ponto afundado',
  fl: 'côndilo lateral', fm: 'côndilo medial',
}

export const nomeMarco = (c: string) => NOMES[c] ?? c

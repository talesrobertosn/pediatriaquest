/**
 * Região do corpo de cada rota do app, para o "Ler um raio X qualquer": a sugestão é por região e incidência
 * (a pessoa confirma e escolhe a ferramenta dela).
 */
export const REGIAO_DA_ROTA: Record<string, string> = {
  transtrocanterica: 'Quadril e pelve', 'colo-femur': 'Quadril e pelve', acetabulo: 'Quadril e pelve', 'quadril-adulto': 'Quadril e pelve', 'quadril-infantil': 'Quadril e pelve', quadril: 'Quadril e pelve',
  diafise: 'Fêmur e tíbia', cora: 'Membro inferior inteiro', joelho: 'Membro inferior inteiro', blount: 'Joelho', placa: 'Joelho', trauma: 'Joelho',
  tornozelo: 'Tornozelo', pe: 'Pé', 'pe-trauma': 'Pé', calcaneo: 'Pé',
  'radio-distal': 'Punho e mão', escafoide: 'Punho e mão', carpo: 'Punho e mão', metacarpo: 'Punho e mão',
  cotovelo: 'Cotovelo', olecrano: 'Cotovelo', supracondiliana: 'Cotovelo',
  'umero-proximal': 'Ombro e braço', ombro: 'Ombro e braço', clavicula: 'Ombro e braço', acromioclavicular: 'Ombro e braço',
  coluna: 'Coluna',
}
export const regiaoDaChave = (chave: string) => REGIAO_DA_ROTA[chave.split(/[:#]/)[0]] ?? 'Outra'

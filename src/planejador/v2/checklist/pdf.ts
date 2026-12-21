import { pdfComJpeg, quebrar } from '../exportar'
import { avisoEscala, conflitoLado, lados, pendente, preparo, type ChecklistPlano, type Escolhas } from './plano'

const tinta = '#163649', verde = '#00685e', cinza = '#415d68', linha = '#bdcfd4'
const W = 1240, H = 1754, margem = 74, largura = W - 2 * margem

/** Uma folha A4. Mede os blocos antes de imprimir e nunca corta uma referência. */
export function desenharChecklist(c: CanvasRenderingContext2D, titulo: string, plano: ChecklistPlano, dados: Escolhas) {
  if (conflitoLado(plano, dados.lado)) throw Error('Confira o lado da placa.')
  function texto(t: string, x: number, y: number, px: number, cor = tinta, peso = 400) {
    c.fillStyle = cor
    c.font = peso + ' ' + px + 'px Arial, sans-serif'
    c.fillText(t, x, y)
  }
  function caixa(y: number) {
    c.strokeStyle = cinza
    c.lineWidth = 2
    c.strokeRect(margem, y - 20, 22, 22)
  }
  function separar(y: number) {
    c.fillStyle = linha
    c.fillRect(margem, y, largura, 2)
  }
  c.fillStyle = 'white'
  c.fillRect(0,0,W,H)
  texto('ORTOQUESTÕES    /    PLANEJADOR', margem, 90, 23, verde, 700)
  texto('CENTRO CIRÚRGICO E EMPRESA', 785, 90, 22, cinza, 700)
  texto('Checklist pré-operatório', margem, 165, 52, tinta, 700)
  texto(titulo + '   ·   Lado ' + lados[dados.lado].toLowerCase(), margem, 219, 30)
  c.fillStyle = '#fff5dd'
  c.fillRect(margem, 250, largura, 65)
  texto('Conferir · ' + (plano.medido ? 'Confirmar escala, compatibilidade e disponibilidade com a equipe.' : avisoEscala), margem + 20, 292, 23, '#774008', 700)
  texto('Implantes e reservas', margem, 377, 33, verde, 700)
  separar(398)
  const materiais = (px: number, pintar: boolean) => {
    let y = 417
    for (const [i, m] of plano.materiais.entries()) {
      if (pintar) caixa(y + px)
      const reservas = m.reservas.filter(t => dados.reservas[i]?.includes(t))
      const bloco = (t: string, tamanho: number, cor: string, peso = 400) => {
        c.font = peso + ' ' + tamanho + 'px Arial, sans-serif'
        for (const l of quebrar(c, t, largura - 46)) {
          y += tamanho + 6
          if (pintar) texto(l, margem + 43, y, tamanho, cor, peso)
        }
      }
      bloco(m.nome + '   ·   ' + m.tamanho, px, tinta, 700)
      bloco('Reservas   ' + (reservas.join('   /   ') || '___________________________________________'), px - 1, tinta)
      bloco(m.referencia, px - 3, cinza)
      if (pintar) separar(y + 14)
      y += 27
    }
    return y
  }
  const tamanho = [27,26,25,24,23,22].find(px => materiais(px, false) <= 1150)
  if (!tamanho) throw Error('O conteúdo excede uma página.')
  materiais(tamanho, true)
  texto('Preparo da sala', margem, 1207, 33, verde, 700)
  Object.keys(preparo).forEach((nome,i) => {
    const y = 1268 + 60 * i
    caixa(y)
    texto(nome, margem + 43, y, 25, tinta, 700)
    texto(dados.preparo[nome] || pendente + '   ______________________________', 480, y, 25)
    separar(y + 16)
  })
  texto('Outros materiais ou instrumentais   _____________________________________', margem, 1521, 25)
  texto('Conferido por   ____________________________       Data   ____ / ____ / ______', margem, 1593, 25)
  separar(1631)
  texto('Uso educacional. A equipe deve validar o plano antes de solicitar materiais.', margem, 1678, 23, cinza)
  texto('1 / 1', 1110, 1678, 23, cinza)
}

export function baixarChecklist(titulo: string, plano: ChecklistPlano, dados: Escolhas) {
  const folha = document.createElement('canvas')
  folha.width = W
  folha.height = H
  const ctx = folha.getContext('2d')
  if (!ctx) throw Error('Falha ao criar a folha.')
  desenharChecklist(ctx, titulo, plano, dados)
  const pdf = pdfComJpeg(folha.toDataURL('image/jpeg', 0.95), W, H)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }))
  a.download = 'checklist-pre-operatorio.pdf'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

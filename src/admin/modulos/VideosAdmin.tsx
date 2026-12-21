import { erroDoPainel } from '../../componentes/admin/formatos'
import { usarRpc } from '../../componentes/admin/usarRpc'
import { AREAS, liberado } from '../../videoaulas/catalogo'
import { usarPainel } from '../dados/painel'
import { defParte } from '../rotas'
import { haQuanto, inteiro } from '../ui/formato'
import { Ranking } from '../ui/graficos'
import { Cabeca, Carregando, Estado, Metrica, Painel } from '../ui/kit'

interface Pedido { fila: number; pedidos: number; ultimo: string | null }
const MIGRACAO = '20261201120000_videos_na_conta.sql'

/**
 * Conteúdo › Vídeos (01/12/2026): quantas pessoas tocaram em "Avise-me" em cada vídeo que ainda vai sair, para
 * decidir a ordem de gravação. Os pedidos vêm da conta de cada pessoa (tipo 'videos', item 'avisos').
 */
export default function VideosAdmin() {
  const p = usarPainel()
  const q = usarRpc<Pedido[]>(p.conta, 'videos_avisos_admin')
  const parte = defParte('videos')
  const itens = AREAS.flatMap((a) => a.aulas.map((x) => ({ ...x, area: a.nome })))
  if (q.erro) return <Estado tipo="erro" titulo="Os pedidos de aviso não carregaram" texto={erroDoPainel(q.erro, MIGRACAO)} />
  if (!q.dados) return <Carregando linhas={5} texto="Carregando os vídeos…" />
  const porFila = new Map(q.dados.map((x) => [x.fila, x]))
  const emBreve = itens.filter((x) => !liberado(x))
  const pedidosEmBreve = emBreve.map((x) => ({ x, d: porFila.get(x.fila) })).filter((y) => y.d && y.d.pedidos > 0).sort((a, b) => b.d!.pedidos - a.d!.pedidos)
  const total = q.dados.reduce((s, x) => s + x.pedidos, 0)
  const ultimo = q.dados.map((x) => x.ultimo).filter(Boolean).sort().pop()
  const prontos = itens.filter((x) => liberado(x))
  return <div className="a3-pilha a3-pilha--larga">
    <Cabeca area="Conteúdo" titulo={parte.rotulo} pergunta={parte.pergunta} />
    <section className="a3-painel"><div className="a3-faixa-metricas" style={{ '--colunas': 3 } as React.CSSProperties}>
      <Metrica rotulo="Pedidos de aviso" valor={inteiro(total)} qualidade="confirmado" nota={ultimo ? `último ${haQuanto(ultimo)}` : 'nenhum ainda'} />
      <Metrica rotulo="Temas pedidos" valor={inteiro(pedidosEmBreve.length)} qualidade="confirmado" nota={`de ${emBreve.length} em breve`} />
      <Metrica rotulo="Vídeos no ar" valor={inteiro(prontos.length)} qualidade="confirmado" nota={prontos.map((x) => x.numero).filter(Boolean).join(', ') || '—'} />
    </div></section>
    <Painel titulo="O que gravar primeiro" descricao="Vídeos em breve, pelo número de pessoas que pediram aviso (cada conta conta uma vez)">
      {pedidosEmBreve.length
        ? <Ranking itens={pedidosEmBreve.map(({ x, d }) => ({ nome: x.titulo, valor: d!.pedidos, detalhe: `${x.area} · fila ${x.fila}` }))} />
        : <Estado titulo="Ninguém pediu aviso ainda" texto="Os pedidos aparecem aqui quando alguém toca em “Avise-me” num tema em breve." />}
    </Painel>
  </div>
}

import { useEffect, useState } from 'react'
import { usarPremium } from '../conta/premium'
import { edicaoDoMes } from '../dados/simuladoNacional'
import { nomeEdicao } from '../estado/sessao'
import { href } from '../util/rotas'
import { Icone } from './Icone'
import { IconePixel, type NomeIconePixel } from './IconePixel'
import { SeloAssinante } from './Premium'
import { edicaoEmDestaque, usarNacionalAbertoATodos } from '../dados/nacionalEmDestaque'

/** Tamanho da prova do mês, lido da edição no banco (cada mês tem o seu: 50 em 3 h, 80 em 2 h, 120 em 4 h). */
type Formato = { total: number; duracaoMin: number } | null

/** "4 horas", "1 hora", "90 minutos". */
function duracaoPorExtenso(min: number): string {
  if (min % 60 !== 0) return `${min} minutos`
  const h = min / 60
  return h === 1 ? '1 hora' : `${h} horas`
}

/** O texto do cartão do Simulado Nacional; sem os números da edição (ainda carregando, sem rede), não cita nenhum. */
function textoSimuladoDoMes(mes: string, formato: Formato): string {
  const tamanho = formato ? `${formato.total} questões oficiais em ${duracaoPorExtenso(formato.duracaoMin)}` : 'questões oficiais do TEOT e do TARO'
  return `A prova de ${mes}: ${tamanho}, com correção comentada e ranking nacional.`
}

const RECURSOS: Array<{ icone: NomeIconePixel; titulo: string; texto: (mes: string, formato: Formato) => string; destino: string }> = [
  { icone: 'simulado', titulo: 'Simulado Nacional', texto: textoSimuladoDoMes, destino: '/simulado-nacional' },
  { icone: 'liga', titulo: 'Liga da residência', texto: () => 'O ranking privado do seu serviço, com convite pelo WhatsApp.', destino: '/ligas' },
  { icone: 'turma', titulo: 'Como a turma respondeu', texto: () => 'Estude pelas questões que a maioria erra e pelas que você não pode errar.', destino: '/treinar?situacao=turmaErra&limite=20' },
  { icone: 'relatorio', titulo: 'Relatório do mês', texto: () => 'Todo dia 1º, sua evolução, os temas que subiram e o próximo passo.', destino: '/conta?secao=estudo' },
]

/** Início: os recursos do assinante, como atalhos para quem tem e como vitrine para quem não tem. */
export function VitrineAssinante() {
  const { premium, logado } = usarPremium()
  const mes = nomeEdicao(edicaoDoMes()).split(' ')[0]
  // Edição aberta a todos com conta grátis (outubro de 2026): o simulado sai do cadeado.
  const nacionalAberto = usarNacionalAbertoATodos()
  const formato = usarFormatoDoMes(logado)
  return (
    <section className="pg-vitrine" aria-labelledby="pg-vitrine-titulo">
      <div className="pg-vitrine__cabeca">
        <h2 id="pg-vitrine-titulo">{premium ? 'Seus recursos de assinante' : 'Recursos do assinante'}</h2>
        {!premium && <a href={href(logado ? '/assinatura' : '/conta?modo=entrar')}>{logado ? 'Conhecer os planos' : 'Entrar'} <Icone nome="direita" tamanho={14} /></a>}
      </div>
      <div className="pg-vitrine__grade">
        {RECURSOS.map((r) => (
          <a key={r.destino} className="pg-recurso" href={href(r.destino)}>
            <span className="pg-recurso__topo">
              <span className="pg-recurso__icone pg-recurso__icone--pixel" aria-hidden="true"><IconePixel nome={r.icone} tamanho={40} /></span>
              {!premium && !(nacionalAberto && r.destino === '/simulado-nacional') && <SeloAssinante />}
            </span>
            <strong>{r.titulo}</strong>
            <span className="pg-recurso__texto">{r.texto(mes, formato)}</span>
          </a>
        ))}
      </div>
    </section>
  )
}

/** Número de questões e tempo da edição mensal deste mês (null enquanto carrega ou se a edição em destaque for outra). */
function usarFormatoDoMes(logado: boolean): Formato {
  const [formato, definir] = useState<Formato>(null)
  useEffect(() => {
    let vivo = true
    edicaoEmDestaque(logado).then((ed) => {
      if (!vivo) return
      const doMes = ed?.tipo === 'mensal' && ed.edicao === edicaoDoMes() && !!ed.total && !!ed.duracao_min
      definir(doMes ? { total: ed!.total!, duracaoMin: ed!.duracao_min! } : null)
    })
    return () => { vivo = false }
  }, [logado])
  return formato
}

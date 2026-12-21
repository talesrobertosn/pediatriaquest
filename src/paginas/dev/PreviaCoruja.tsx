import type { CSSProperties } from 'react'
import { CorujaPixel, LINHAS_CORUJA_POSES } from '../../biblioteca/sala/CorujaPixel'
import { ModalFimSessao, type SituacaoFim } from '../../componentes/ModalFimSessao'
import { PomodoroBloco } from '../../componentes/PomodoroSessao'
import { Estado } from '../../componentes/Estados'
import { EsperaPixel } from '../../componentes/EsperaPixel'
import type { ControlePomodoro } from '../../estado/preferenciasSessao'

/**
 * Prévia das poses novas da coruja e dos lugares onde elas entraram (só em desenvolvimento: #/dev/coruja; fora do
 * pacote publicado). Lê a consulta para os prints: ?ver=poses | fim-80 | fim-60 | fim-30 | simulado | pomodoro |
 * estados | espera (e &natal=1 para a folha de Natal).
 */
function consulta(): URLSearchParams {
  const i = window.location.hash.indexOf('?')
  return new URLSearchParams(i >= 0 ? window.location.hash.slice(i + 1) : '')
}

const nada = () => undefined

function folha(certas: number, total: number): SituacaoFim[] {
  return Array.from({ length: total }, (_, i) => (i < certas ? 'certa' : 'errada'))
}

const POMODORO = {
  estado: { fase: 'pausa', fimEm: null, restanteMs: 4 * 60_000 + 12_000, minutosFoco: 25, minutosPausa: 5, ciclos: 2 },
  agora: Date.now(), aviso: 'Foco concluído. Hora da pausa.',
  iniciar: nada, pausar: nada, reiniciar: nada, trocarRitmo: nada,
} as unknown as ControlePomodoro

export default function PreviaCoruja() {
  const q = consulta()
  const ver = q.get('ver') ?? 'poses'
  const natal = q.get('natal') === '1'
  if (ver.startsWith('fim-') || ver === 'simulado') {
    const certas = ver === 'fim-80' ? 16 : ver === 'fim-60' ? 12 : ver === 'fim-30' ? 6 : 14
    return <ModalFimSessao total={20} acertos={certas} simulado={ver === 'simulado'} nome="Tales" melhorTema="Mão" oportunidade="Coluna"
      folha={folha(certas, 20)} segundos={1260} aoConcluir={nada} aoLer={nada} />
  }
  if (ver === 'pomodoro') {
    return <div className="conteudo" style={{ maxWidth: 320, padding: 24 }}><div className="cartao" style={{ padding: 16 }}><PomodoroBloco controle={POMODORO} /></div></div>
  }
  if (ver === 'estados') {
    return (
      <div className="conteudo" style={{ display: 'grid', gap: 24, padding: '24px 16px' }}>
        <Estado coruja="livro" titulo="Seu caderno está vazio."><p>Abra um resumo, selecione um trecho e escolha uma cor. O destaque aparece aqui e em todos os seus aparelhos.</p></Estado>
        <Estado coruja="apontando" titulo="Você ainda não está em nenhuma liga"><p>Crie a liga do seu serviço acima, ou peça o link de convite a um colega que já tenha criado.</p></Estado>
        <Estado coruja="pensando" titulo="Não deu para carregar as questões agora." acoes={<button type="button" className="botao">Tentar de novo</button>}><p>Pode ter sido a conexão. Suas respostas continuam guardadas; é só tentar de novo em instantes.</p></Estado>
        <Estado coruja="piscando" titulo="Ninguém respondeu questões nos últimos 7 dias"><p>Responda uma questão e o seu nome aparece aqui.</p></Estado>
      </div>
    )
  }
  if (ver === 'espera') return <div style={{ padding: 40 }}><EsperaPixel sorteioFixo={0.2} /></div>
  return (
    <div className="conteudo" style={{ padding: '24px 16px' }}>
      <h1 style={{ fontSize: '1.4rem', marginBottom: 16 }}>Coruja: poses novas</h1>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 16 }}>
        {LINHAS_CORUJA_POSES.map((p) => (
          <li key={p} style={{ display: 'grid', justifyItems: 'center', gap: 6, padding: 12, border: '1px solid var(--traco)', borderRadius: 10, background: 'var(--superficie)' }}>
            <CorujaPixel estado={p} natal={natal} style={{ '--coruja-escala': 3 } as CSSProperties} />
            <code>{p}</code>
          </li>
        ))}
      </ul>
    </div>
  )
}

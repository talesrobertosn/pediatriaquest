import { useEffect, useState } from 'react'
import { rpcInexistente, usarRpc } from '../../componentes/admin/usarRpc'
import { CONTEUDO_PROTEGIDO, recurso } from '../../config'
import { chamarRpc } from '../../servicos/supabase'
import { usarPainel } from '../dados/painel'
import { defParte } from '../rotas'
import { Icone } from '../ui/Icone'
import { haQuanto } from '../ui/formato'
import { Cabeca, Carregando, Estado, Faixa, Interruptor, Painel, Selo } from '../ui/kit'
import { avisoRapido, confirmar } from '../ui/sobreposicoes'

interface Limite { tipo: string; conta_hora: number; conta_dia: number; anonimo_dia: number; lote: number }
interface Maior {
  chave: string; total: number; recusas: number; hoje: number | null; pico_questoes_dia: number | null
  ultimo_em: string; ip: string | null; email: string | null; premium: boolean; bloqueado: boolean
}
interface Resumo {
  cofre: Record<string, number>
  ultima_sincronizacao: string | null
  limites: Limite[]
  config: { anonimo_global_hora: number; marca_dagua: boolean }
  hoje: { entregas: number; recusas: number; contas: number; visitantes: number }
  maiores: Maior[]
  bloqueados: Array<{ chave: string; motivo: string | null; criado_em: string; email: string | null }>
}

const NOMES: Record<string, string> = { questao: 'Questões', comentario: 'Comentários', capitulo: 'Resumos', baralho: 'Baralhos de flashcards', resumao: 'Resumão' }

/**
 * O que um copiador conseguiria baixar do site agora, testado ao vivo deste navegador (sem login: o fetch
 * vai sem credenciais). Aberto = o arquivo responde com JSON; protegido = não existe mais no site.
 */
const SONDAS = [
  { nome: 'Questões com gabarito (tema Mão)', caminho: 'acervo/temas/mao.json' },
  { nome: 'Questão avulsa com gabarito', caminho: 'acervo/q/mao-0001.json' },
  { nome: 'Comentários (tema Mão)', caminho: 'acervo/comentarios/mao.json' },
  { nome: 'Comentário avulso', caminho: 'acervo/c/mao-0001.json' },
  { nome: 'Resumo inteiro da Biblioteca', caminho: 'biblioteca/capitulos/ao-fixadores-externos.json' },
  { nome: 'Baralho de flashcards (Mão)', caminho: 'flashcards/mao.json' },
]
/** Abertos por decisão (Google e busca), listados para não serem esquecidos. */
const ABERTOS_POR_DECISAO = [
  'Páginas do Google (/questoes/): enunciado e alternativas de cada questão; gabarito e comentário só nas 447 da amostra aberta (Tales, 11/11/2026).',
  'Prévia dos resumos (/resumos/): até o ponto de corte, a mesma prévia do site.',
  'acervo/busca.json: enunciado e alternativas em minúsculas, sem gabarito, para a busca do site.',
  'Índices (acervo/indice.json, biblioteca/indice.json, flashcards/indice.json): assunto, prova e ano, sem texto de comentário nem gabarito.',
]

type Situacao = 'testando' | 'aberto' | 'protegido' | 'falhou'

function usarSondas() {
  const [estado, definir] = useState<Record<string, Situacao>>({})
  const [rodada, definirRodada] = useState(0)
  useEffect(() => {
    let vivo = true
    definir(Object.fromEntries(SONDAS.map((s) => [s.caminho, 'testando' as Situacao])))
    for (const s of SONDAS) {
      fetch(recurso(s.caminho) + `?sonda=${Date.now()}`, { credentials: 'omit', cache: 'no-store' })
        .then(async (r) => {
          const tipo = r.headers.get('content-type') ?? ''
          return r.ok && (tipo.includes('json') || (await r.text()).trimStart().startsWith('{')) ? 'aberto' : 'protegido'
        })
        .catch(() => 'falhou' as const)
        .then((x) => { if (vivo) definir((a) => ({ ...a, [s.caminho]: x as Situacao })) })
    }
    return () => { vivo = false }
  }, [rodada])
  return { estado, testar: () => definirRodada((n) => n + 1) }
}

const inteiro = (n: number | null | undefined) => Number(n ?? 0).toLocaleString('pt-BR')
const quem = (m: { chave: string; email: string | null; ip?: string | null }) =>
  m.email ?? (m.chave.startsWith('ip:') ? `Visitante sem conta${m.ip ? ` (IP ${m.ip})` : ''}` : 'Conta sem e-mail')

/**
 * Ajustes › Segurança (Tales, 11/12/2026: "uma maneira da gente ver nossas vulnerabilidades"). Mostra o que um
 * copiador ainda conseguiria baixar, quem mais recebeu conteúdo do cofre na semana (com bloqueio), os limites e
 * o rastreador da marca invisível dos comentários.
 */
export default function Seguranca() {
  const parte = defParte('seguranca')
  const p = usarPainel()
  const q = usarRpc<Resumo>(p.conta, 'admin_seguranca_resumo', {}, { validadeMs: 60_000 })
  const r = q.dados && typeof q.dados === 'object' ? q.dados : null
  const semFuncao = !r && !!q.erro && rpcInexistente(q.erro)
  const sondas = usarSondas()
  const abertos = SONDAS.filter((s) => sondas.estado[s.caminho] === 'aberto')

  const bloquear = async (m: { chave: string; email: string | null; ip?: string | null }, bloquear: boolean) => {
    const ok = await confirmar(bloquear
      ? { titulo: 'Bloquear o conteúdo para esta pessoa?', texto: <>{quem(m)} deixa de receber questões, comentários, resumos e flashcards até você desbloquear. A conta e o histórico continuam.</>, sim: 'Bloquear', perigo: true }
      : { titulo: 'Desbloquear?', texto: <>{quem(m)} volta a receber conteúdo normalmente.</>, sim: 'Desbloquear' })
    if (!ok) return
    try {
      await chamarRpc('admin_bloquear_conteudo', { p_chave: m.chave, p_motivo: 'Bloqueado no painel (consumo acima do normal)', p_bloquear: bloquear })
      avisoRapido(bloquear ? 'Bloqueado.' : 'Desbloqueado.')
      void q.recarregar()
    } catch { avisoRapido('Não deu para salvar agora.', 'erro') }
  }

  return <div className="a3-pilha a3-pilha--larga">
    <Cabeca area="Ajustes" titulo={parte.rotulo} pergunta={parte.pergunta}
      acoes={<button type="button" className="a3-botao a3-botao--contorno a3-botao--pequeno" onClick={() => { sondas.testar(); void q.recarregar() }}>
        <Icone nome="atualizar" tamanho={15} />Testar de novo</button>} />

    {semFuncao && <Faixa tom="aviso" titulo="Falta colar o SQL do cofre no Supabase">
      Cole <code>supabase/colar-no-painel/sql-20261211120000-cofre-conteudo.sql</code> no SQL Editor e adicione o segredo <code>SUPABASE_SERVICE_ROLE_KEY</code> no GitHub. O próximo deploy envia o acervo e liga a proteção.
    </Faixa>}

    <Painel titulo="O que um copiador consegue baixar agora" descricao="Testado ao vivo, deste navegador, sem login.">
      {abertos.length > 0
        ? <Faixa tom="erro" titulo={`${abertos.length} ${abertos.length === 1 ? 'porta aberta' : 'portas abertas'}`}>Estes arquivos ainda estão públicos. {CONTEUDO_PROTEGIDO ? 'A proteção está ligada no código: confira o último deploy.' : 'A proteção liga sozinha no deploy depois que o SQL e o segredo estiverem no lugar.'}</Faixa>
        : Object.values(sondas.estado).every((x) => x === 'protegido') && <Faixa tom="ok" titulo="Nenhuma porta aberta">Questões, gabaritos, comentários, resumos e flashcards só saem pelo cofre, com limite por conta.</Faixa>}
      <table className="a3-tabela"><thead><tr><th>Conteúdo</th><th>Endereço</th><th>Situação</th></tr></thead>
        <tbody>{SONDAS.map((s) => {
          const x = sondas.estado[s.caminho]
          return <tr key={s.caminho}><td>{s.nome}</td><td className="a3-mudo"><code>/{s.caminho}</code></td>
            <td>{x === 'aberto' ? <Selo tom="erro" solido>Aberto ao público</Selo> : x === 'protegido' ? <Selo tom="ok">Protegido</Selo> : x === 'falhou' ? <Selo tom="aviso">Sem resposta</Selo> : <span className="a3-mudo">testando…</span>}</td></tr>
        })}</tbody></table>
      <details className="us-detalhe"><summary>Aberto por decisão (Google e busca)</summary><ul>{ABERTOS_POR_DECISAO.map((t) => <li key={t}>{t}</li>)}</ul></details>
    </Painel>

    {!r ? (!q.erro && <Carregando linhas={4} texto="Lendo o cofre…" />) : <>
      <Painel titulo="Cofre" descricao={`Último envio do deploy: ${r.ultima_sincronizacao ? haQuanto(r.ultima_sincronizacao) : 'nunca'}.`}>
        <p>{Object.entries(r.cofre).map(([t, n]) => `${inteiro(n)} ${(NOMES[t] ?? t).toLowerCase()}`).join(' · ') || 'Vazio: o deploy ainda não enviou o acervo.'}</p>
        <p className="a3-mudo">Hoje: {inteiro(r.hoje.entregas)} itens entregues a {inteiro(r.hoje.contas)} contas e {inteiro(r.hoje.visitantes)} visitantes; {inteiro(r.hoje.recusas)} pedidos barrados.</p>
      </Painel>

      <Painel titulo="Quem mais recebeu conteúdo (7 dias)" descricao="Itens diferentes por pessoa. Uma pessoa estudando muito faz uns 200 por dia; acima de 500, ou com pedidos barrados, vale olhar.">
        {r.maiores.length === 0 ? <Estado titulo="Ninguém ainda" texto="Assim que o cofre estiver no ar, as entregas aparecem aqui." /> :
          <table className="a3-tabela"><thead><tr><th>Quem</th><th>7 dias</th><th>Hoje</th><th>Maior dia (questões)</th><th>Barrados</th><th>Última vez</th><th /></tr></thead>
            <tbody>{r.maiores.map((m) => {
              const suspeito = (m.pico_questoes_dia ?? 0) >= 500 || m.recusas > 0
              return <tr key={m.chave}>
                <td>{quem(m)} {m.premium && <Selo tom="ok">Assinante</Selo>} {m.bloqueado && <Selo tom="erro" solido>Bloqueado</Selo>} {suspeito && !m.bloqueado && <Selo tom="aviso">Olhar</Selo>}</td>
                <td className="num">{inteiro(m.total)}</td><td className="num">{inteiro(m.hoje)}</td><td className="num">{inteiro(m.pico_questoes_dia)}</td>
                <td className="num">{inteiro(m.recusas)}</td><td className="a3-mudo">{haQuanto(m.ultimo_em)}</td>
                <td><button type="button" className="a3-botao a3-botao--contorno a3-botao--pequeno" onClick={() => void bloquear(m, !m.bloqueado)}>{m.bloqueado ? 'Desbloquear' : 'Bloquear'}</button></td>
              </tr>
            })}</tbody></table>}
      </Painel>

      <Limites resumo={r} recarregar={() => void q.recarregar()} />
      <Rastreador />

      {r.bloqueados.length > 0 && <Painel titulo="Bloqueados">
        <table className="a3-tabela"><thead><tr><th>Quem</th><th>Motivo</th><th>Desde</th><th /></tr></thead>
          <tbody>{r.bloqueados.map((b) => <tr key={b.chave}><td>{quem(b)}</td><td className="a3-mudo">{b.motivo}</td><td className="a3-mudo">{haQuanto(b.criado_em)}</td>
            <td><button type="button" className="a3-botao a3-botao--contorno a3-botao--pequeno" onClick={() => void bloquear(b, false)}>Desbloquear</button></td></tr>)}</tbody></table>
      </Painel>}
    </>}
  </div>
}

function Limites({ resumo, recarregar }: { resumo: Resumo; recarregar: () => void }) {
  const [rascunho, definir] = useState(resumo.limites)
  const [global, definirGlobal] = useState(resumo.config.anonimo_global_hora)
  const [salvando, definirSalvando] = useState(false)
  useEffect(() => { definir(resumo.limites); definirGlobal(resumo.config.anonimo_global_hora) }, [resumo])
  const mudar = (tipo: string, campo: 'conta_hora' | 'conta_dia' | 'anonimo_dia', valor: number) =>
    definir((l) => l.map((x) => (x.tipo === tipo ? { ...x, [campo]: Math.max(0, Math.min(100000, valor || 0)) } : x)))
  const salvar = async () => {
    definirSalvando(true)
    try {
      for (const l of rascunho) await chamarRpc('admin_definir_limite_conteudo', { p_tipo: l.tipo, p_conta_hora: l.conta_hora, p_conta_dia: l.conta_dia, p_anonimo_dia: l.anonimo_dia })
      await chamarRpc('admin_definir_config_cofre', { p_anonimo_global_hora: global, p_marca_dagua: resumo.config.marca_dagua })
      avisoRapido('Limites salvos.')
      recarregar()
    } catch { avisoRapido('Não deu para salvar agora.', 'erro') } finally { definirSalvando(false) }
  }
  const marca = async (v: boolean) => {
    try { await chamarRpc('admin_definir_config_cofre', { p_anonimo_global_hora: global, p_marca_dagua: v }); avisoRapido(v ? 'Marca invisível ligada.' : 'Marca invisível desligada.'); recarregar() }
    catch { avisoRapido('Não deu para salvar agora.', 'erro') }
  }
  const campo = (l: Limite, c: 'conta_hora' | 'conta_dia' | 'anonimo_dia') =>
    <input className="a3-entrada num" type="number" min={0} max={100000} value={l[c]} onChange={(e) => mudar(l.tipo, c, Number(e.target.value))} style={{ maxWidth: 110 }} />
  return <Painel titulo="Limites" descricao="Itens diferentes por pessoa. Repetir o mesmo item não conta. Administrador não tem limite."
    acoes={<button type="button" className="a3-botao a3-botao--pequeno" onClick={() => void salvar()} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar limites'}</button>}>
    <table className="a3-tabela"><thead><tr><th>Conteúdo</th><th>Conta, por hora</th><th>Conta, por 24 h</th><th>Visitante sem conta, por 24 h</th></tr></thead>
      <tbody>{rascunho.map((l) => <tr key={l.tipo}><td>{NOMES[l.tipo] ?? l.tipo}</td><td>{campo(l, 'conta_hora')}</td><td>{campo(l, 'conta_dia')}</td><td>{campo(l, 'anonimo_dia')}</td></tr>)}</tbody></table>
    <label className="a3-campo" style={{ maxWidth: 360 }}><span>Teto de itens diferentes para todos os visitantes juntos, por hora (contra quem troca de IP)</span>
      <input className="a3-entrada num" type="number" min={0} value={global} onChange={(e) => definirGlobal(Math.max(0, Number(e.target.value) || 0))} /></label>
    <Interruptor marcado={resumo.config.marca_dagua} aoMudar={(v) => void marca(v)} titulo="Marca invisível nos comentários"
      descricao="Cada conta recebe o comentário com uma assinatura invisível. Um texto copiado diz de quem veio (abaixo)." />
  </Painel>
}

function Rastreador() {
  const [texto, definirTexto] = useState('')
  const [resposta, definirResposta] = useState<{ achou: boolean; chave?: string; email?: string | null; bloqueado?: boolean } | null>(null)
  const [buscando, definirBuscando] = useState(false)
  const buscar = async () => {
    definirBuscando(true)
    try { definirResposta(await chamarRpc('admin_identificar_marca', { p_texto: texto })) }
    catch { avisoRapido('Não deu para consultar agora.', 'erro') } finally { definirBuscando(false) }
  }
  return <Painel titulo="De quem é este texto?" descricao="Cole um trecho copiado de outro site, de um PDF ou de um grupo (selecionando e copiando direto da página, não digitado).">
    <label className="a3-campo"><span>Trecho</span><textarea className="a3-entrada" rows={4} value={texto} onChange={(e) => definirTexto(e.target.value)} /></label>
    <button type="button" className="a3-botao a3-botao--pequeno" onClick={() => void buscar()} disabled={buscando || !texto.trim()}>{buscando ? 'Procurando…' : 'Procurar a marca'}</button>
    {resposta && (resposta.achou
      ? <Faixa tom="erro" titulo="Marca encontrada">Este texto saiu do site para {resposta.email ?? (resposta.chave?.startsWith('ip:') ? 'um visitante sem conta' : resposta.chave ?? 'uma conta removida')}{resposta.bloqueado ? ' (já bloqueado).' : '.'}</Faixa>
      : <Faixa tom="aviso" titulo="Sem marca">O trecho não tem a marca: foi digitado de novo, copiado antes da proteção ou de uma parte sem marca (só o conceito e a explicação da correta são marcados).</Faixa>)}
  </Painel>
}

import { SeloClassificacoes } from '../ui/SeloClassificacoes'
import { SeloUltrassom } from '../ui/SeloUltrassom'
import { SeloVideo } from '../ui/SeloVideo'
import { dadosCortesia, origemDaCortesia } from '../../conta/resumoAcesso'
import { excluirConta } from '../../conta/exclusao'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { lerLocais, rotuloEtapa, rotuloProva } from '../../conta/perfilEstudo'
import { usarIndice } from '../../dados/usarIndice'
import { carregarIndice, usarCarga } from '../../classificacoes/dados'
import { chamarFuncao, chamarRpc } from '../../servicos/supabase'
import { PLANOS, STATUS_EVENTO, TIPOS_EVENTO, acertoAposRevisao, acertoPorTentativa, acertoReal, classificacaoDaPagina, nomeErro, porcentagem, rotuloOrigem, rotuloPagina } from '../../componentes/admin/formatos'
import { perfilDaFicha, type EnvioHistorico } from '../../componentes/admin/modelosEmail'
import { PARTE_COBRANCAS, codigoDaFalha, funcaoAusente, linkDoEvento, linkMercadoPago, reprocessarEvento, type EventoPagamento } from '../../componentes/admin/pagamentos'
import { CORTESIA_ADMIN, STATUS_PIX, motivoRecusa, proximaData, rotuloMeio, rotuloPlano, situacaoAssinatura } from '../../componentes/admin/rotulos'
import { classificacoesEmDestaque, diasDesde, indicacaoEmDestaque, planosEmDestaque, shortsEmDestaque, textoShorts, ultrassomEmDestaque, videosEmDestaque } from '../../componentes/admin/sinais'
import { CINCO_MIN, UM_MIN, rpcInexistente, usarRpc } from '../../componentes/admin/usarRpc'
import { usarPainel } from '../dados/painel'
import { estaOnline, nomeDe, type LinhaUsuario } from '../dados/pessoas'
import type { AbaFicha } from '../nav'
import { Icone } from '../ui/Icone'
import { data, dataHora, haQuanto, horario, iniciais, inteiro, reais } from '../ui/formato'
import { Achado, Barras, Colunas } from '../ui/graficos'
import { Carregando, Estado, Faixa, Painel, Selo, SeloQualidade, Situacao } from '../ui/kit'
import { Gaveta, avisoRapido, confirmar } from '../ui/sobreposicoes'
import { EditorCarta } from './cartas-comum'
import { temperatura } from './Inicio'

interface Detalhe {
  respostas: Array<{ id: string; c: string | null; primeira: string | null }>
  sessoes: Array<{ id: string; descricao: string; concluidaEm: number; total?: number; acertos?: number }>
  favoritas: number; anotacoes: number; oculto_ranking: boolean
  cortesia: { ate: string | null; motivo: string | null } | null
  aparelho: { descricao: string | null; entrou_em: string; visto_em: string } | null
  emails_conquistas: boolean
  emails: Array<{ tipo: string; marco: number | null; assunto: string | null; status: string; em: string }>
  perfil: { situacao: string | null; servico: string | null; cidade: string | null; uf: string | null; confirmado: boolean } | null
}
interface Atividade {
  por_dia: Array<{ dia: string; tentativas: number; questoes: number; acertos: number }>
  horas: Array<{ hora: number; n: number }>
  visitas: Array<{ pagina: string; questao: string | null; em: string }>
  agora: { pagina: string | null; questao: string | null; pagina_em: string | null; visto_em: string; online: boolean } | null
  conta: { nascimento: string | null; whatsapp: string | null; novidades: boolean | null; confirmado_em: string | null; ultimo_login: string | null; provedor: string | null } | null
}
interface FichaExtra {
  perfil: { situacao: string | null; ano_residencia: string | null; servico: string | null; locais_trabalho: string[]; provas: string[]; perfil_atualizado_em: string | null } | null
  planos: { vezes: number; primeira: string | null; ultima: string | null; condicoes_vezes: number; condicoes_ultima: string | null; visitas: Array<{ pagina: string; em: string }> } | null
  flashcards: {
    progresso: { cartas: number; acertos: number; erros: number; acertos_primeira: number; erros_primeira: number; para_revisar: number; ultima_resposta: string | null; sincronizado_em: string | null
      recordes: { andarMaximo?: number; torreMaximo?: number; partidas?: number; chefesDerrotados?: number; melhorSequencia?: number; respostas?: number } } | null
    servidor: { respostas: number; unicos: number; hoje: number; semana: number; primeira: string | null; ultima: string | null; dias_30: number; por_dia: Array<{ dia: string; n: number; cartas: number }> } | null
    cripta: { partidas: number; partidas_torre: number; andar_max: number | null; andar_max_dificil: number | null; torre_max: number | null; ultima: string | null; recentes: Array<{ modo: string; nivel: string; andar: number; em: string }> } | null
  }
}
interface AssinaturaDoUsuario {
  assinaturas: Array<{ id: string; plano: string; status: string; meio: 'pix' | 'cartao'; id_externo: string | null; inicio_periodo: string | null; fim_periodo: string | null; cancelar_ao_fim: boolean; cancelada_em: string | null
    ultima_cobranca_id: string | null; ultima_cobranca_em: string | null; criada_em: string; atualizada_em: string; valor: number | null
    motivo_falha?: string | null; falha_em?: string | null }>
  pix: Array<{ id: string; plano: string; valor: number; status: string; pagamento_id: string | null; expira_em: string; criada_em: string; atualizada_em: string }>
  eventos: EventoPagamento[]
  conta_teste: boolean
}

const FUSO = 'America/Sao_Paulo'
const diaSP = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: FUSO })
const idade = (n: string | null | undefined) => { if (!n) return null; const a = Math.floor((Date.now() - new Date(`${n}T12:00:00`).getTime()) / (365.25 * 864e5)); return a > 0 && a < 110 ? a : null }
const ABAS: Array<[AbaFicha, string]> = [['resumo', 'Resumo'], ['atividade', 'Atividade'], ['assinatura', 'Assinatura'], ['carta', 'Carta'], ['acoes', 'Ações']]

/** Ficha de uma pessoa, aberta de qualquer parte do painel (a lista de trás fica como estava). */
export default function Ficha({ idUsuario, abaInicial = 'resumo', aoFechar }: { idUsuario: string; abaInicial?: AbaFicha; aoFechar: () => void }) {
  const p = usarPainel()
  const u = p.usuarios?.find(x => x.id_usuario === idUsuario) ?? null
  const [aba, definirAba] = useState<AbaFicha>(abaInicial)
  useEffect(() => { definirAba(abaInicial) }, [idUsuario, abaInicial])
  if (!u) return <Gaveta aberta aoFechar={aoFechar} titulo="Ficha da pessoa">
    <div style={{ padding: 20 }}>{p.usuariosQ.carregando || !p.usuariosQ.dados ? <Carregando linhas={6} texto="Carregando a lista de pessoas…" /> : <Estado titulo="Pessoa não encontrada" texto="Ela não está na lista de contas desta atualização. Atualize o painel e tente de novo." />}</div>
  </Gaveta>
  return <FichaPessoa u={u} aba={aba} definirAba={definirAba} aoFechar={aoFechar} />
}

function FichaPessoa({ u, aba, definirAba, aoFechar }: { u: LinhaUsuario; aba: AbaFicha; definirAba: (a: AbaFicha) => void; aoFechar: () => void }) {
  const { conta, sinais } = usarPainel()
  const indicacao = sinais.get(u.id_usuario)?.indicacao_ultima
  const indicacaoRecente = indicacaoEmDestaque(indicacao)
  const sinalPessoa = sinais.get(u.id_usuario)
  const shortsRecente = shortsEmDestaque(sinalPessoa?.shorts_ultima)
  const { indice } = usarIndice()
  const args = useMemo(() => ({ p_id: u.id_usuario }), [u.id_usuario])
  const detalheQ = usarRpc<Detalhe>(conta, 'detalhe_usuario_admin', args)
  // Minuto a minuto só aqui, com a ficha aberta (uma pessoa, consulta leve); fechou a ficha, parou.
  const atividadeQ = usarRpc<Atividade>(conta, 'atividade_usuario_admin', args, { atualizarCada: UM_MIN, validadeMs: UM_MIN })
  const extraQ = usarRpc<FichaExtra>(conta, 'ficha_extra_usuario_admin', args, { atualizarCada: CINCO_MIN })
  const detalhe = detalheQ.dados ?? null
  const bruta = atividadeQ.dados ?? null
  const atividade = bruta?.agora ? { ...bruta, agora: { ...bruta.agora, online: estaOnline(bruta.agora) } } : bruta
  const extra = extraQ.dados ?? null
  const semExtra = !extra && !!extraQ.erro && rpcInexistente(extraQ.erro)

  const porTema = useMemo(() => {
    if (!indice || !detalhe) return []
    const temaDe = new Map(indice.questoes.map(q => [q.id, q.t]))
    const soma = new Map<number, { c: number; e: number; c1: number; e1: number }>()
    for (const r of detalhe.respostas) {
      const t = temaDe.get(r.id); if (t === undefined || r.c === null) continue
      const it = soma.get(t) ?? { c: 0, e: 0, c1: 0, e1: 0 }
      if (r.c === 'true') it.c++; else if (r.c === 'false') it.e++
      const pr = r.primeira ?? r.c
      if (pr === 'true') it.c1++; else if (pr === 'false') it.e1++
      soma.set(t, it)
    }
    return [...soma].map(([t, v]) => ({ slug: indice.temas[t]?.slug ?? '', nome: indice.temas[t]?.nome ?? String(t), acerto: porcentagem(v.c1, v.c1 + v.e1) ?? 0, aposRevisao: porcentagem(v.c, v.c + v.e) ?? 0, total: v.c + v.e })).sort((a, b) => b.total - a.total)
  }, [indice, detalhe])

  const situacao = extra?.perfil?.situacao ?? detalhe?.perfil?.situacao ?? u.situacao ?? null
  const ano = extra?.perfil?.ano_residencia ?? u.ano_residencia ?? null
  const servico = extra?.perfil?.servico ?? detalhe?.perfil?.servico ?? u.servico ?? null
  const locais = lerLocais(extra?.perfil?.locais_trabalho, servico ?? '')
  const provas = extra?.perfil?.provas?.length ? extra.perfil.provas : (u.provas ?? '').split(',').filter(Boolean)
  const cidadeUf = [detalhe?.perfil?.cidade ?? u.cidade, detalhe?.perfil?.uf ?? u.uf].filter(Boolean).join('/')
  const cortesiaVale = !!detalhe?.cortesia && (!detalhe.cortesia.ate || new Date(detalhe.cortesia.ate) > new Date())
  const assinatura = usarAssinaturaDaFicha(u.id_usuario)
  const linhasAssinatura = assinatura.dados?.assinaturas
  const temPeriodoPago = linhasAssinatura?.some(a => {
    const s = situacaoAssinatura({ ...a, id_usuario: u.id_usuario })
    return !!a.ultima_cobranca_em && (s.chave === 'ativa' || s.chave === 'cancelada_com_acesso')
  })
  const primeiraCobrancaPendente = linhasAssinatura?.some(a => situacaoAssinatura({ ...a, id_usuario: u.id_usuario }).chave === 'primeira_cobranca')
  const mostrarCortesia = cortesiaVale && !temPeriodoPago && (!linhasAssinatura || primeiraCobrancaPendente || u.plano_vigente === 'cortesia')
  const planos = extra?.planos ?? null
  const viuPlanos = !!planos && planos.vezes > 0
  const diasPlanos = diasDesde(planos?.ultima)
  const planosRecente = viuPlanos && planosEmDestaque(planos?.ultima)
  const fc = extra?.flashcards
  const fcCartas = Math.max(fc?.servidor?.unicos ?? 0, fc?.progresso?.cartas ?? 0)
  const usaFlashcards = fcCartas > 0 || (fc?.cripta?.partidas ?? 0) > 0
  const perfilReserva = useMemo(() => perfilDaFicha(u, {
    areas: porTema.filter(t => t.slug).map(t => ({ slug: t.slug, total: t.total, certas: Math.round(t.total * t.aposRevisao / 100) })),
    horas: atividade?.horas ?? [], provas, situacao, ano, flashcards: extra ? fcCartas : null, viuPlanos: planos?.vezes ?? null,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [u, porTema, atividade, extra, situacao, ano, provas.join(','), fcCartas, planos?.vezes])
  const historicoReserva = useMemo<EnvioHistorico[]>(() => (detalhe?.emails ?? []).map(e => ({ tipo: e.tipo, marco: e.marco, assunto: e.assunto, status: e.status, em: e.em, origem: e.tipo === 'marco' || e.tipo === 'relatorio' ? 'automatico' : e.tipo === 'lembrete' ? 'lote' : 'manual' })), [detalhe])
  const aguardandoCobranca = primeiraCobrancaPendente && !temPeriodoPago && !mostrarCortesia
  const plano = u.administrador ? CORTESIA_ADMIN
    : mostrarCortesia ? 'Cortesia'
      : aguardandoCobranca ? 'Aguardando primeira cobrança'
        : u.plano_vigente && u.plano_vigente !== 'cortesia' ? `Assinante ${PLANOS[u.plano_vigente]?.toLowerCase() ?? u.plano_vigente}`
          : cortesiaVale || u.plano_vigente === 'cortesia' ? 'Cortesia' : 'Plano grátis'

  const topo = <span className="a3-avatar a3-avatar--grande">{iniciais(u.nome ?? u.email)}{u.online && <i className="a3-ponto a3-ponto--vivo" />}</span>
  // Quem é, logo abaixo do nome (Tales, 03/11/2026): etapa, serviço, cidade e aparelho; o Resumo repete com detalhes.
  const aparelho = detalhe?.aparelho?.descricao && detalhe.aparelho.descricao !== 'suporte' ? detalhe.aparelho.descricao : u.aparelho ?? null
  const quem = [situacao ? rotuloEtapa(situacao, ano) : null, servico, cidadeUf || null, aparelho].filter((x): x is string => !!x)
  const subtitulo = <div style={{ display: 'grid', gap: 8 }}>
    {quem.length > 0 && <span className="a3-ficha-quem">{quem.map(x => <span key={x}>{x}</span>)}</span>}
    <span>{u.email ?? 'conta sem e-mail'} · conta criada {haQuanto(u.criado_em)}</span>
    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <Selo tom={u.administrador ? 'ok' : aguardandoCobranca ? 'aviso' : u.plano_vigente || cortesiaVale ? 'ok' : undefined}>{plano}{plano === 'Cortesia' && detalhe?.cortesia?.ate ? ` até ${data(detalhe.cortesia.ate)}` : ''}</Selo>
      {indicacaoRecente && <span className="a3-tag a3-tag--indicacao">Viu Indique e ganhe em 24 h · {haQuanto(indicacao)}</span>}
      {shortsRecente && sinalPessoa && <span className="a3-tag a3-tag--shorts">{textoShorts(sinalPessoa, haQuanto)}</span>}
      <SeloVideo sinal={sinalPessoa} />
      <SeloUltrassom ultima={sinalPessoa?.ultrassom_ultima} />
      <SeloClassificacoes ultima={sinalPessoa?.classificacoes_ultima} />
      {viuPlanos && <Selo tom={planosRecente && !u.plano_vigente ? 'aviso' : undefined}>Viu os planos {diasPlanos === 0 ? 'hoje' : diasPlanos === 1 ? 'ontem' : `há ${diasPlanos} dias`}{planos!.vezes > 1 ? ` · ${planos!.vezes}×` : ''}</Selo>}
      {(planos?.condicoes_vezes ?? 0) > 0 && <Selo tom="aviso">Abriu as condições</Selo>}
      {usaFlashcards && <Selo>Usa flashcards</Selo>}
      {u.administrador && <Selo solido>Admin</Selo>}
      {detalhe?.oculto_ranking && <Selo contorno>Fora do ranking</Selo>}
      {detalhe?.perfil && !detalhe.perfil.confirmado && <Selo tom="erro">E-mail não confirmado</Selo>}
    </span>
  </div>

  // A ficha é uma página corrida (Tales, 04/11/2026): o índice no alto leva a cada parte; abrir "na carta" rola até ela.
  const corpo = useRef<HTMLDivElement>(null)
  const [cartaAberta, abrirCarta] = useState(aba === 'carta')
  const irPara = useCallback((id: AbaFicha) => {
    definirAba(id)
    if (id === 'carta') abrirCarta(true)
    requestAnimationFrame(() => corpo.current?.querySelector(`#ficha-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [definirAba])
  useEffect(() => { if (aba !== 'resumo' && detalhe) irPara(aba) }, [detalhe ? 1 : 0]) // eslint-disable-line react-hooks/exhaustive-deps
  // Rolando a ficha, o índice acende a parte que está na tela.
  useEffect(() => {
    const raiz = corpo.current
    if (!raiz || !detalhe || typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver(es => { const v = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) definirAba(v.target.id.replace('ficha-', '') as AbaFicha) }, { rootMargin: '-80px 0px -60% 0px' })
    raiz.querySelectorAll('.fx-secao').forEach(el => obs.observe(el))
    return () => obs.disconnect()
  }, [detalhe ? 1 : 0, definirAba]) // eslint-disable-line react-hooks/exhaustive-deps
  const temp = !u.plano_vigente && !u.administrador ? temperatura(u, { planos_ultima: planos?.ultima ?? null, planos_vezes: planos?.vezes ?? 0 } as never, diaSP(new Date()), null) : null

  return <Gaveta aberta aoFechar={aoFechar} titulo={nomeDe(u)} subtitulo={subtitulo} topo={topo} largura={960} indicacao={indicacaoRecente} shorts={shortsRecente} videos={videosEmDestaque(sinalPessoa?.videos_ultima)} ultrassom={ultrassomEmDestaque(sinalPessoa?.ultrassom_ultima)} classificacoes={classificacoesEmDestaque(sinalPessoa?.classificacoes_ultima)} destaque={planosRecente && !u.plano_vigente && !u.administrador}>
    <nav className="fx-indice" aria-label="Partes da ficha">
      {ABAS.map(([id, r]) => <button key={id} type="button" aria-current={aba === id ? 'true' : undefined} onClick={() => irPara(id)}>{r}</button>)}
    </nav>
    <div ref={corpo} className="fx-corpo">
      {!detalhe ? (detalheQ.erro ? <Estado tipo="erro" titulo="A ficha não abriu" texto="Confira se a migração 202609290200_painel_admin_2.sql foi aplicada." /> : <Carregando linhas={8} texto="Carregando a ficha…" />) : <>
        <section id="ficha-resumo" className="fx-secao">
          <BeneficioDaPessoa u={u}/>
          <Retrato u={u} atividade={atividade} porTema={porTema} extra={extra} temp={temp} semAtividade={!atividade && !!atividadeQ.erro} />
          {viuPlanos && !u.plano_vigente && <Faixa tom={planosRecente ? 'aviso' : undefined} titulo={`Olhou os preços ${planos!.vezes > 1 ? `${planos!.vezes} vezes` : 'uma vez'} nos últimos 30 dias`}
            acao={<button type="button" className="a3-botao a3-botao--contorno a3-botao--pequeno" onClick={() => irPara('carta')}>Escrever uma carta</button>}>
            Última vez {planos?.ultima ? `${haQuanto(planos.ultima)}, às ${horario(planos.ultima)}` : ''}.{(planos?.condicoes_vezes ?? 0) > 0 ? ` Também abriu as Condições da Assinatura (${planos!.condicoes_vezes}×), o passo antes do checkout.` : ''} Ainda não assina.
          </Faixa>}
          <AbaResumo u={u} detalhe={detalhe} atividade={atividade} extra={extra} semExtra={semExtra} porTema={porTema}
            perfil={{ situacao, ano, servico, locais, provas, cidadeUf }} />
        </section>
        <section id="ficha-atividade" className="fx-secao"><TituloSecao n={2} titulo="Atividade" texto="Os últimos 30 dias, o horário em que estuda e tudo o que fez, do mais recente ao mais antigo." />
          <AbaAtividade u={u} detalhe={detalhe} atividade={atividade} extra={extra} semAtividade={!atividade && !!atividadeQ.erro} /></section>
        <section id="ficha-assinatura" className="fx-secao"><TituloSecao n={3} titulo="Assinatura" texto="Planos, pedidos Pix e os avisos do Mercado Pago desta pessoa." />
          <AbaAssinatura idUsuario={u.id_usuario} email={u.email} cortesiaAte={cortesiaVale ? detalhe?.cortesia?.ate : undefined} assinatura={assinatura} aoCarta={() => irPara('carta')} /></section>
        <section id="ficha-carta" className="fx-secao"><TituloSecao n={4} titulo="Carta" texto="Uma carta escrita para esta pessoa, com prévia antes de enviar." />
          {u.administrador ? <Estado compacto titulo="Conta de administrador" texto="Cartas não são enviadas para administradores." />
            : cartaAberta ? <EditorCarta usuario={u} perfilReserva={perfilReserva} historicoReserva={historicoReserva} querReserva={detalhe.emails_conquistas} aoEnviar={() => void detalheQ.recarregar()} />
            : <button type="button" className="fx-abrir-carta" onClick={() => abrirCarta(true)}><Icone nome="carta" tamanho={18} /><span>Escrever uma carta para {nomeDe(u).split(' ')[0]}<small>{detalhe.emails.length ? `${detalhe.emails.length} e-mails já enviados · o último ${haQuanto(detalhe.emails[0]?.em)}` : 'nenhum e-mail enviado ainda'}</small></span></button>}
        </section>
        <section id="ficha-acoes" className="fx-secao"><TituloSecao n={5} titulo="Ações" texto="Cortesia, ranking e desconectar. Cada ação vale na hora." />
          <AbaAcoes u={u} detalhe={detalhe} cortesiaVale={cortesiaVale} recarregar={detalheQ.recarregar} aoExcluir={aoFechar} /></section>
      </>}
    </div>
  </Gaveta>
}

function TituloSecao({ n, titulo, texto }: { n: number; titulo: string; texto: string }) {
  return <header className="fx-titulo"><span aria-hidden="true">{n}</span><div><h2>{titulo}</h2><p>{texto}</p></div></header>
}

/**
 * O retrato da pessoa no alto da ficha: onde está agora, os números que importam e a leitura rápida em frases
 * (quando estuda, tema mais forte e mais fraco, constância, termômetro de compra).
 */
function Retrato({ u, atividade, porTema, extra, temp, semAtividade }: {
  u: LinhaUsuario; atividade: Atividade | null; porTema: Array<{ nome: string; acerto: number; total: number }>; extra: FichaExtra | null
  temp: ReturnType<typeof temperatura> | null; semAtividade: boolean
}) {
  const a1 = acertoReal(u), ar = acertoAposRevisao(u)
  const hojeChave = diaSP(new Date())
  const hoje = atividade?.por_dia.find(d => d.dia === hojeChave)
  const dias = atividade?.por_dia.filter(d => d.questoes > 0).length ?? null
  const horas = atividade?.horas ?? []
  const pico = horas.length ? horas.reduce((m, h) => h.n > m.n ? h : m) : null
  const turno = pico ? (pico.hora < 6 ? 'de madrugada' : pico.hora < 12 ? 'de manhã' : pico.hora < 18 ? 'à tarde' : 'à noite') : null
  const comBase = porTema.filter(t => t.total >= 10)
  const forte = comBase.length ? comBase.reduce((m, t) => t.acerto > m.acerto ? t : m) : null
  const fraco = comBase.length > 1 ? comBase.reduce((m, t) => t.acerto < m.acerto ? t : m) : null
  const fc = extra?.flashcards.servidor
  const agora = atividade?.agora
  return <div className="fx-retrato">
    <div className={'fx-agora' + (agora?.online ? ' vivo' : '')}>
      {agora?.online ? <i className="a3-ponto a3-ponto--vivo" aria-hidden="true" /> : <Icone nome="olho" tamanho={16} />}
      <span><b>{agora?.online ? 'Online agora' : 'Última página vista'}</b>{' '}
        {semAtividade ? 'navegação ainda não registrada' : agora?.pagina ? <>{rotuloPagina(agora.pagina)}{agora.questao && <> · <a className="fx-link" href={`#/questao/${agora.questao}`} target="_blank" rel="noopener noreferrer">{agora.questao}</a></>}{!agora.online && ` · ${haQuanto(agora.visto_em)}`}</> : 'ainda sem registro'}</span>
    </div>
    <div className="fx-numeros">
      <div><span>Questões</span><b>{inteiro(u.respondidas)}</b><small>{inteiro(u.respondidas_7d)} na semana</small></div>
      <div><span>{a1 !== null ? 'Acerto real' : 'Acerto'}</span><b>{(a1 ?? ar) === null ? '—' : `${a1 ?? ar}%`}</b><small>{a1 !== null && ar !== null ? `${ar}% após revisão` : '1ª tentativa'}</small></div>
      <div><span>Hoje</span><b>{inteiro(hoje?.questoes ?? u.respondidas_hoje ?? 0)}</b><small>{hoje?.tentativas ? `${Math.round((hoje.acertos / hoje.tentativas) * 100)}% de acerto` : 'nada ainda'}</small></div>
      <div><span>Dias estudando</span><b>{dias ?? '—'}</b><small>dos últimos 30</small></div>
    </div>
    <div className="fx-leitura">
      {pico && <Achado icone={<Icone nome="relogio" tamanho={16} />} titulo="Quando estuda">Estuda mais <b>{turno}</b>; o horário mais forte é das <b>{pico.hora}h às {pico.hora + 1}h</b>.</Achado>}
      {dias !== null && <Achado icone={<Icone nome="calendario" tamanho={16} />} titulo="Constância"><b>{dias} de 30 dias</b> com questões{dias >= 20 ? ': muito constante.' : dias >= 10 ? ': ritmo bom.' : dias >= 3 ? ': ainda irregular.' : ': quase parado.'}</Achado>}
      {forte && <Achado icone={<Icone nome="estrela" tamanho={16} />} titulo="Tema mais forte"><b>{forte.nome}</b>, {forte.acerto}% de acerto em {forte.total} questões.</Achado>}
      {fraco && fraco !== forte && <Achado tom="ouro" icone={<Icone nome="alerta" tamanho={16} />} titulo="Tema mais fraco"><b>{fraco.nome}</b>, {fraco.acerto}% em {fraco.total} questões. Bom assunto para uma carta.</Achado>}
      {fc && fc.respostas > 0 && <Achado icone={<Icone nome="livro" tamanho={16} />} titulo="Flashcards"><b>{inteiro(fc.unicos)} cartas</b> diferentes, {inteiro(fc.semana)} respostas na semana.</Achado>}
      {temp && <Achado tom="ouro" icone={<Icone nome="raio" tamanho={16} />} titulo="Termômetro de compra"><b>{temp.rotulo}</b> ({temp.pontos} {temp.pontos === 1 ? 'ponto' : 'pontos'}): soma ter visto os planos, questões no total e estar online.</Achado>}
    </div>
  </div>
}

function Bloco({ titulo, extra, children }: { titulo: string; extra?: ReactNode; children: ReactNode }) {
  return <section className="a3-ficha-bloco"><header><h3 className="a3-titulo-3">{titulo}</h3>{extra && <span className="a3-mudo a3-pequeno">{extra}</span>}</header>{children}</section>
}
function Numero({ rotulo, valor, apoio }: { rotulo: string; valor: ReactNode; apoio?: ReactNode }) {
  return <div className="a3-metrica" style={{ padding: '14px 16px' }}><span className="a3-rotulo">{rotulo}</span><span className="a3-metrica__valor" style={{ fontSize: 24 }}>{valor}</span>{apoio && <span className="a3-metrica__linha">{apoio}</span>}</div>
}

function AbaResumo({ u, detalhe, atividade, extra, semExtra, porTema, perfil }: {
  u: LinhaUsuario; detalhe: Detalhe; atividade: Atividade | null; extra: FichaExtra | null; semExtra: boolean
  porTema: Array<{ nome: string; acerto: number; aposRevisao: number; total: number }>
  perfil: { situacao: string | null; ano: string | null; servico: string | null; locais: string[]; provas: string[]; cidadeUf: string }
}) {
  const fc = extra?.flashcards
  const fcProg = fc?.progresso ?? null, fcServ = fc?.servidor ?? null, fcCripta = fc?.cripta ?? null
  const fcCartas = Math.max(fcServ?.unicos ?? 0, fcProg?.cartas ?? 0)
  const fcAcerto = fcProg ? porcentagem(fcProg.acertos, fcProg.acertos + fcProg.erros) : null
  const usaFlashcards = fcCartas > 0 || (fcCripta?.partidas ?? 0) > 0
  return <>
    <Bloco titulo="Flashcards" extra={fcServ?.ultima ? `última resposta ${haQuanto(fcServ.ultima)}` : undefined}>
      {semExtra ? <p className="a3-mudo">Cole no Supabase a parte 25 para acompanhar os flashcards e quem abriu os planos.</p> : !extra ? <Carregando linhas={2} /> : !usaFlashcards ? <p className="a3-mudo">Ainda não usou os flashcards.</p> :
        <div className="a3-painel"><div className="a3-faixa-metricas" style={{ '--colunas': 4 } as React.CSSProperties}>
          <Numero rotulo="Cartas diferentes" valor={inteiro(fcCartas)} apoio={`${inteiro(fcServ?.semana ?? 0)} respostas na semana`} />
          <Numero rotulo="Acerto" valor={fcAcerto === null ? '—' : `${fcAcerto}%`} apoio={fcProg ? `${porcentagem(fcProg.acertos_primeira, fcProg.acertos_primeira + fcProg.erros_primeira) ?? '—'}% na 1ª vez` : 'sem progresso sincronizado'} />
          <Numero rotulo="Andar máximo" valor={Math.max(fcCripta?.andar_max ?? 0, fcProg?.recordes?.andarMaximo ?? 0) || '—'} apoio={fcCripta?.andar_max_dificil ? `${fcCripta.andar_max_dificil} no difícil` : 'no Torneio'} />
          <Numero rotulo="Partidas" valor={inteiro(Math.max(fcCripta?.partidas ?? 0, fcProg?.recordes?.partidas ?? 0))} apoio={`${fcServ?.dias_30 ?? 0} dias com flashcards em 30`} />
        </div></div>}
    </Bloco>
    {porTema.length > 0 && <Bloco titulo="Acerto real por tema" extra="1ª tentativa · embaixo do nome, quantas questões e o acerto após revisão">
      <Barras formato={v => `${v}%`} itens={porTema.map(t => ({ nome: t.nome, valor: t.acerto, detalhe: `${t.total} questões · ${t.aposRevisao}% após revisão` }))} />
    </Bloco>}
    <p className="a3-mudo a3-pequeno">{detalhe.favoritas} favoritas · {detalhe.anotacoes} anotações{acertoPorTentativa(u) !== null ? ` · ${acertoPorTentativa(u)}% de acerto por tentativa (como a pessoa vê)` : ''}</p>
    <div className="a3-grade a3-grade--2">
      <Bloco titulo="Perfil">
        <dl className="a3-pares">
          <div><dt>Etapa</dt><dd>{perfil.situacao ? rotuloEtapa(perfil.situacao, perfil.ano) : '—'}</dd></div>
          <div><dt>Serviço</dt><dd>{perfil.servico ?? '—'}</dd></div>
          {perfil.locais.length > 0 && <div><dt>Também em</dt><dd>{perfil.locais.join(', ')}</dd></div>}
          <div><dt>Cidade</dt><dd>{perfil.cidadeUf || '—'}</dd></div>
          <div><dt>Provas</dt><dd>{perfil.provas.length ? perfil.provas.map(rotuloProva).join(', ') : '—'}</dd></div>
          {extra?.perfil?.perfil_atualizado_em && <div><dt>Perfil atualizado</dt><dd>{data(extra.perfil.perfil_atualizado_em)}</dd></div>}
        </dl>
      </Bloco>
      <Bloco titulo="Conta">
        <dl className="a3-pares">
          <div><dt>Criada</dt><dd>{data(u.criado_em)}</dd></div>
          {u.origem && <div><dt>Chegou por</dt><dd>{rotuloOrigem(u.origem)}</dd></div>}
          <div><dt>Aparelho</dt><dd>{detalhe.aparelho?.descricao && detalhe.aparelho.descricao !== 'suporte' ? detalhe.aparelho.descricao : '—'}</dd></div>
          {atividade?.conta && <>
            <div><dt>Último login</dt><dd>{haQuanto(atividade.conta.ultimo_login)}</dd></div>
            <div><dt>Entrou por</dt><dd>{atividade.conta.provedor === 'google' ? 'Google' : 'E-mail e senha'}</dd></div>
            <div><dt>E-mail confirmado</dt><dd>{atividade.conta.confirmado_em ? data(atividade.conta.confirmado_em) : 'não'}</dd></div>
            {idade(atividade.conta.nascimento) && <div><dt>Idade</dt><dd>{idade(atividade.conta.nascimento)} anos</dd></div>}
            {atividade.conta.whatsapp && <div><dt>WhatsApp</dt><dd><a className="a3-link" href={`https://wa.me/55${atividade.conta.whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')}`} target="_blank" rel="noopener noreferrer">{atividade.conta.whatsapp}</a></dd></div>}
            <div><dt>Quer novidades</dt><dd>{atividade.conta.novidades ? 'sim' : 'não'}</dd></div>
          </>}
        </dl>
      </Bloco>
    </div>
    <div style={{ height: 12 }} />
  </>
}

interface EventoFicha { em: number; tipo: 'planos' | 'condicoes' | 'pagina' | 'classificacao' | 'sessao' | 'cripta' | 'email' | 'conta'; titulo: ReactNode; detalhe?: ReactNode }

function AbaAtividade({ u, detalhe, atividade, extra, semAtividade }: { u: LinhaUsuario; detalhe: Detalhe; atividade: Atividade | null; extra: FichaExtra | null; semAtividade: boolean }) {
  const { dados: indiceClassificacoes } = usarCarga(carregarIndice, 'indice-classificacoes')
  const dias30 = useMemo(() => {
    const porDia = new Map((atividade?.por_dia ?? []).map(d => [d.dia, d]))
    const cartas = new Map((extra?.flashcards.servidor?.por_dia ?? []).map(d => [d.dia, d.n]))
    return Array.from({ length: 30 }, (_, i) => {
      const d = new Date(Date.now() - (29 - i) * 864e5), k = diaSP(d)
      return { longo: d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: FUSO }), curto: d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO }), q: porDia.get(k)?.questoes ?? 0, f: cartas.get(k) ?? 0 }
    })
  }, [atividade, extra])
  const grupos = useMemo(() => {
    const ev: EventoFicha[] = []
    const nomes = new Map(indiceClassificacoes?.classificacoes.map(c => [c.id, c.nome]))
    for (const v of atividade?.visitas ?? []) {
      const planos = v.pagina === '/assinatura', cond = v.pagina === '/condicoes-assinatura'
      const ficha = classificacaoDaPagina(v.pagina)
      if (ficha || v.pagina === '/classificacoes') {
        ev.push({
          em: Date.parse(v.em), tipo: 'classificacao',
          titulo: ficha
            ? <>Abriu a classificação <a className="a3-link a3-link--classificacao" href={`#/classificacoes/${ficha}`} target="_blank" rel="noopener noreferrer">{nomes.get(ficha) ?? ficha.toUpperCase()}</a></>
            : 'Abriu o catálogo de classificações',
        })
        continue
      }
      ev.push({ em: new Date(v.em).getTime(), tipo: planos ? 'planos' : cond ? 'condicoes' : 'pagina', titulo: planos ? 'Abriu a página de planos (preços)' : cond ? 'Abriu as Condições da Assinatura (passo antes do checkout)' : rotuloPagina(v.pagina), detalhe: v.questao ? <a className="a3-link" href={`#/questao/${v.questao}`} target="_blank" rel="noopener noreferrer">{v.questao}</a> : undefined })
    }
    const vistos = new Set(ev.map(e => `${e.tipo}|${e.em}`))
    for (const v of extra?.planos?.visitas ?? []) { const tipo = v.pagina === '/assinatura' ? 'planos' : 'condicoes', em = new Date(v.em).getTime(); if (!vistos.has(`${tipo}|${em}`)) ev.push({ em, tipo, titulo: tipo === 'planos' ? 'Abriu a página de planos (preços)' : 'Abriu as Condições da Assinatura' }) }
    for (const s of detalhe.sessoes) ev.push({ em: s.concluidaEm, tipo: 'sessao', titulo: <>Concluiu uma sessão: {s.descricao}</>, detalhe: s.total ? `${s.acertos ?? '?'} de ${s.total} certas` : undefined })
    for (const c of extra?.flashcards.cripta?.recentes ?? []) ev.push({ em: new Date(c.em).getTime(), tipo: 'cripta', titulo: c.modo === 'torre' ? 'Partida na Torre do Título (flashcards)' : 'Partida no Torneio de Flashcards', detalhe: `andar ${c.andar}${c.nivel === 'dificil' ? ' · difícil' : ''}` })
    for (const e of detalhe.emails) ev.push({ em: new Date(e.em).getTime(), tipo: 'email', titulo: <>E-mail: {e.assunto ?? (e.tipo === 'marco' && e.marco ? `emblema de ${e.marco} questões` : e.tipo)}</>, detalhe: e.status === 'enviado' ? (e.tipo === 'marco' ? 'automático' : 'enviado por você') : `não saiu (${e.status})` })
    ev.push({ em: new Date(u.criado_em).getTime(), tipo: 'conta', titulo: 'Criou a conta', detalhe: u.origem ? `chegou por ${rotuloOrigem(u.origem)}` : undefined })
    const ord = ev.filter(e => Number.isFinite(e.em)).sort((a, b) => b.em - a.em).slice(0, 160)
    const mapa = new Map<string, EventoFicha[]>()
    for (const e of ord) { const k = new Date(e.em).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: FUSO }); mapa.set(k, [...(mapa.get(k) ?? []), e]) }
    return [...mapa]
  }, [atividade, extra, detalhe, u.criado_em, u.origem, indiceClassificacoes])
  const marca: Record<EventoFicha['tipo'], string> = { planos: 'erro', condicoes: 'erro', pagina: '', classificacao: 'classificacao', sessao: 'tinta', cripta: 'tinta', email: 'ok', conta: 'tinta' }
  const diasSem = diasDesde(u.ultima_atividade)
  return <>
    {semAtividade ? <Faixa>Sem o registro de páginas (migração 202610080100), aparecem só sessões e e-mails.</Faixa> : atividade && <Painel titulo="Últimos 30 dias" descricao="Questões diferentes por dia, em verde; respostas de flashcards por cima, em dourado">
      <Colunas descricao="Questões e flashcards por dia nos últimos 30 dias" altura={180} rotuloMedia="média"
        pontos={dias30.map((d, i) => ({ longo: d.longo, curto: d.curto, partes: [d.q ?? 0, d.f ?? 0], parcial: i === dias30.length - 1 }))}
        series={[{ nome: 'Questões' }, { nome: 'Flashcards', estilo: 2 }]} />
    </Painel>}
    {atividade && atividade.horas.length > 0 && <Painel titulo="Horário em que estuda" descricao="Tentativas por hora (São Paulo), últimos 30 dias">
      <Colunas descricao="Tentativas por hora do dia" altura={150} media={false}
        pontos={Array.from({ length: 24 }, (_, h) => ({ longo: `${h}h às ${h + 1}h`, curto: `${h}h`, partes: [atividade.horas.find(x => x.hora === h)?.n ?? 0] }))}
        series={[{ nome: 'Tentativas' }]} />
    </Painel>}
    {diasSem !== null && diasSem >= 3 && <Faixa tom="aviso">Sem responder questões há {diasSem} dias.</Faixa>}
    <Bloco titulo="Linha do tempo" extra="páginas dos últimos 30 dias, sessões, partidas e e-mails">
      {grupos.map(([dia, lista]) => <div key={dia} className="a3-pilha" style={{ gap: 8 }}>
        <span className="a3-rotulo">{dia}</span>
        <ol className="a3-tempo">{lista.map((e, i) => <li key={i}><time>{horario(e.em)}</time><span className="a3-tempo__marca"><i className={marca[e.tipo]} /></span><div className="a3-tempo__texto">{e.titulo}{e.detalhe && <small>{e.detalhe}</small>}</div></li>)}</ol>
      </div>)}
    </Bloco>
    <div style={{ height: 12 }} />
  </>
}

function usarAssinaturaDaFicha(idUsuario: string) {
  const [dados, definirDados] = useState<AssinaturaDoUsuario | null>(null)
  const [erro, definirErro] = useState<{ texto: string; ausente: boolean } | null>(null)
  const ler = useCallback(() => chamarRpc<AssinaturaDoUsuario>('assinatura_usuario_admin', { p_usuario: idUsuario }), [idUsuario])
  const carregar = useCallback(async () => {
    try { definirDados(await ler()); definirErro(null) }
    catch (f) { definirErro(funcaoAusente(f) ? { ausente: true, texto: `Cole no Supabase a ${PARTE_COBRANCAS} para ver a assinatura aqui. Enquanto isso, use Financeiro › Assinantes e Extrato.` } : { ausente: false, texto: `Não foi possível carregar a assinatura (código ${codigoDaFalha(f)}).` }) }
  }, [ler])
  useEffect(() => { void carregar() }, [carregar])
  return { dados, erro, ler, carregar }
}

function AbaAssinatura({ idUsuario, email, cortesiaAte, assinatura, aoCarta }: { idUsuario: string; email: string | null; cortesiaAte?: string | null; assinatura: ReturnType<typeof usarAssinaturaDaFicha>; aoCarta: () => void }) {
  const { dados, erro, ler, carregar } = assinatura
  const [reprocessando, definirReprocessando] = useState<number | null>(null)
  const [reembolsando, definirReembolsando] = useState<string | null>(null)
  async function reprocessar(e: EventoPagamento) {
    if (reprocessando !== null) return
    if (!(await confirmar({ titulo: 'Reprocessar este aviso?', texto: 'O site consulta o Mercado Pago de novo e aplica o que ele disser sobre este pagamento. Nada é cobrado nem reembolsado.', sim: 'Reprocessar' }))) return
    definirReprocessando(e.id)
    const r = await reprocessarEvento(e.id, async () => (await ler()).eventos.find(x => x.id === e.id) ?? null)
    avisoRapido(r.texto, r.ok ? 'ok' : 'erro')
    await carregar(); definirReprocessando(null)
  }
  /** Reembolso forçado (Tales, 25/11/2026): a qualquer momento, sem o prazo da garantia. */
  async function reembolsar(a: AssinaturaDoUsuario['assinaturas'][number]) {
    if (reembolsando !== null) return
    const valor = a.valor !== null ? reais(Number(a.valor)) : 'a última cobrança'
    if (!(await confirmar({ titulo: 'Reembolsar e encerrar esta assinatura?', texto: `O Mercado Pago devolve ${valor} (cobrança de ${a.ultima_cobranca_em ? dataHora(a.ultima_cobranca_em) : '—'}) e o acesso pago termina agora. O histórico da pessoa fica salvo. Não dá para desfazer.`, sim: 'Reembolsar agora' }))) return
    definirReembolsando(a.id)
    try {
      await chamarFuncao('gerenciar-plano', { acao: 'reembolsar', id_usuario: idUsuario, id_assinatura: a.id }, { prazoMs: 45_000 })
      avisoRapido('Reembolso confirmado pelo Mercado Pago. Assinatura encerrada.', 'ok')
    } catch (f) {
      avisoRapido(`Reembolso não confirmado: ${f instanceof Error ? f.message : 'erro inesperado'}. Confira no Mercado Pago antes de tentar de novo.`, 'erro')
    }
    await carregar(); definirReembolsando(null)
  }
  if (erro) return erro.ausente ? <Faixa>{erro.texto}</Faixa> : <Estado tipo="erro" titulo="A assinatura não carregou" texto={erro.texto} acao={<button type="button" className="a3-botao a3-botao--contorno a3-botao--pequeno" onClick={() => void carregar()}>Tentar de novo</button>} />
  if (!dados) return <Carregando linhas={6} />
  const { assinaturas, pix, eventos } = dados
  return <>
    {dados.conta_teste && <Faixa>Conta de teste do checkout: fica fora das estatísticas.</Faixa>}
    <Bloco titulo={`Assinaturas · ${assinaturas.length}`}>
      {cortesiaAte && <Faixa>Acesso por cortesia até {data(cortesiaAte)}.</Faixa>}
      {!assinaturas.length ? <p className="a3-mudo">Nenhuma assinatura{email ? ` para ${email}` : ''}. Se a pessoa diz que pagou, confira os pedidos Pix abaixo e o Mercado Pago.</p> : <div className="a3-pilha" style={{ gap: 10 }}>{assinaturas.map(a => {
        const base = { ...a, id_usuario: idUsuario }
        const s = situacaoAssinatura(base), prox = proximaData(base)
        return <div key={a.id} className="a3-painel a3-painel--plano" style={{ padding: 16, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span><b>{rotuloPlano(a.plano)}</b> <span className="a3-mudo">· {rotuloMeio(a.meio)}{a.valor !== null ? ` · ${reais(Number(a.valor))} ${a.meio === 'pix' ? 'pagos' : 'contratados'}` : ''}</span></span>
            <Situacao tom={s.tom === 'ruim' ? 'erro' : s.tom === 'aviso' ? 'aviso' : s.tom === 'ok' ? 'ok' : 'neutro'}>{s.rotulo}</Situacao>
          </div>
          {s.chave === 'recusado_ao_assinar' ? <dl className="a3-pares">
            <div><dt>Tentou assinar em</dt><dd>{dataHora(a.criada_em)}</dd></div>
            <div><dt>Cobrado</dt><dd>nada</dd></div>
            <div><dt>Motivo da recusa</dt><dd>{motivoRecusa(a.motivo_falha).texto}</dd></div>
          </dl> : <dl className="a3-pares">
            <div><dt>Criada em</dt><dd>{data(a.criada_em)}</dd></div>
            <div><dt>Última cobrança paga</dt><dd>{a.ultima_cobranca_em ? dataHora(a.ultima_cobranca_em) : '—'}</dd></div>
            <div><dt>{prox.rotulo}</dt><dd>{data(prox.valor)}</dd></div>
            {a.cancelada_em && <div><dt>Desligou a renovação em</dt><dd>{data(a.cancelada_em)}</dd></div>}
            {a.status === 'falha_pagamento' && <div><dt>Motivo da recusa</dt><dd>{motivoRecusa(a.motivo_falha).texto}</dd></div>}
          </dl>}
          {s.detalhe && <span className="a3-mudo a3-pequeno">{s.detalhe}</span>}
          {(s.chave === 'recusado_ao_assinar' || s.chave === 'falha_pagamento') && <Faixa tom={s.chave === 'falha_pagamento' ? 'erro' : 'aviso'} titulo={s.chave === 'falha_pagamento' ? 'O que fazer' : 'Uma venda que quase fechou'}
            acao={<button type="button" className="a3-botao a3-botao--contorno a3-botao--pequeno" onClick={aoCarta}><Icone nome="carta" tamanho={14} />Escrever uma carta</button>}>
            {s.chave === 'falha_pagamento' ? 'Avise com gentileza que o cartão não passou na renovação e ofereça trocar o cartão ou pagar no Pix.' : 'A pessoa quis assinar. Uma carta curta oferecendo o Pix ou outro cartão costuma resolver.'}
            {' '}{a.motivo_falha ? `O que costuma resolver: ${motivoRecusa(a.motivo_falha).dica.toLowerCase()}` : 'O motivo exato aparece no Mercado Pago.'}
          </Faixa>}
          <details className="a3-detalhes-tecnicos"><summary>Detalhes técnicos</summary>
            <span className="a3-mudo a3-pequeno" style={{ fontFamily: 'var(--a3-mono)' }}>{a.meio === 'cartao' ? `assinatura ${a.id_externo ?? '—'}` : `pedido ${a.id_externo?.slice(4) ?? '—'}`}{a.ultima_cobranca_id ? ` · pagamento ${a.ultima_cobranca_id}` : ''} · atualizada {dataHora(a.atualizada_em)}</span>
          </details>
          {linkMercadoPago(a.ultima_cobranca_id) && <a className="a3-link" href={linkMercadoPago(a.ultima_cobranca_id)!} target="_blank" rel="noopener noreferrer">Ver o último pagamento no Mercado Pago <Icone nome="externo" tamanho={13} /></a>}
          {a.ultima_cobranca_id && ['ativa', 'cancelada', 'falha_pagamento', 'pausada'].includes(a.status) && <div>
            <button type="button" className="a3-botao a3-botao--contorno a3-botao--pequeno" disabled={reembolsando !== null} onClick={() => void reembolsar(a)}>{reembolsando === a.id ? 'Reembolsando…' : 'Reembolsar e encerrar'}</button>
          </div>}
        </div>
      })}</div>}
    </Bloco>
    {pix.length > 0 && <Bloco titulo={`Pedidos Pix · ${pix.length}`}>
      <ul className="a3-movimentos">{pix.map(x => <li key={x.id}>
        <span style={{ display: 'grid' }}><b style={{ fontWeight: 500 }}>{rotuloPlano(x.plano)} · {reais(Number(x.valor))}</b><span className="a3-mudo a3-pequeno">criado {dataHora(x.criada_em)}{x.pagamento_id ? ` · pagamento ${x.pagamento_id}` : ''}{x.status === 'pending' ? ` · expira ${dataHora(x.expira_em)}` : ''}</span>
          {linkMercadoPago(x.pagamento_id) && <a className="a3-link a3-pequeno" href={linkMercadoPago(x.pagamento_id)!} target="_blank" rel="noopener noreferrer">Abrir no Mercado Pago</a>}</span>
        <Situacao tom={x.status === 'approved' ? 'ok' : ['refunded', 'charged_back', 'rejected'].includes(x.status) ? 'erro' : 'neutro'}>{STATUS_PIX[x.status] ?? x.status}</Situacao>
      </li>)}</ul>
    </Bloco>}
    <Bloco titulo={`Avisos do Mercado Pago · ${eventos.length}`} extra="as cobranças mensais do cartão nem sempre se ligam à pessoa; todas estão em Financeiro › Avisos do Mercado Pago">
      {!eventos.length ? <p className="a3-mudo">Nenhum aviso ligado a esta pessoa.</p> : <ul className="a3-movimentos">{eventos.map(e => {
        const comErro = e.status_processamento === 'erro'
        return <li key={e.id} style={{ alignItems: 'flex-start' }}>
          <span style={{ display: 'grid', gap: 2 }}><b style={{ fontWeight: 500 }}>{TIPOS_EVENTO[e.tipo ?? ''] ?? 'Aviso do Mercado Pago'}</b>
            <span className="a3-mudo a3-pequeno">{dataHora(e.recebido_em)} · nº {e.id_recurso ?? '—'}{comErro && e.erro ? ` · ${nomeErro(e.erro)}` : ''}</span>
            <span style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              {comErro && <button type="button" className="a3-botao a3-botao--pequeno" disabled={reprocessando !== null} aria-busy={reprocessando === e.id} onClick={() => void reprocessar(e)}>{reprocessando === e.id ? 'Reprocessando…' : 'Reprocessar'}</button>}
              {linkDoEvento(e) && <a className="a3-botao a3-botao--contorno a3-botao--pequeno" href={linkDoEvento(e)!} target="_blank" rel="noopener noreferrer">Mercado Pago <Icone nome="externo" tamanho={12} /></a>}
            </span>
          </span>
          <Situacao tom={comErro ? 'erro' : e.status_processamento === 'processado' ? 'ok' : 'neutro'}>{STATUS_EVENTO[e.status_processamento] ?? e.status_processamento}</Situacao>
        </li>
      })}</ul>}
    </Bloco>
    <div style={{ height: 12 }} />
  </>
}

function AbaAcoes({ u, detalhe, cortesiaVale, recarregar, aoExcluir }: { u: LinhaUsuario; detalhe: Detalhe; cortesiaVale: boolean; recarregar: () => Promise<void>; aoExcluir: () => void }) {
  const painel = usarPainel()
  const [ocupado, definirOcupado] = useState(false)
  const [dias, definirDias] = useState('90')
  const [motivo, definirMotivo] = useState('')
  const nome = nomeDe(u)
  // Dar ou tirar cortesia muda a classificação nas listas do painel: recarrega tudo, não só a ficha.
  async function acao(rotulo: string, fazer: () => Promise<unknown>, sucesso: string) {
    if (ocupado) return
    definirOcupado(true)
    try { await fazer(); avisoRapido(sucesso); await recarregar(); if (rotulo === 'Cortesia') void painel.atualizar(); if (rotulo === 'Público') void painel.recarregarForaPublico() } catch (f) { avisoRapido(`${rotulo}: ${String(f).replace(/^Error: /, '')}`, 'erro') } finally { definirOcupado(false) }
  }
  return <div className="a3-pilha">
    <div className="a3-acao-cartao">
      <div><h3 className="a3-titulo-3">Desconectar de todos os aparelhos</h3><p className="a3-mudo">A conta sai em até 1 minuto de onde estiver aberta. Útil para conta compartilhada ou aparelho perdido. A pessoa entra de novo com a senha.</p></div>
      <button type="button" className="a3-botao a3-botao--contorno" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: 'Desconectar esta conta de todos os aparelhos?', texto: 'A pessoa pode entrar de novo com a senha.', sim: 'Desconectar' })) void acao('Desconectar', () => chamarRpc('desconectar_usuario_admin', { p_id: u.id_usuario }), 'A conta sai dos aparelhos no próximo minuto.') }}>Desconectar</button>
    </div>
    <div className="a3-acao-cartao">
      <div><h3 className="a3-titulo-3">{detalhe.oculto_ranking ? 'Fora do ranking público' : 'Aparece no ranking público'}</h3><p className="a3-mudo">Para quem pediu para sair do ranking (Termos, cláusula 10) ou usou um nome inadequado.</p></div>
      <button type="button" className="a3-botao a3-botao--contorno" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: detalhe.oculto_ranking ? `Mostrar ${nome} no ranking?` : `Tirar ${nome} do ranking público?`, sim: detalhe.oculto_ranking ? 'Mostrar no ranking' : 'Tirar do ranking' })) void acao('Ranking', () => chamarRpc('ocultar_ranking_admin', { p_id: u.id_usuario, p_ocultar: !detalhe.oculto_ranking, p_motivo: detalhe.oculto_ranking ? null : 'pelo painel' }), detalhe.oculto_ranking ? 'Voltou para o ranking.' : 'Tirado do ranking.') }}>{detalhe.oculto_ranking ? 'Mostrar no ranking' : 'Tirar do ranking'}</button>
    </div>
    <div className="a3-acao-cartao a3-acao-cartao--coluna">
      <div><h3 className="a3-titulo-3">Acesso cortesia</h3><p className="a3-mudo">{cortesiaVale ? <>Ativo{detalhe.cortesia?.ate ? ` até ${data(detalhe.cortesia.ate)}` : ', sem prazo'}{detalhe.cortesia?.motivo ? ` (${detalhe.cortesia.motivo})` : ''}. </> : ''}Responde sem o limite diário, sem assinar. Para preceptores, parceiros e sorteios.</p></div>
      {cortesiaVale ? <button type="button" className="a3-botao a3-botao--perigo" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: `Remover a cortesia de ${nome}?`, texto: 'Vale na hora: a conta volta ao limite diário do plano grátis (nenhum dado é apagado).', sim: 'Remover cortesia', perigo: true })) void acao('Cortesia', () => chamarRpc('definir_cortesia_admin', { p_id: u.id_usuario, p_ate: null, p_motivo: null, p_remover: true }), 'Cortesia removida.') }}>Remover cortesia</button>
        : <div className="a3-grade a3-grade--3" style={{ alignItems: 'end' }}>
          <label className="a3-campo"><span>Motivo</span><input className="a3-entrada" maxLength={200} value={motivo} onChange={e => definirMotivo(e.target.value)} placeholder="Ex.: preceptor do serviço X" /></label>
          <label className="a3-campo"><span>Prazo</span><select className="a3-entrada" value={dias} onChange={e => definirDias(e.target.value)}><option value="30">30 dias</option><option value="90">90 dias</option><option value="365">1 ano</option><option value="sem">Sem prazo</option></select></label>
          <button type="button" className="a3-botao" disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: `Conceder cortesia a ${nome}?`, texto: `Acesso sem limite diário ${dias === 'sem' ? 'sem prazo' : `por ${dias === '365' ? '1 ano' : `${dias} dias`}`}, sem cobrança.${motivo.trim() ? ` Motivo: ${motivo.trim()}.` : ''}`, sim: 'Conceder cortesia' })) void acao('Cortesia', () => chamarRpc('definir_cortesia_admin', { p_id: u.id_usuario, p_ate: dias === 'sem' ? null : new Date(Date.now() + Number(dias) * 86_400_000).toISOString(), p_motivo: motivo, p_remover: false }), 'Cortesia concedida.') }}>Conceder cortesia</button>
        </div>}
    </div>
    <div className="a3-acao-cartao">
      <div><h3 className="a3-titulo-3">{painel.foraPublico.has(u.id_usuario) ? 'Fora do público-alvo' : 'Dentro do público-alvo'}</h3><p className="a3-mudo">{painel.foraPublico.has(u.id_usuario) ? `Marcada${painel.foraPublico.get(u.id_usuario) ? ` (${painel.foraPublico.get(u.id_usuario)})` : ''}: continua registrada e na receita, mas fora dos números de aquisição, ativação, retenção e conversão.` : 'Para quem não é residente nem ortopedista. A conta continua registrada e os pagamentos continuam na receita.'}</p></div>
      <button type="button" className="a3-botao a3-botao--contorno" disabled={ocupado || !!painel.foraPublicoErro || painel.foraPublicoCarregando} title={painel.foraPublicoErro ? 'Não foi possível carregar as marcações. Atualize o painel e tente novamente.' : undefined} onClick={async () => {
        const fora = painel.foraPublico.has(u.id_usuario)
        if (!(await confirmar({ titulo: fora ? `Voltar ${nome} ao público-alvo?` : `Marcar ${nome} fora do público-alvo?`, texto: fora ? 'Volta a contar nos números de crescimento.' : 'Sai dos números de crescimento; nada é apagado e os pagamentos continuam na receita.', sim: fora ? 'Voltar ao público' : 'Marcar fora' }))) return
        void acao('Público', () => fora ? chamarRpc('desmarcar_fora_publico_admin', { p_ids: [u.id_usuario] }) : chamarRpc('marcar_fora_publico_admin', { p_ids: [u.id_usuario], p_motivo: 'pela ficha' }), fora ? 'Voltou ao público-alvo.' : 'Marcada fora do público-alvo.')
      }}>{painel.foraPublico.has(u.id_usuario) ? 'Voltar ao público' : 'Marcar fora do público'}</button>
    </div>
    {!u.administrador && <div className="a3-acao-cartao">
      <div><h3 className="a3-titulo-3">Excluir conta e dados</h3><p className="a3-mudo">Para solicitações confirmadas do titular, inclusive recebidas por e-mail. Apaga cadastro, progresso e dados vinculados no site. Cancela a renovação antes de excluir e permite novo cadastro com o mesmo e-mail. Não faz reembolso automático.</p></div>
      <button type="button" className="a3-botao a3-botao--perigo" disabled={ocupado || !u.email} onClick={async () => {
        if (ocupado || !u.email) return
        if (!(await confirmar({ titulo: `Excluir definitivamente ${nome}?`, texto: `Conta: ${u.email}. Confirme apenas após verificar que o titular solicitou a exclusão. O acesso e o progresso serão perdidos. Se a renovação não puder ser cancelada, o cadastro será mantido. A pessoa poderá criar outra conta com o mesmo e-mail.`, sim: 'Solicitação confirmada: excluir', perigo: true }))) return
        definirOcupado(true)
        try { const r = await excluirConta(u.email, u.id_usuario); if (!r.ok || !r.excluida) throw new Error('Exclusão não confirmada.'); avisoRapido('Conta e dados excluídos. O mesmo e-mail pode ser cadastrado novamente.'); aoExcluir(); await painel.atualizar() } catch (e) { avisoRapido(e instanceof Error ? e.message : 'Falha na exclusão.', 'erro') } finally { definirOcupado(false) }
      }}>{ocupado ? 'Aguarde…' : 'Excluir conta e dados'}</button>
    </div>}
    <p className="a3-mudo a3-pequeno"><SeloQualidade q="confirmado" /> Cada ação vale na hora e é feita no servidor, com a checagem de administrador.</p>
    <div style={{ height: 12 }} />
  </div>
}

function BeneficioDaPessoa({u}:{u:LinhaUsuario}) {
 const c=dadosCortesia(u.acesso_resumo)
 if(!c.ativa)return null
 return <div className="a3-cartao"><h3 className="a3-titulo-3">Período pago e cortesia</h3>
  {u.acesso_resumo?.ultimo_periodo_pago_ate&&<p>Fim do último período pago: <b>{data(u.acesso_resumo.ultimo_periodo_pago_ate)}</b>.</p>}
  <p>Cortesia {c.semPrazo?'sem prazo definido':<>até <b>{data(c.cortesia?.ate)}</b> · {c.dias} dias restantes</>}.</p>
  {origemDaCortesia(c.origens)&&<p>{origemDaCortesia(c.origens)}.</p>}
  {!!c.origens.length&&<ul>{c.origens.map((o,i)=><li key={`${o.em}-${i}`}>{o.tipo==='indicou'?'Indicou':'Recebeu o convite de'} {o.nome}: {o.dias} dias concedidos.</li>)}</ul>}
  {!c.origens.length&&c.cortesia?.motivo&&<p>Origem: {c.cortesia.motivo}.</p>}
  {!c.semPrazo&&<p>Uma nova compra preserva o período de acesso restante e acrescenta o novo período depois dele.</p>}
 </div>
}

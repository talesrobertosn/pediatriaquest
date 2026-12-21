import { ativo } from '../ativos'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { detectarTabelas, idModelo, montarCupula, type CampoCupula, type ItemTexto, type Tabela } from '../nucleo/tabelasPdf'
import { coerencia, lerModelo, LIMITE_BYTES_MODELO, serializarModelo, type ModeloSalvo } from '../nucleo/modeloTamanhos'
import TabelaRolavel from './TabelaRolavel'
import { teclaDesfazer, useHistorico, useMemoria } from './memoria'

const ModeloImplante = lazy(() => import('./ModeloImplante'))

GlobalWorkerOptions.workerSrc = workerUrl

export const CAMPOS: { id: CampoCupula; rotulo: string }[] = [
  { id: 'ignorar', rotulo: '— ignorar —' },
  { id: 'rotulo', rotulo: 'Rótulo do tamanho' },
  { id: 'diametroExternoMm', rotulo: 'Diâmetro externo (mm)' },
  { id: 'diametroInternoMm', rotulo: 'Diâmetro interno (mm)' },
  { id: 'espessuraMm', rotulo: 'Espessura (mm)' },
  { id: 'cabecasCompativeisMm', rotulo: 'Cabeças compatíveis' },
]
export const EXEMPLO = 'cupula-exemplo-x-ficticio.pdf'
/** procedência do exemplo fictício: preenchida para o R1 chegar ao fim sem inventar dados */
export const META_EXEMPLO = { nome: 'Cúpula exemplo X (fictícia)', fabricante: 'Fictício · exemplo do OrtoQuestões', referencia: EXEMPLO, versao: 'exemplo 1' }
export const META_VAZIA = { nome: '', fabricante: '', referencia: '', versao: '' }

/** Palpite inicial pelo texto do cabeçalho; a pessoa confere e muda. */
export function palpite(c: string): CampoCupula {
  const t = c.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (/tamanho|size|ref/.test(t)) return 'rotulo'
  if (/ext|outer|o\.?d/.test(t)) return 'diametroExternoMm'
  if (/int|inner|i\.?d/.test(t)) return 'diametroInternoMm'
  if (/espess|thick/.test(t)) return 'espessuraMm'
  if (/cabe|head/.test(t)) return 'cabecasCompativeisMm'
  return 'ignorar'
}

export async function lerPdf(dados: ArrayBuffer): Promise<ItemTexto[]> {
  const doc = await getDocument({ data: new Uint8Array(dados) }).promise
  const out: ItemTexto[] = []
  for (let p = 1; p <= Math.min(doc.numPages, 60); p++) {
    const tc = await (await doc.getPage(p)).getTextContent()
    for (const it of tc.items) if ('str' in it) out.push({ pagina: p, x: it.transform[4], y: it.transform[5], texto: it.str })
  }
  return out
}

/** O que o Desfazer da aba PDF volta: tudo junto (o PDF em si nunca é guardado, só a tabela lida, na memória da página). */
/** `reaberto`: modelo salvo aberto do JSON, sem PDF. A declaração de uso (`autorizo`) nunca vem do arquivo. */
export interface Reaberto { modelo: ModeloSalvo; ficticio: boolean; arquivoJson: string }
export interface EstadoPdf { arquivo: string; exemplo: boolean; tabelas: Tabela[]; sel: number; mapa: CampoCupula[]; meta: typeof META_VAZIA; autorizo: boolean; salvo: string; reaberto: Reaberto | null }
export const PDF_VAZIO: EstadoPdf = { arquivo: '', exemplo: false, tabelas: [], sel: 0, mapa: [], meta: META_VAZIA, autorizo: false, salvo: '', reaberto: null }

export function Estudio({ marca }: { marca: React.ReactNode }) {
  const h = useHistorico<EstadoPdf>('estudio:pdf', PDF_VAZIO)
  const s = h.atual
  const mudar = (parcial: Partial<EstadoPdf>, registrar = true) => h.definir({ ...s, ...parcial, salvo: parcial.salvo ?? '' }, registrar)
  const [erro, setErro] = useState('')
  const [aba, setAbaMem] = useMemoria<'pdf' | 'modelo'>('estudio:aba', new URLSearchParams(location.search).get('aba') === 'modelo' ? 'modelo' : 'pdf')
  const pedido = useRef(0)

  const carregar = async (nome: string, dados: ArrayBuffer, exemplo: boolean) => {
    const n = ++pedido.current; setErro('')
    try {
      const t = detectarTabelas(await lerPdf(dados))
      if (n !== pedido.current) return // outra abertura começou depois
      mudar({ reaberto: null, arquivo: nome, exemplo, tabelas: t, sel: 0, mapa: t[0]?.cabecalho.map(palpite) ?? [], meta: exemplo ? META_EXEMPLO : META_VAZIA, autorizo: false })
      if (!t.length) setErro('Nenhuma tabela numérica com texto selecionável. PDF escaneado (imagem) precisa de OCR, que esta versão ainda não faz.')
    } catch (e) { if (n === pedido.current) setErro(`Não consegui ler o PDF: ${String(e)}. Nada foi trocado.`) }
  }
  const exemplo = async () => carregar(EXEMPLO, await (await fetch(ativo(`catalogos/${EXEMPLO}`))).arrayBuffer(), true)
  useEffect(() => { if (new URLSearchParams(location.search).has('exemplo') && !s.arquivo) void exemplo() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (aba !== 'pdf') return
    const k = (e: KeyboardEvent) => teclaDesfazer(e, h)
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  })
  const t = s.reaberto ? undefined : s.tabelas[s.sel]
  const doReaberto = (r: Reaberto): ModeloSalvo => ({ ...r.modelo, id: idModelo(s.meta.nome), nome: s.meta.nome, procedencia: { ...r.modelo.procedencia, fabricante: s.meta.fabricante, referencia: s.meta.referencia, versao: s.meta.versao } })
  const modelo = s.reaberto ? (() => { const m = doReaberto(s.reaberto); return { ...m, problemas: coerencia(m) } })()
    : t && s.mapa.length ? montarCupula(t, s.mapa, { ...s.meta, arquivo: s.arquivo }) : undefined
  const ficticio = s.reaberto ? s.reaberto.ficticio : s.exemplo
  const baixar = () => {
    if (!modelo) return
    const { problemas: _p, ...limpo } = modelo
    const url = URL.createObjectURL(new Blob([serializarModelo(limpo, ficticio)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `${modelo.id}.json`; a.click(); URL.revokeObjectURL(url)
    h.definir({ ...s, salvo: a.download }, false)
  }
  // ---- reabrir modelo salvo (JSON): valida tudo; com trabalho aberto, pede confirmação; é um passo do Desfazer
  const [confirmar, setConfirmar] = useState<Reaberto | null>(null)
  const botaoJson = useRef<HTMLLabelElement>(null), botaoCancelar = useRef<HTMLButtonElement>(null)
  const aplicarReaberto = (r: Reaberto) => {
    const p = r.modelo.procedencia
    h.definir({ ...PDF_VAZIO, reaberto: r, meta: { nome: r.modelo.nome, fabricante: p.fabricante, referencia: p.referencia, versao: p.versao } })
    setErro(''); setConfirmar(null)
  }
  const fecharConfirmacao = (msg: string) => { setConfirmar(null); setErro(msg); requestAnimationFrame(() => botaoJson.current?.focus()) }
  const abrirJson = async (f: File) => {
    ++pedido.current
    const lido = lerModelo(f.size > LIMITE_BYTES_MODELO ? '' : await f.text(), f.size)
    if (!lido.ok) { setConfirmar(null); setErro(lido.erro); return }
    const r: Reaberto = { modelo: lido.modelo, ficticio: lido.ficticio, arquivoJson: f.name }
    if (s.arquivo || s.reaberto) { setErro(''); setConfirmar(r) } else aplicarReaberto(r)
  }
  useEffect(() => {
    if (!confirmar) return
    botaoCancelar.current?.focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); fecharConfirmacao('Nada foi alterado.') } }
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  }, [confirmar]) // eslint-disable-line react-hooks/exhaustive-deps
  const proximo = s.reaberto ? (!s.autorizo ? <>modelo reaberto do arquivo, sem o PDF. Confira a procedência e marque a declaração de uso (o arquivo não traz essa declaração); depois salve, se quiser.</> : !s.salvo ? <>toque em <b>Salvar modelo (JSON)</b> para gravar de novo.</> : <>modelo salvo ({s.salvo}). Agora abra a aba <b>Modelo 3D</b>.</>)
    : !s.arquivo ? <>toque em <b>Usar o exemplo fictício</b> (sem enviar nada) para ver como a tabela de um catálogo vira um modelo de tamanhos.</>
    : !t ? <>este PDF não tem tabela legível; use o exemplo fictício ou outro PDF com texto selecionável.</>
    : modelo && modelo.problemas.length ? <>confira o que cada coluna é (passo 2) e resolva os itens da <b>Conferência</b> (passo 4).</>
    : !s.autorizo ? <>confira as colunas e a procedência; depois marque a declaração de uso e toque em <b>Salvar modelo (JSON)</b>.</>
    : !s.salvo ? <>toque em <b>Salvar modelo (JSON)</b>.</>
    : <>modelo salvo ({s.salvo}). Agora abra a aba <b>Modelo 3D</b> e confira a peça de referência sintética.</>
  const setAba = (a: 'pdf' | 'modelo') => { setAbaMem(a); requestAnimationFrame(() => document.getElementById(`aba-${a}`)?.focus()) }

  return (
    <div className="estudio">
      <header className="topo-a">
        {marca}
        <span className="selo">Educacional · não validado clinicamente</span>
      </header>
      <main>
        <div className="seg abas-estudio" role="tablist" aria-label="Partes do estúdio" onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') { e.preventDefault(); setAba(e.key === 'ArrowRight' || e.key === 'End' ? 'modelo' : 'pdf') } }}>
          <button id="aba-pdf" role="tab" aria-selected={aba === 'pdf'} tabIndex={aba === 'pdf' ? 0 : -1} aria-controls="painel-estudio" className={aba === 'pdf' ? 'on' : ''} onClick={() => setAba('pdf')}>Tabela de PDF</button>
          <button id="aba-modelo" role="tab" aria-selected={aba === 'modelo'} tabIndex={aba === 'modelo' ? 0 : -1} aria-controls="painel-estudio" className={aba === 'modelo' ? 'on' : ''} onClick={() => setAba('modelo')}>Modelo 3D</button>
        </div>
        <div id="painel-estudio" role="tabpanel" aria-labelledby={`aba-${aba}`} className="painel-estudio">
        {aba === 'modelo' && <Suspense fallback={<p className="nota">Carregando o visualizador 3D…</p>}><ModeloImplante /></Suspense>}
        {aba === 'pdf' && <>
        <p className="proximo-estudio" role="status"><b>Próximo passo:</b> {proximo}</p>
        <div className="acoes desfazer-estudio">
          <button className="botao" disabled={!h.podeDesfazer} onClick={h.desfazer} title="Ctrl+Z">↶ Desfazer</button>
          <button className="botao" disabled={!h.podeRefazer} onClick={h.refazer} title="Ctrl+Shift+Z">↷ Refazer</button>
          {s.arquivo && <button className="botao" onClick={() => mudar(PDF_VAZIO)}>Começar de novo</button>}
        </div>
        <section className="cartao">
          <h2>1. O documento</h2>
          <p>Envie o catálogo ou a técnica cirúrgica em PDF. O arquivo é lido <b>só neste navegador</b>: nada sai do computador e o PDF não é guardado (recarregar a página o descarta).</p>
          <div className="acoes">
            <label className="botao primario">Abrir PDF<input type="file" accept="application/pdf" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await carregar(f.name, await f.arrayBuffer(), false) }} /></label>
            <button className="botao" onClick={() => void exemplo()}>Usar o exemplo fictício</button>
            <label className="botao" ref={botaoJson} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget.querySelector('input') as HTMLInputElement).click() } }}>Abrir modelo salvo (JSON)<input type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await abrirJson(f) }} /></label>
            {s.arquivo && <span className="arquivo">{s.arquivo} · {s.tabelas.length} tabela(s)</span>}
            {s.reaberto && <span className="arquivo">{s.reaberto.arquivoJson} · modelo salvo, sem PDF</span>}
          </div>
          {confirmar && (
            <div className="confirmar-plano" role="alertdialog" aria-modal="false" aria-labelledby="titulo-confirmar-json">
              <p id="titulo-confirmar-json">Substituir o trabalho atual pelo modelo “{confirmar.modelo.nome}” ({confirmar.modelo.tamanhos.length} tamanhos){confirmar.ficticio ? ', fictício' : ''}? Desfazer volta o trabalho atual.</p>
              <button type="button" ref={botaoCancelar} className="botao cancelar-plano" onClick={() => fecharConfirmacao('Nada foi alterado.')}>Cancelar</button>
              <button type="button" className="botao primario" onClick={() => { aplicarReaberto(confirmar); requestAnimationFrame(() => botaoJson.current?.focus()) }}>Substituir</button>
            </div>
          )}
          {(s.exemplo || s.reaberto?.ficticio) && <p className="alerta-generico" role="note"><b>Exemplo fictício.</b> Catálogo inventado pelo OrtoQuestões para treino: não corresponde a nenhum produto comercial nem a medidas reais.</p>}
          {erro && <p className="aviso" role="alert">{erro}</p>}
        </section>

        {t && (
          <section className="cartao">
            <h2>2. A tabela e o que cada coluna é</h2>
            {s.tabelas.length > 1 && <div className="seg">{s.tabelas.map((x, k) => <button key={k} aria-pressed={k === s.sel} className={k === s.sel ? 'on' : ''} onClick={() => mudar({ sel: k, mapa: x.cabecalho.map(palpite) })}>p. {x.pagina} · {x.titulo || `tabela ${k + 1}`}</button>)}</div>}
            <div className="mapa-lista">
              <p className="nota">O que cada coluna é:</p>
              {t.cabecalho.map((c, k) => <label key={k}><span>Coluna {k + 1} · {c}</span><select aria-label={`O que é a coluna “${c}”`} value={s.mapa[k]} onChange={(e) => { const m = [...s.mapa]; m[k] = e.target.value as CampoCupula; mudar({ mapa: m }) }}>{CAMPOS.map((c) => <option key={c.id} value={c.id}>{c.rotulo}</option>)}</select></label>)}
            </div>
            <TabelaRolavel rotulo="Tabela lida do PDF" colunas={t.cabecalho.length}>
              <table className="tab-imp">
                <thead>
                  <tr>{t.cabecalho.map((c, k) => <th key={k}>{c}</th>)}</tr>
                  <tr className="linha-mapa">{t.cabecalho.map((c, k) => (
                    <th key={k}><select aria-label={`O que é a coluna “${c}”`} value={s.mapa[k]} onChange={(e) => { const m = [...s.mapa]; m[k] = e.target.value as CampoCupula; mudar({ mapa: m }) }}>{CAMPOS.map((c) => <option key={c.id} value={c.id}>{c.rotulo}</option>)}</select></th>
                  ))}</tr>
                </thead>
                <tbody>{t.linhas.map((l, i) => <tr key={i}>{l.map((c, k) => { const C = k === 0 ? 'th' : 'td'; return <C key={k} scope={k === 0 ? 'row' : undefined} className={s.mapa[k] === 'ignorar' ? 'apagada' : ''} title={`página ${c.pagina}, x ${c.x.toFixed(0)}, y ${c.y.toFixed(0)}`}>{c.texto}</C> })}</tr>)}</tbody>
              </table>
            </TabelaRolavel>
            <p className="nota">Os números são copiados como estão no PDF. Passe o mouse numa célula para ver a página e a posição de origem.</p>
          </section>
        )}

        {s.reaberto && (
          <section className="cartao">
            <h2>2. Modelo reaberto (sem PDF)</h2>
            <TabelaRolavel rotulo="Tamanhos do modelo reaberto" colunas={5}>
              <table className="tab-imp">
                <thead><tr><th scope="col">Rótulo</th><th scope="col">Diâmetro externo (mm)</th><th scope="col">Espessura (mm)</th><th scope="col">Cabeças (mm)</th><th scope="col">Origem no PDF</th></tr></thead>
                <tbody>{s.reaberto.modelo.tamanhos.map((x, i) => <tr key={i}><th scope="row">{x.rotulo}</th><td>{x.diametroExternoMm}</td><td>{x.espessuraMm ?? '—'}</td><td>{x.cabecasCompativeisMm.join('/') || '—'}</td><td>{x.origem}</td></tr>)}</tbody>
              </table>
            </TabelaRolavel>
            <p className="nota">A tabela veio do arquivo salvo e foi conferida ao abrir (formato, versão, campos, limites e coerência). Para mudar o que cada coluna é, abra o PDF de novo.</p>
          </section>
        )}

        {modelo && (
          <section className="cartao">
            <h2>3. Procedência</h2>
            <div className="grade">
              {(['nome', 'fabricante', 'referencia', 'versao'] as const).map((k) => (
                <label key={k}>{{ nome: 'Nome do modelo', fabricante: 'Fabricante', referencia: 'Documento (código / título)', versao: 'Revisão / data' }[k]}<input value={s.meta[k]} onFocus={h.marcar} onChange={(e) => mudar({ meta: { ...s.meta, [k]: e.target.value } }, false)} /></label>
              ))}
            </div>
            <label className="check"><input type="checkbox" checked={s.autorizo} onChange={(e) => mudar({ autorizo: e.target.checked })} /> Tenho o direito de usar este documento para meu estudo e não vou redistribuir os dados. Sei que o catálogo ser público não autoriza redistribuição.</label>
            <h2 style={{ marginTop: 16 }}>4. Conferência</h2>
            {modelo.problemas.length ? <ul className="problemas">{modelo.problemas.map((p, k) => <li key={k}>{p}</li>)}</ul> : <p className="ok">Sem incoerências: diâmetros crescentes; externo − 2 × espessura = interno; cabeças cabem no interno.</p>}
            <p className="alerta-generico" role="note"><b>Modelo genérico.</b> {modelo.tamanhos.length} tamanhos, de {modelo.tamanhos[0]?.diametroExternoMm} a {modelo.tamanhos[modelo.tamanhos.length - 1]?.diametroExternoMm} mm, copiados da tabela. O modelo entra como <b>validação dimensional pendente</b> e só aparece no planejador com esse aviso; não serve para escolher implante. Contorno e desenho do implante não vêm do PDF de tabela: precisam do template ou de um DXF do fabricante.</p>
            <button className="botao primario" disabled={!s.autorizo || modelo.problemas.length > 0} onClick={baixar}>Salvar modelo (JSON)</button>
            {s.salvo && <p className="ok" role="status">Salvo neste aparelho: {s.salvo}. O arquivo leva só a tabela de tamanhos e a procedência, sem o PDF.</p>}
          </section>
        )}
        </>}
        </div>
      </main>
    </div>
  )
}

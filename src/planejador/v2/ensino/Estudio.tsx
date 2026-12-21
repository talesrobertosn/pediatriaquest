/**
 * Estúdio de implantes na v2: a tabela de um catálogo em PDF vira um modelo de tamanhos (3 passos curtos) e a peça
 * 3D é aberta e medida no visor. Tudo só neste aparelho (memória da página). Mesma lógica do Estúdio anterior:
 * leitura do PDF, palpite das colunas, montarCupula, coerência, salvar e reabrir o JSON; medidas da malha pelo núcleo.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ativo } from '../../ativos'
import { CAMPOS, EXEMPLO, lerPdf, META_EXEMPLO, META_VAZIA, palpite, PDF_VAZIO, type EstadoPdf, type Reaberto } from '../../estudio/Estudio'
import { ALERTA_GENERICO, baixar, lerGltf, SvgProjecao, Visao3D } from '../../estudio/ModeloImplante'
import { useHistorico, useMemoria } from '../../estudio/memoria'
import { detectarTabelas, idModelo, montarCupula, type CampoCupula } from '../../nucleo/tabelasPdf'
import { coerencia, lerModelo, LIMITE_BYTES_MODELO, serializarModelo, type ModeloSalvo } from '../../nucleo/modeloTamanhos'
import { aplicarUnidade, ErroMalha, lerMalha, medirMalha, projecoesImplante, ROTULO_UNIDADE, type MalhaLida, type Unidade } from '../../nucleo/malhaImplante'
import { blocoReferencia, conferirDimensoes, girarZ, malhaReferencia, NOME_REFERENCIA, paraGlb, paraObj, paraStlBinario, REFERENCIA_MM } from '../../nucleo/referenciaSintetica'
import { Cartoes, Instrucao, Seg, Tela, useFeitos } from '../Tela'
import { Icone } from '../icones'

const PASSOS = ['Catálogo', 'Colunas', 'Salvar', 'Peça 3D']
const f1 = (x: number) => x.toFixed(1).replace('.', ',')
const f0 = (x: number) => Math.round(x).toLocaleString('pt-BR')
const ROTULO_CURTO: Record<CampoCupula, string> = { ignorar: 'Ignorar', rotulo: 'Tamanho', diametroExternoMm: 'Ø externo', diametroInternoMm: 'Ø interno', espessuraMm: 'Espessura', cabecasCompativeisMm: 'Cabeças' }

interface Estado3D { nome: string; lida: MalhaLida | null; unidade: Unidade; esperado: [number, number, number] | null }
const VAZIO_3D: Estado3D = { nome: '', lida: null, unidade: 'mm', esperado: null }

export function Estudio() {
  const [etapa, setEtapa] = useMemoria<number>('estudio:v2:etapa', new URLSearchParams(location.hash.split('?')[1] ?? '').get('aba') === 'modelo' ? 3 : 0)
  const feitos = useFeitos()
  // ---------------------------------------------------------------- catálogo (PDF → modelo de tamanhos)
  const h = useHistorico<EstadoPdf>('estudio:pdf', PDF_VAZIO)
  const s = h.atual
  const mudar = (parcial: Partial<EstadoPdf>, registrar = true) => h.definir({ ...s, ...parcial, salvo: parcial.salvo ?? '' }, registrar)
  const [erro, setErro] = useState('')
  const pedido = useRef(0)
  const carregar = async (nome: string, dados: ArrayBuffer, exemplo: boolean) => {
    const n = ++pedido.current; setErro('')
    try {
      const t = detectarTabelas(await lerPdf(dados))
      if (n !== pedido.current) return
      mudar({ reaberto: null, arquivo: nome, exemplo, tabelas: t, sel: 0, mapa: t[0]?.cabecalho.map(palpite) ?? [], meta: exemplo ? META_EXEMPLO : META_VAZIA, autorizo: false })
      if (!t.length) setErro('Nenhuma tabela com texto selecionável. PDF escaneado precisa de OCR, que esta versão não faz.')
    } catch (e) { if (n === pedido.current) setErro(`Não consegui ler o PDF (${String(e)}). Nada foi trocado.`) }
  }
  const exemplo = async () => carregar(EXEMPLO, await (await fetch(ativo(`catalogos/${EXEMPLO}`))).arrayBuffer(), true)
  const t = s.reaberto ? undefined : s.tabelas[s.sel]
  const doReaberto = (r: Reaberto): ModeloSalvo => ({ ...r.modelo, id: idModelo(s.meta.nome), nome: s.meta.nome, procedencia: { ...r.modelo.procedencia, fabricante: s.meta.fabricante, referencia: s.meta.referencia, versao: s.meta.versao } })
  const modelo = s.reaberto ? (() => { const m = doReaberto(s.reaberto); return { ...m, problemas: coerencia(m) } })()
    : t && s.mapa.length ? montarCupula(t, s.mapa, { ...s.meta, arquivo: s.arquivo }) : undefined
  const ficticio = s.reaberto ? s.reaberto.ficticio : s.exemplo
  const salvar = () => {
    if (!modelo) return
    const { problemas: _p, ...limpo } = modelo
    const url = URL.createObjectURL(new Blob([serializarModelo(limpo, ficticio)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `${modelo.id}.json`; a.click(); URL.revokeObjectURL(url)
    h.definir({ ...s, salvo: a.download }, false)
  }
  const [confirmar, setConfirmar] = useState<Reaberto | null>(null)
  const aplicarReaberto = (r: Reaberto) => {
    const p = r.modelo.procedencia
    h.definir({ ...PDF_VAZIO, reaberto: r, meta: { nome: r.modelo.nome, fabricante: p.fabricante, referencia: p.referencia, versao: p.versao } })
    setErro(''); setConfirmar(null)
  }
  const abrirJson = async (f: File) => {
    ++pedido.current
    const lido = lerModelo(f.size > LIMITE_BYTES_MODELO ? '' : await f.text(), f.size)
    if (!lido.ok) { setConfirmar(null); setErro(lido.erro); return }
    const r: Reaberto = { modelo: lido.modelo, ficticio: lido.ficticio, arquivoJson: f.name }
    if (s.arquivo || s.reaberto) { setErro(''); setConfirmar(r) } else aplicarReaberto(r)
  }

  // ---------------------------------------------------------------- peça 3D
  const h3 = useHistorico<Estado3D>('estudio:3d', VAZIO_3D)
  const { nome, lida, unidade, esperado } = h3.atual
  const [ocupado, setOcupado] = useState('')
  const [vista, setVista] = useState<'3d' | 'ap' | 'lateral'>('3d')
  const abrirPeca = async (f: File) => {
    const n = ++pedido.current
    setErro(''); setOcupado(f.name)
    try {
      const dados = await f.arrayBuffer()
      const ext = f.name.toLowerCase().split('.').pop()
      let m: MalhaLida
      if (ext === 'glb' || ext === 'gltf') {
        if (dados.byteLength > 60 * 1024 * 1024) throw new ErroMalha('Arquivo grande demais (limite 60 MB).')
        m = await lerGltf(dados)
      } else m = lerMalha(f.name, dados)
      if (n !== pedido.current) return
      h3.definir({ nome: f.name, lida: m, unidade: m.unidadeAssumida, esperado: f.name.startsWith(NOME_REFERENCIA) ? REFERENCIA_MM : esperado })
    } catch (e) { if (n === pedido.current) setErro(`${e instanceof ErroMalha ? e.message : `Não consegui ler o arquivo (${String(e)}).`} O modelo anterior foi mantido.`) }
    finally { if (n === pedido.current) setOcupado('') }
  }
  const referencia = () => { ++pedido.current; setErro(''); setOcupado(''); h3.definir({ nome: `${NOME_REFERENCIA} (sintética)`, lida: malhaReferencia(), unidade: 'mm', esperado: REFERENCIA_MM }) }
  const tri = useMemo(() => (lida ? aplicarUnidade(lida.tri, unidade) : null), [lida, unidade])
  const medidas = useMemo(() => (tri ? medirMalha(tri) : null), [tri])
  const proj = useMemo(() => (tri && medidas ? projecoesImplante(tri, medidas) : null), [tri, medidas])
  const conf = medidas && esperado ? conferirDimensoes([medidas.comprimentoMm, medidas.larguraMm, medidas.espessuraMm], esperado, unidade, 1, medidas.estanque ? medidas.volumeMm3 : undefined) : null
  const ehReferencia = lida?.formato === 'referencia'

  // desfazer do passo atual (catálogo ou peça), também por Ctrl+Z
  const hAtivo = etapa === 3 ? h3 : h
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null
      if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return
      if (!(e.ctrlKey || e.metaKey)) return
      const c = e.key.toLowerCase()
      if (c === 'z' && !e.shiftKey) { e.preventDefault(); hAtivo.desfazer() } else if ((c === 'z' && e.shiftKey) || c === 'y') { e.preventDefault(); hAtivo.refazer() }
    }
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  })
  useEffect(() => { setErro('') }, [etapa])

  // ---------------------------------------------------------------- visor
  const tabelaVisor = t && (
    <div className="v-es-folha">
      <div className="v-es-folha-topo"><b>{s.arquivo}</b><span>p. {t.pagina}{t.titulo ? ` · ${t.titulo}` : ''}</span></div>
      <div className="v-es-tabela-rola">
        <table className="v-es-tabela">
          <thead><tr>{t.cabecalho.map((c, k) => <th key={k} className={s.mapa[k] === 'ignorar' ? 'apagada' : ''}><span>{c}</span>{etapa >= 1 && <em className={s.mapa[k] === 'ignorar' ? '' : 'on'}>{ROTULO_CURTO[s.mapa[k]]}</em>}</th>)}</tr></thead>
          <tbody>{t.linhas.map((l, i) => <tr key={i}>{l.map((c, k) => <td key={k} className={s.mapa[k] === 'ignorar' ? 'apagada' : ''} title={`página ${c.pagina}`}>{c.texto}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {ficticio && <p className="v-es-ficticio">Catálogo fictício, só para treino.</p>}
    </div>
  )
  const tamanhosVisor = modelo && (
    <div className="v-es-folha">
      <div className="v-es-folha-topo"><b>{s.meta.nome || 'Modelo sem nome'}</b><span>{modelo.tamanhos.length} tamanhos{ficticio ? ' · fictício' : ''}</span></div>
      <div className="v-es-tabela-rola">
        <table className="v-es-tabela">
          <thead><tr><th>Tamanho</th><th>Ø externo</th><th>Espessura</th><th>Cabeças</th></tr></thead>
          <tbody>{modelo.tamanhos.map((x, i) => <tr key={i}><td><b>{x.rotulo}</b></td><td>{x.diametroExternoMm} mm</td><td>{x.espessuraMm != null ? `${x.espessuraMm} mm` : '—'}</td><td>{x.cabecasCompativeisMm.join(' / ') || '—'}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  )
  const vazio = (titulo: string, frase: string, acao: React.ReactNode) => <div className="v-vazio-rx"><div><Icone nome={etapa === 3 ? 'camadas' : 'arquivo'} tam={34} /><h2>{titulo}</h2><p>{frase}</p>{acao}</div></div>
  let visor
  if (etapa === 3) visor = tri && medidas && proj ? <>
    {vista === '3d' ? <div className="v-es-3d"><Visao3D tri={tri} transparente /></div>
      : <div className="v-es-proj"><SvgProjecao p={vista === 'ap' ? proj.ap : proj.lateral} titulo={vista === 'ap' ? 'AP' : 'Lateral'} /></div>}
    <span className={`v-selo${ehReferencia ? '' : ' alerta'}`}><i />{ehReferencia ? 'Bloco sintético · não é implante' : 'Genérico · validação pendente'}</span>
    <div className="v-vistas" role="group" aria-label="Vista">
      {(['3d', 'ap', 'lateral'] as const).map((v) => <button key={v} type="button" className={vista === v ? 'on' : ''} aria-pressed={vista === v} onClick={() => setVista(v)}>{{ '3d': '3D', ap: 'AP', lateral: 'Lateral' }[v]}</button>)}
    </div>
  </> : vazio('Peça 3D', 'STL, OBJ ou GLB, lido só aqui.', <button type="button" className="v-btn primario" onClick={referencia}>Abrir a peça de referência</button>)
  else if (etapa === 2 && modelo) visor = tamanhosVisor
  else visor = tabelaVisor || (s.reaberto && tamanhosVisor) || vazio('Tabela do catálogo', 'O PDF é lido só neste aparelho.', <button type="button" className="v-btn primario" onClick={() => void exemplo()}>Usar o exemplo fictício</button>)

  // ---------------------------------------------------------------- painel
  const botaoArquivo = (rot: string, aceita: string, aoEscolher: (f: File) => void, primario = false) => (
    <label className={`v-btn ${primario ? 'primario' : 'borda'} largo v-es-arq`} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget.querySelector('input') as HTMLInputElement).click() } }}>
      {rot}<input type="file" accept={aceita} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) aoEscolher(f) }} />
    </label>
  )
  const recado = <>{erro && <p className="v-aviso" role="alert">{erro}</p>}</>
  let painel
  if (etapa === 0) painel = <>
    <a className="v-btn borda largo" href="#/implantes?aba=convencionais">Convencionais: DCP, 1/3 de cano, reconstrução e parafusos<Icone nome="seta" tam={16} /></a>
    <Instrucao n={1} titulo="Catálogo" frase="Abra o PDF do catálogo ou use o exemplo." />
    <button type="button" className={`v-btn ${s.arquivo ? 'borda' : 'primario'} largo`} onClick={() => void exemplo()}>Usar o exemplo fictício</button>
    {botaoArquivo('Abrir PDF', 'application/pdf', async (f) => carregar(f.name, await f.arrayBuffer(), false))}
    {botaoArquivo('Abrir modelo salvo (JSON)', 'application/json,.json', (f) => void abrirJson(f))}
    {confirmar && <div className="v-aviso v-es-confirma" role="alertdialog">
      <span>Trocar pelo modelo “{confirmar.modelo.nome}”? Desfazer volta o atual.</span>
      <span><button type="button" className="v-btn borda" onClick={() => setConfirmar(null)}>Cancelar</button><button type="button" className="v-btn primario" onClick={() => aplicarReaberto(confirmar)}>Trocar</button></span>
    </div>}
    {s.arquivo && <Cartoes itens={[{ rot: 'Arquivo', val: `${s.tabelas.length}`, un: s.tabelas.length === 1 ? 'tabela' : 'tabelas', nota: s.arquivo }]} />}
    {s.reaberto && <p className="v-nota">{s.reaberto.arquivoJson}: modelo salvo, sem o PDF.</p>}
    {recado}
    <p className="v-nota">Nada sai do aparelho; recarregar a página descarta tudo.</p>
  </>
  else if (etapa === 1) painel = <>
    <Instrucao n={2} titulo="Colunas" frase="Diga o que cada coluna é. O palpite já vem marcado." />
    {!t ? <p className="v-aviso">{s.reaberto ? 'Modelo reaberto do arquivo: para mudar as colunas, abra o PDF de novo.' : 'Abra um catálogo no passo 1.'}</p> : <>
      {s.tabelas.length > 1 && <Seg grade rotulo="Tabela" valor={s.sel} aoMudar={(k) => mudar({ sel: k, mapa: s.tabelas[k].cabecalho.map(palpite) })} opcoes={s.tabelas.map((x, k) => ({ v: k, r: `Tabela ${k + 1} · p. ${x.pagina}` }))} />}
      <div className="v-es-colunas">
        {t.cabecalho.map((c, k) => (
          <label key={k} className="v-es-coluna">
            <span><small>Coluna {k + 1}</small>{c}</span>
            <select value={s.mapa[k]} onChange={(e) => { const m = [...s.mapa]; m[k] = e.target.value as CampoCupula; mudar({ mapa: m }) }} aria-label={`O que é a coluna ${c}`}>
              {CAMPOS.map((x) => <option key={x.id} value={x.id}>{ROTULO_CURTO[x.id]}</option>)}
            </select>
          </label>
        ))}
      </div>
      {modelo && modelo.problemas.length > 0 && <p className="v-aviso">{modelo.problemas.length === 1 ? '1 ponto' : `${modelo.problemas.length} pontos`} a conferir no passo 3.</p>}
    </>}
  </>
  else if (etapa === 2) painel = <>
    <Instrucao n={3} titulo="Salvar" frase="Confira a procedência e salve o modelo." />
    {!modelo ? <p className="v-aviso">Abra um catálogo e marque as colunas primeiro.</p> : <>
      {modelo.problemas.length ? <ul className="v-es-problemas">{modelo.problemas.map((p, k) => <li key={k}>{p}</li>)}</ul>
        : <p className="v-es-ok"><Icone nome="check" tam={16} larg={2.6} />Sem incoerências entre os tamanhos.</p>}
      <div className="v-es-meta">
        {(['nome', 'fabricante', 'referencia', 'versao'] as const).map((k) => (
          <label key={k}><span>{{ nome: 'Nome do modelo', fabricante: 'Fabricante', referencia: 'Documento', versao: 'Revisão' }[k]}</span>
            <input value={s.meta[k]} onFocus={h.marcar} onChange={(e) => mudar({ meta: { ...s.meta, [k]: e.target.value } }, false)} /></label>
        ))}
      </div>
      <label className="v-es-check"><input type="checkbox" checked={s.autorizo} onChange={(e) => mudar({ autorizo: e.target.checked })} /><span>Posso usar este documento no meu estudo e não vou redistribuir os dados.</span></label>
      <p className="v-nota">Modelo genérico, validação pendente: não serve para escolher implante.</p>
      {s.salvo && <p className="v-es-ok" role="status"><Icone nome="check" tam={16} larg={2.6} />Salvo: {s.salvo}</p>}
    </>}
  </>
  else painel = <>
    <Instrucao n={4} titulo="Peça 3D" frase="Abra a peça e confira a escala." />
    <button type="button" className={`v-btn ${lida ? 'borda' : 'primario'} largo`} onClick={referencia}>Peça de referência sintética</button>
    {botaoArquivo(ocupado ? `Lendo ${ocupado}…` : 'Abrir STL, OBJ ou GLB', '.stl,.obj,.glb,.gltf', (f) => void abrirPeca(f))}
    {recado}
    {lida && medidas && <>
      <Cartoes itens={[
        { rot: 'Comprimento × largura × espessura', val: `${f1(medidas.comprimentoMm)} × ${f1(medidas.larguraMm)} × ${f1(medidas.espessuraMm)}`, un: 'mm', destaque: true, nota: `nos eixos do arquivo, em ${ROTULO_UNIDADE[unidade]}` },
        { rot: 'Volume', val: medidas.estanque ? f1(medidas.volumeMm3 / 1000) : '—', un: 'cm³', nota: medidas.estanque ? 'malha fechada' : 'malha aberta' },
        { rot: 'Triângulos', val: f0(medidas.triangulos), nota: nome.length > 28 ? `${nome.slice(0, 26)}…` : nome },
      ]} />
      <div className="v-linha col"><span>Unidade do arquivo</span>
        <Seg cheio rotulo="Unidade" valor={unidade} aoMudar={(u) => h3.definir({ ...h3.atual, unidade: u })} opcoes={(Object.keys(ROTULO_UNIDADE) as Unidade[]).map((u) => ({ v: u, r: u }))} />
      </div>
      {conf && <p className={conf.confere ? 'v-es-ok' : 'v-aviso'} role="status">{conf.confere ? <><Icone nome="check" tam={16} larg={2.6} />Escala conferida (dentro de 1%).</>
        : <>Não confere{conf.sugestao ? `: com ${ROTULO_UNIDADE[conf.sugestao]} confere.` : conf.girada ? ': a peça parece girada no arquivo.' : '.'}
          {conf.sugestao && <button type="button" className="v-btn borda" style={{ marginTop: 6 }} onClick={() => h3.definir({ ...h3.atual, unidade: conf.sugestao! })}>Usar {ROTULO_UNIDADE[conf.sugestao]}</button>}</>}</p>}
      <details className="v-mais">
        <summary>Conferir escala</summary>
        <div className="v-es-esperado">
          {(['comprimento', 'largura', 'espessura'] as const).map((rot, i) => (
            <label key={rot}><span>{rot}</span><input type="number" inputMode="decimal" min={0} step={0.1} value={esperado?.[i] ?? ''} onFocus={h3.marcar}
              onChange={(e) => { const v = [...(esperado ?? [0, 0, 0])] as [number, number, number]; v[i] = Number(e.target.value); h3.definir({ ...h3.atual, esperado: v.some((x) => x > 0) ? v : null }, false) }} /></label>
          ))}
        </div>
        <p className="v-nota">Medida conhecida da peça, em mm. A escala nunca muda sozinha.</p>
      </details>
      {ehReferencia && <details className="v-mais">
        <summary>Baixar a peça e reabrir</summary>
        <div className="v-es-baixar">
          <button type="button" className="v-btn borda" onClick={() => baixar(`${NOME_REFERENCIA}-mm.stl`, paraStlBinario(blocoReferencia()), 'model/stl')}>STL</button>
          <button type="button" className="v-btn borda" onClick={() => baixar(`${NOME_REFERENCIA}-mm.obj`, paraObj(blocoReferencia()), 'model/obj')}>OBJ</button>
          <button type="button" className="v-btn borda" onClick={() => baixar(`${NOME_REFERENCIA}.glb`, paraGlb(blocoReferencia()), 'model/gltf-binary')}>GLB</button>
          <button type="button" className="v-btn borda" onClick={() => baixar(`${NOME_REFERENCIA}-girada-30-graus-mm.stl`, paraStlBinario(girarZ(blocoReferencia(), 30)), 'model/stl')}>STL girado 30°</button>
        </div>
      </details>}
      {[...lida.avisos, ...medidas.avisos].length > 0 && <ul className="v-es-problemas">{[...lida.avisos, ...medidas.avisos].map((a, k) => <li key={k}>{a}</li>)}</ul>}
      {!ehReferencia && <p className="v-nota">{ALERTA_GENERICO}</p>}
    </>}
  </>

  const proximoOk = etapa === 0 ? !!(t || s.reaberto) : etapa === 1 ? !!modelo : true
  const rodape = etapa === 2
    ? <><button type="button" className="v-btn primario" disabled={!modelo || !s.autorizo || modelo.problemas.length > 0} onClick={salvar}>Salvar modelo<Icone nome="exportar" tam={17} /></button>
        <button type="button" className="v-btn borda" onClick={() => { feitos.marcar(2); setEtapa(3) }}>Peça 3D<Icone nome="seta" tam={17} /></button></>
    : etapa < 3 ? <button type="button" className="v-btn primario" disabled={!proximoOk} onClick={() => { feitos.marcar(etapa); setEtapa(etapa + 1) }}>{PASSOS[etapa + 1]}<Icone nome="seta" tam={18} /></button>
    : <a className="v-btn primario" href="#/quadril">Planejar uma ATQ<Icone nome="seta" tam={18} /></a>
  const resumo = etapa === 3 ? (medidas ? `${f1(medidas.comprimentoMm)} × ${f1(medidas.larguraMm)} × ${f1(medidas.espessuraMm)} mm` : undefined)
    : modelo ? `${modelo.tamanhos.length} tamanhos${modelo.problemas.length ? ` · ${modelo.problemas.length} a conferir` : ' · sem incoerências'}` : undefined
  return <Tela rota="implantes" passos={PASSOS.map((x, i) => ({ rot: x, feito: feitos.feito(i) || (i === 0 && !!(t || s.reaberto)) || (i === 2 && !!s.salvo) }))} passo={etapa} aoPasso={setEtapa}
    visor={visor} painel={painel} rodape={rodape} resumo={resumo}
    desfazer={hAtivo.desfazer} refazer={hAtivo.refazer} podeDesfazer={hAtivo.podeDesfazer} podeRefazer={hAtivo.podeRefazer} />
}

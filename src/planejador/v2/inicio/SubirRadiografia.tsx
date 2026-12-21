import { ativo } from '../../ativos'
import type { Leitura } from '../motor/lerQualquer'
import { FaixaRolavel } from './FaixaRolavel'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { REGIOES, casoDe, ferramentasDaLista, chaveBusca, ferramenta, filtrar, hrefFerramenta, regiao as infoRegiao, sugerir, type Caso, type Regiao } from '../catalogo/casos'
import { composta, ROTULOS, opcoesIncidencia, entregarArquivo, prepararEnvioRx, segundaDoPunho, guardarUltimaRegiao, lerUltimaRegiao, type Incidencia } from '../catalogo/entrega'
import { conferirEnquadramento, rotasParaComparar, type AvisoImagem } from '../catalogo/compatibilidade'
import { RADIOGRAFIA } from '../catalogo/radiografia'
import { Icone } from '../icones'
import { GRUPOS_REGIAO, type GrupoRegiao } from '../motor/reconhecerRegiao'

const ACEITA = '.dcm,.dicom,.ima,application/dicom,image/png,image/jpeg,image/webp'
const eImagem = (f: File) => /^image\/(png|jpeg|webp)$/.test(f.type) || (!f.type && /\.(png|jpe?g|webp)$/i.test(f.name))

/**
 * "Subir radiografia" (DIRETOR 2.3): a ação principal do Início. A imagem entra (escolher, câmera, arrastar ou
 * colar), a folha pergunta a incidência e segue com 2 a 4 sugestões (nome do arquivo e última região usada) e a lista inteira
 * das ferramentas, filtrável por texto e por região. Escolhida a ferramenta, ela abre já com a radiografia.
 * A imagem não sai do aparelho: passa para a ferramenta pela memória da página.
 */
export function SubirRadiografia({ compacto }: { compacto?: boolean }) {
  const [envio, setEnvio] = useState<{ arq: File; segunda?: File } | null>(null)
  const [erro, setErro] = useState('')
  const [solto, setSolto] = useState(false)
  const subir = useRef<HTMLButtonElement>(null)
  const entrada = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const escolher = useCallback((arquivos: FileList | null) => {
    try {
      const arq = prepararEnvioRx(arquivos, true)
      if (!arq) return
      setErro('')
      setEnvio({ arq, segunda: segundaDoPunho(arq) })
    } catch (erro) {
      setEnvio(null)
      setErro((erro as Error).message)
    }
  }, [])
  // colar (Ctrl V) em qualquer lugar do Início
  useEffect(() => {
    const colar = (e: ClipboardEvent) => {
      if (!e.clipboardData?.files.length) return
      e.preventDefault()
      escolher(e.clipboardData.files)
    }
    addEventListener('paste', colar); return () => removeEventListener('paste', colar)
  }, [escolher])
  return (
    <>
      <div className={`v-subir${solto ? ' solto' : ''}${compacto ? ' compacto' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setSolto(true) }} onDragLeave={() => setSolto(false)}
        onDrop={(e) => { e.preventDefault(); setSolto(false); escolher(e.dataTransfer.files) }}>
        <button type="button" ref={subir} className="v-subir-btn" onClick={() => entrada.current?.click()}>
          <span className="v-subir-ico"><Icone nome="subir" tam={30} /></span>
          <span><b>Subir radiografia</b><small><span className="so-pc">Arraste, cole (Ctrl V) ou escolha. Para o punho, até 2 arquivos.</span><span className="so-cel">Arquivo, foto ou DICOM. Punho em até 2 arquivos.</span></small></span>
        </button>
        <div className="v-subir-mais">
          <button type="button" className="v-btn borda so-pc" onClick={() => entrada.current?.click()}><Icone nome="arquivo" tam={18} />Arquivo</button>
          <button type="button" className="v-btn borda so-cel" onClick={() => camera.current?.click()}><Icone nome="camera" tam={18} />Câmera</button>
          {!envio && <span className="v-subir-nota"><Icone nome="info" tam={14} />Fica só no seu aparelho</span>}
        </div>
        <input ref={entrada} type="file" multiple hidden accept={ACEITA} onChange={(e) => { escolher(e.target.files); e.target.value = '' }} />
        <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={(e) => { escolher(e.target.files); e.target.value = '' }} />
      </div>
      {erro && <p role="alert" className="v-aviso">{erro}</p>}
      {envio && <FolhaOQueE {...envio} subir={subir} fechar={() => setEnvio(null)} />}
    </>
  )
}

function usePrevia(arq?: File) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const previa = arq && eImagem(arq) ? URL.createObjectURL(arq) : ''
    setUrl(previa)
    return () => { if (previa) URL.revokeObjectURL(previa) }
  }, [arq])
  return url
}

function FolhaOQueE({ arq, segunda, subir, fechar }: { arq: File; segunda?: File; subir: RefObject<HTMLButtonElement | null>; fechar: () => void }) {
  const url = usePrevia(arq)
  const urlSegunda = usePrevia(segunda)
  const ultima = lerUltimaRegiao()
  // "Sugestões" não leem a imagem: vêm do nome do arquivo ou da última região usada. O título diz isso, e somem quando a leitura da imagem achar a região.
  const porNome = useMemo(() => sugerir(arq.name, null), [arq])
  const sugestoes = useMemo(() => (porNome.length ? porNome : sugerir('', ultima)), [porNome, ultima])
  const [q, setQ] = useState('')
  const [incidencia, setIncidencia] = useState<Incidencia | null>(null)
  const [confirmada, setConfirmada] = useState(false)
  const [conferencia, setConferencia] = useState<{ c: Caso; aviso?: AvisoImagem }>()
  const titulo = useRef<HTMLHeadingElement>(null)
  const etapa = conferencia ? 'Confira a radiografia' : confirmada ? 'Qual medida você quer fazer?' : 'Qual é a incidência?'
  useLayoutEffect(() => {
    if (!dialogo.current?.open) return
    titulo.current?.focus({ preventScroll: true })
    titulo.current?.closest('.v-folha')?.scrollTo(0, 0)
  }, [etapa])
  const [reg, setReg] = useState<Regiao | null>(null)
  const [grupo, setGrupo] = useState<GrupoRegiao | null>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialogo.current!
    const origem = subir.current
    el.showModal()
    el.querySelector('button')?.focus({ preventScroll: true })
    return () => {
      el.close()
      // Colar ou soltar o arquivo pode abrir a folha sem um botão de origem.
      if (document.activeElement === document.body) origem?.focus({ preventScroll: true })
    }
  }, [subir])
  const ferramentas = useMemo(ferramentasDaLista, [])
  const punho = ferramentas.find(c => c.rota === 'radio-distal')
  const regioesDoGrupo = grupo ? GRUPOS_REGIAO.find((x) => x.id === grupo)!.regioes : null
  const lista = filtrar(ferramentas.filter((c) => (!reg || c.regiao === reg) && (!regioesDoGrupo || regioesDoGrupo.includes(c.regiao))), q, chaveBusca)
  // "Ler a imagem": o classificador de região no aparelho. Só sugere com confiança alta; senão, a grade de regiões.
  const [lida, setLida] = useState<null | 'lendo' | { alta: GrupoRegiao | null }>(null)
  const tituloLeitura = useRef<HTMLHeadingElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const geracao = useRef(0)
  useEffect(() => { geracao.current++; setLida(null); setGrupo(null); setReg(null); setQ(''); setIncidencia(segunda ? 'ap-perfil' : null); setConfirmada(!!segunda); setConferencia(undefined); return () => { geracao.current++ } }, [arq, segunda])
  const escolherGrupo = (g: GrupoRegiao) => { setGrupo(g); setReg(null); setQ(''); requestAnimationFrame(() => listaRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })) }
  const lerImagem = async () => {
    if (!incidencia || !confirmada) return
    const g = ++geracao.current
    if (composta(incidencia)) { setLida({ alta: null }); return }
    setLida('lendo')
    const r = await import('../motor/lerQualquer').then(({ lerRegiao }) => lerRegiao(arq)).catch(() => null)
    if (g !== geracao.current) return
    const alta = r?.alta ?? null
    setLida({ alta })
    // A sugestão só filtra as ferramentas após a confirmação em escolherGrupo.
  }
  // Depois de subir a radiografia, toda escolha abre a ferramenta com a imagem DA PESSOA: o endereço vai sem `?caso=`, senão o caso de exemplo ocupa o lugar dela.
  const abrir = (c: Caso) => {
    if (!incidencia || !confirmada) return
    geracao.current++
    guardarUltimaRegiao(c.regiao)
    entregarArquivo(arq, incidencia)
    location.hash = hrefFerramenta(c)
  }
  const voltar = () => { geracao.current++; setConferencia(undefined); if (lida === 'lendo') setLida(null) }
  const ir = async (c: Caso) => {
    if (!incidencia || !confirmada) return
    const rotas = rotasParaComparar(c.rota)
    if (!rotas.length) return abrir(c)
    const g = ++geracao.current
    setConferencia({ c })
    let leituras: Leitura[] = []
    if (url && (incidencia === 'ap' || incidencia === 'nao-sei')) {
      try {
        const { lerRadiografia } = await import('../motor/lerQualquer')
        if (g !== geracao.current) return
        leituras = await lerRadiografia(arq, incidencia, rotas)
      } catch { /* A pessoa confere o enquadramento se o navegador não puder comparar. */ }
    }
    if (g !== geracao.current) return
    const aviso = conferirEnquadramento(c.rota, incidencia, leituras)
    if (!aviso) return abrir(c)
    setConferencia({ c, aviso })
  }
  const alternativa = conferencia?.aviso?.alternativa ? casoDe(conferencia.aviso.alternativa) : undefined
  const nomeFerr = (c: Caso) => ferramenta(c.rota)?.titulo ?? c.titulo
  const sugUnicas = sugestoes.filter((c, i, v) => v.findIndex((x) => x.rota === c.rota) === i)
  const miniUsuario = (c: Caso) => url ? <img src={url} alt="" /> : c.miniatura ? <img src={c.miniatura} alt="" /> : <span className="v-sug-ico"><Icone nome="subir" tam={18} /></span>
  return (
    <dialog ref={dialogo} className="v-folha-fundo" aria-labelledby="titulo-rx"
      onClick={(e) => { if (e.target === e.currentTarget) fechar() }}
      onCancel={fechar}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); fechar(); return }
        if (e.key !== 'Tab') return
        // A lista muda ao filtrar. Nas pontas, evite sair para a barra do navegador.
        const botoes = e.currentTarget.querySelectorAll<HTMLElement>('button:enabled, input:checked, fieldset:not(:has(input:checked)) label:first-child input')
        const primeiro = botoes[0], ultimo = botoes[botoes.length - 1]
        if (e.target === (e.shiftKey ? primeiro : ultimo)) {
          e.preventDefault()
          const destino = e.shiftKey ? ultimo : primeiro
          destino.focus()
        }
      }}>
      <div className="v-folha" tabIndex={-1}>
        <header className="v-folha-topo">
          {!segunda && <span className="v-folha-prev">{url ? <img src={url} alt="A radiografia escolhida" /> : <Icone nome="imagem" tam={28} />}</span>}
          <div><h2 ref={titulo} tabIndex={-1} id="titulo-rx">{segunda ? 'Duas vistas do punho' : etapa}</h2>{!segunda && <p>{arq.name}</p>}</div>
          <button type="button" className="v-btn icone" onClick={fechar} aria-label="Fechar"><Icone nome="fechar" /></button>
        </header>
        <p className="v-folha-aviso"><Icone nome="info" tam={15} />Fica só no seu aparelho. Use imagem sem nome nem dados do paciente.</p>
        {segunda ? <>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            {[url, urlSegunda].map((src, i) => <span className="v-folha-prev" key={i}>
              {src ? <img src={src} style={{ objectFit: 'contain' }} alt={`Arquivo ${i + 1}`} /> : <Icone nome="imagem" tam={28} />}
            </span>)}
          </div>
          <p>Confira se as duas imagens são do mesmo punho, uma de frente (PA ou AP) e outra de perfil. Você poderá conferir a ordem ao abrir.</p>
          {punho && <button type="button" className="v-btn primario largo" onClick={() => ir(punho)}>Abrir no rádio distal</button>}
          <p className="v-folha-aviso">Para outra ferramenta, feche esta janela e escolha um arquivo por vez.</p>
        </> : conferencia ? <>
          <div className="v-aviso" role="status">
            <b>{nomeFerr(conferencia.c)}</b>
            <p>{conferencia.c.rota === 'tornozelo' ? 'Tornozelo de frente com os dois maléolos visíveis.' : 'Panorâmica de frente com quadril, joelho e tornozelo na mesma imagem.'}</p>
            {conferencia.aviso?.texto ?? 'Comparando a imagem neste aparelho…'}
          </div>
          {url && <img src={url} alt="Imagem inteira para conferir o enquadramento" style={{ width: '100%', height: 'min(28dvh, 230px)', objectFit: 'contain', background: '#12181a', borderRadius: 12 }} />}
          {alternativa && <button type="button" className="v-btn primario largo" onClick={() => abrir(alternativa)}>{conferencia.aviso?.acao}</button>}
          <button type="button" className="v-btn borda largo" onClick={() => abrir(conferencia.c)}>Continuar assim</button>
          <button type="button" className="v-btn largo" onClick={voltar}>Voltar às ferramentas</button>
        </> : !confirmada ? <>
        <fieldset className="v-incidencia">
          <legend>Selecione a vista que aparece neste arquivo</legend>
          <div className="v-incidencia-opcoes">{opcoesIncidencia.map(({ v: valor, r: rotulo }) =>
            <label key={valor}><input type="radio" name="incidencia-rx" value={valor} checked={incidencia === valor} onChange={() => { geracao.current++; setIncidencia(valor); setLida(null); setGrupo(null) }} />{rotulo}</label>)}</div>
          <p className="v-folha-aviso">Se as duas vistas estiverem juntas, escolha AP + perfil. Se tiver dúvida, escolha “Não sei”. O Rádio distal tenta separar as vistas ao abrir.</p>
        </fieldset>
        <button type="button" className="v-btn primario largo" disabled={!incidencia} onClick={() => setConfirmada(true)}>Continuar<Icone nome="seta" tam={18} /></button>
        </> : <>
        <button type="button" className="v-btn borda" onClick={() => { voltar(); setConfirmada(false) }}>
          <Icone nome="voltar" tam={16} />Alterar incidência{incidencia && ' · ' + ROTULOS[incidencia]}
        </button>
        {url && <div className="v-folha-bloco">
          <h3 ref={tituloLeitura} tabIndex={-1}>Pela imagem</h3>
          {lida === null && <button type="button" className="v-btn borda largo" onClick={() => { tituloLeitura.current?.focus({ preventScroll: true }); void lerImagem() }}><Icone nome="varinha" tam={18} />Ler a imagem e sugerir a ferramenta</button>}
          {lida === 'lendo' && <p className="v-folha-aviso" role="status">Lendo a região…</p>}
          {lida && lida !== 'lendo' && lida.alta && <>
            <p className="v-folha-aviso"><Icone nome="info" tam={15} />Automático. Confira antes de escolher.</p>
            <button type="button" className="v-sug" onClick={() => escolherGrupo(lida.alta!)}>{miniUsuario({ miniatura: '' } as Caso)}
              <span><b>{GRUPOS_REGIAO.find((x) => x.id === lida.alta)!.nome}<i className="v-selo-tipo alta">alta</i></b><small>Ver as ferramentas desta região</small></span></button>
          </>}
          {lida && lida !== 'lendo' && !lida.alta && <>
            <p role="status" className="v-folha-aviso"><Icone nome="info" tam={15} />Não reconheci a região com segurança — escolha abaixo.</p>
            <div className="v-grade-regiao">{GRUPOS_REGIAO.map((x) => { const r = infoRegiao(x.regioes[0]); return <button key={x.id} type="button" className={`v-grade-item${grupo === x.id ? ' on' : ''}`} aria-pressed={grupo === x.id} onClick={() => escolherGrupo(x.id)}>
              <span className="v-regiao-rx" style={{ backgroundImage: `url(${r.rx})`, backgroundPosition: r.pos, backgroundSize: r.tam }} aria-hidden="true" /><b>{x.nome}</b></button> })}</div>
          </>}
          {lida && lida !== 'lendo' && <small><a href={ativo('creditos/regiao.txt')} target="_blank" rel="noreferrer">Fontes e licenças da leitura</a></small>}
        </div>}
        {sugUnicas.length > 0 && !(lida && lida !== 'lendo' && lida.alta) && <div className="v-folha-bloco">
          <h3>{porNome.length ? 'Pelo nome do arquivo' : 'Usadas da última vez'}</h3>
          <div className="v-sugestoes">{sugUnicas.map((c) => <button key={c.rota} type="button" className="v-sug" onClick={() => ir(c)}>
            {miniUsuario(c)}<span><b>{nomeFerr(c)}</b><small>{RADIOGRAFIA[c.rota] ?? c.chamada}</small></span></button>)}</div>
        </div>}
        <div className="v-folha-bloco">
          <h3>Todas as ferramentas</h3>
          <label className="v-busca-campo v-folha-busca"><Icone nome="busca" tam={18} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar (ex.: Weber, Cobb, hálux)" aria-label="Filtrar ferramentas" /></label>
          <FaixaRolavel nome="Região">
            <button type="button" className={!reg && !grupo ? 'on' : ''} aria-pressed={!reg && !grupo} onClick={() => { setReg(null); setGrupo(null) }}>Todas</button>
            {REGIOES.map((r) => <button key={r.id} type="button" className={reg === r.id ? 'on' : ''} aria-pressed={reg === r.id} onClick={() => { setGrupo(null); setReg(reg === r.id ? null : r.id) }}>{r.curto}</button>)}
          </FaixaRolavel>
          <div className="v-folha-lista" ref={listaRef}>
            {!lista.length && <p className="v-busca-vazio">Nada com “{q.trim()}”.</p>}
            {lista.map((c) => <button key={c.id} type="button" className="v-folha-item" onClick={() => ir(c)}>
              {c.miniatura ? <img src={c.miniatura} alt="" loading="lazy" /> : <span className="v-sug-ico"><Icone nome="subir" tam={18} /></span>}
              <span><b>{c.titulo}{c.tipo === 'pos-operatorio' && <i className="v-selo-tipo pos">Pós-op</i>}</b><small>{RADIOGRAFIA[c.rota] ?? infoRegiao(c.regiao).curto}</small></span>
              <Icone nome="dir" tam={18} />
            </button>)}
          </div>
        </div>
        </>}
      </div>
    </dialog>
  )
}

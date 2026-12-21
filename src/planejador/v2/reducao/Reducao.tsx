/**
 * "Avaliar a redução" do rádio distal (Tales, 16/12/2026): o ANTES (sem tala) e o DEPOIS (com tala gessada), em PA e
 * perfil, marcados com os mesmos pontos, uma medida de cada vez. No depois, a imagem do antes fica ao lado como guia,
 * o realce ajuda a ver o osso através do gesso, cada ponto pode ser "incerto" ou "não dá para ver". O resultado compara
 * cada critério com o livro e a página. As contas estão em nucleo/reducaoRadio.ts (que usa nucleo/radioDistal.ts).
 * As imagens ficam só neste aparelho e não são guardadas.
 */
import './reducao.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AVISO_ANONIMIZAR, lerRadiografia } from '../arquivo'
import type { Vec } from '../../nucleo/geometria'
import {
  CONJUNTOS, CRITERIO_INCIDENCIA, ETAPAS, MEDIDAS, NORMAL, ROTULO_PONTO, SERIES, VISTAS, casoVazio, chaveImg, escalaDe, faixaDe, fmt, medir,
  textoFaixa, textoFonte, textoValor, type CasoReducao, type ChaveImagem, type Escala, type Etapa, type IdMedida, type IdPonto, type PontoMarcado,
  type Serie, type Vista,
} from '../../nucleo/reducaoRadio'
import { CREDITO_EXEMPLO, casoExemplo, type ImagemReducao } from './exemplo'
import { caixaDe, COR_CAL, COR_EIXO, COR_PONTO, Visor, type Caixa, type Janela } from './Visor'
import { desenhoVista } from './Desenho'
import { gerarRealce, realceLigado, type OpcoesRealce } from './realce'
import { Resultado } from './Resultado'

type Imagens = Partial<Record<ChaveImagem, ImagemReducao>>
const NOME_SERIE: Record<Serie, string> = { antes: 'Antes', depois: 'Depois, com tala' }
const NOME_VISTA: Record<Vista, string> = { PA: 'PA', perfil: 'Perfil' }
const MEDIDAS_DA_ETAPA: Record<string, IdMedida[]> = {
  'pa-articular': ['inclinacao'], 'pa-ulna': ['variancia', 'altura'], 'pa-degrau': ['degrau', 'afastamento'], 'pf-bordas': ['tilt', 'ap'],
}
const JANELA0: Janela = { brilho: 0, contraste: 1, inv: false }
const REALCE0: Record<Serie, OpcoesRealce> = { antes: { contrasteLocal: false, aplanar: false }, depois: { contrasteLocal: true, aplanar: false } }

/** Os pontos que a etapa pede nesta imagem (a escala só pede pontos com régua). */
function pontosDaEtapa(e: Etapa, escala: Escala): IdPonto[] {
  if (e.id.endsWith('escala')) return escala.tipo === 'regua' ? ['calA', 'calB'] : []
  return e.pontos
}
const corDoPonto = (id: IdPonto) => (id.startsWith('cal') ? COR_CAL : id.startsWith('eixo') ? COR_EIXO : id.startsWith('lar') ? '#d9e2e0' : COR_PONTO)

/** Recorta uma faixa vertical de uma imagem (para separar PA e perfil do mesmo arquivo). */
async function cortar(url: string, x0: number, x1: number, nome: string): Promise<ImagemReducao> {
  const img = new Image()
  img.src = url
  await img.decode()
  const w = Math.max(1, Math.round(x1 - x0)), h = img.naturalHeight
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  cv.getContext('2d')!.drawImage(img, Math.round(x0), 0, w, h, 0, 0, w, h)
  const blob = await new Promise<Blob>((ok, erro) => cv.toBlob((b) => (b ? ok(b) : erro(new Error('Não consegui separar a imagem.'))), 'image/png'))
  return { url: URL.createObjectURL(blob), w, h, nome }
}

export function Reducao() {
  const [imgs, setImgs] = useState<Imagens>({})
  const [caso, setCaso] = useState<CasoReducao>(casoVazio)
  const [passo, setPasso] = useState(0)
  const [ix, setIx] = useState(0)
  const [realce, setRealce] = useState(REALCE0)
  const [original, setOriginal] = useState(false)
  const [janela, setJanela] = useState(JANELA0)
  const [urlsRealce, setUrlsRealce] = useState<Record<string, string>>({})
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState('')
  const [exemplo, setExemplo] = useState(false)

  useEffect(() => { document.title = 'Avaliar a redução · Rádio distal · Planejador OrtoQuestões' }, [])
  // a tela tem a altura da janela: sem rolar a página inteira
  useEffect(() => { document.body.classList.add('rr-corpo'); return () => document.body.classList.remove('rr-corpo') }, [])

  const porImagem = (k: ChaveImagem, img: ImagemReducao | undefined) => {
    setImgs((a) => ({ ...a, [k]: img }))
    setCaso((c) => ({ ...c, imagens: { ...c.imagens, [k]: { tem: !!img, pontos: {}, escala: img?.mmPorPx ? { tipo: 'arquivo', mmPorPx: img.mmPorPx } : { tipo: 'nenhuma' } } } }))
    setExemplo(false)
  }
  const abrirExemplo = () => {
    const e = casoExemplo()
    setImgs(e.imagens); setCaso(e.caso); setExemplo(true); setPasso(2); setIx(0); setUrlsRealce({})
  }
  const recomecar = () => { setImgs({}); setCaso(casoVazio()); setExemplo(false); setPasso(0); setIx(0); setUrlsRealce({}) }

  // a sequência: por vista, cada etapa no antes e logo depois no depois
  const itens = useMemo(() => VISTAS.flatMap((v) => ETAPAS.filter((e) => e.vista === v).flatMap((e) => SERIES.filter((s) => caso.imagens[chaveImg(s, v)].tem).map((s) => ({ etapa: e, serie: s })))), [caso.imagens])
  const item = itens[Math.min(ix, Math.max(0, itens.length - 1))]
  const temAlguma = SERIES.some((s) => VISTAS.some((v) => caso.imagens[chaveImg(s, v)].tem))

  // realce da imagem em tela (só exibição)
  const kAtual = item ? chaveImg(item.serie, item.etapa.vista) : undefined
  const imgAtual = kAtual ? imgs[kAtual] : undefined
  const opRealce = item ? realce[item.serie] : REALCE0.antes
  const chaveRealce = imgAtual ? `${imgAtual.url}|${opRealce.contrasteLocal ? 1 : 0}${opRealce.aplanar ? 1 : 0}` : ''
  useEffect(() => {
    if (!imgAtual || !realceLigado(opRealce) || urlsRealce[chaveRealce]) return
    let vivo = true
    setGerando(true)
    // o realce roda depois de a tela desenhar, para o botão responder logo
    const t = setTimeout(() => {
      gerarRealce(imgAtual.url, opRealce).then((u) => { if (vivo) setUrlsRealce((a) => ({ ...a, [chaveRealce]: u })) })
        .catch(() => { if (vivo) setErro('Não consegui gerar o realce desta imagem. O original continua.') })
        .finally(() => { if (vivo) setGerando(false) })
    }, 30)
    return () => { vivo = false; clearTimeout(t); setGerando(false) }
  }, [chaveRealce]) // eslint-disable-line react-hooks/exhaustive-deps

  const mudarPonto = (k: ChaveImagem, id: IdPonto, f: (m: PontoMarcado | undefined) => PontoMarcado | undefined) =>
    setCaso((c) => {
      const img = c.imagens[k]
      const novo = f(img.pontos[id])
      const pontos = { ...img.pontos }
      if (novo) pontos[id] = novo; else delete pontos[id]
      return { ...c, imagens: { ...c.imagens, [k]: { ...img, pontos } } }
    })
  const mudarImagem = (k: ChaveImagem, f: (i: CasoReducao['imagens'][ChaveImagem]) => CasoReducao['imagens'][ChaveImagem]) =>
    setCaso((c) => ({ ...c, imagens: { ...c.imagens, [k]: f(c.imagens[k]) } }))

  return (
    <div className="rr-tela">
      <header className="rr-topo">
        <a className="rr-voltar" href="#/radio-distal" aria-label="Voltar ao rádio distal">← Rádio distal</a>
        <h1>Avaliar a redução</h1>
        <nav className="rr-passos" aria-label="Passos">
          {['Imagens', 'Marcar', 'Resultado'].map((p, i) => (
            <button key={p} type="button" className={passo === i ? 'on' : ''} aria-current={passo === i ? 'step' : undefined}
              disabled={i > 0 && !temAlguma} onClick={() => setPasso(i)}><b>{i + 1}</b>{p}</button>
          ))}
        </nav>
        <span className="rr-esp" />
        {exemplo && <span className="rr-selo">Exemplo real · {CREDITO_EXEMPLO.curto}</span>}
        {temAlguma && <button type="button" className="rr-btn borda" onClick={recomecar}>Começar de novo</button>}
      </header>
      {erro && <p className="rr-erro" role="alert">{erro} <button type="button" onClick={() => setErro('')}>Fechar</button></p>}

      {passo === 0 && <PassoImagens imgs={imgs} porImagem={porImagem} abrirExemplo={abrirExemplo} seguir={() => { setPasso(1); setIx(0) }} erro={setErro} />}

      {passo === 1 && item && imgAtual && kAtual && (
        <PassoMarcar caso={caso} imgs={imgs} itens={itens} ix={Math.min(ix, itens.length - 1)} setIx={setIx} mudarPonto={mudarPonto} mudarImagem={mudarImagem}
          url={original || !realceLigado(opRealce) ? imgAtual.url : urlsRealce[chaveRealce] ?? imgAtual.url}
          realce={opRealce} setRealce={(o) => setRealce((r) => ({ ...r, [item.serie]: o }))} gerando={gerando && realceLigado(opRealce)} original={original} setOriginal={setOriginal}
          janela={janela} setJanela={setJanela} terminar={() => setPasso(2)} />
      )}
      {passo === 1 && !item && <p className="rr-vazio">Envie ao menos uma imagem no passo 1.</p>}

      {passo === 2 && <Resultado caso={caso} setCaso={setCaso} imgs={imgs} exemplo={exemplo} remarcar={() => { setPasso(1); setIx(0) }} />}
    </div>
  )
}

/* ------------------------------------------------------------------ passo 1: imagens */

function Slot({ rot, img, aoEscolher, aoTirar }: { rot: string; img?: ImagemReducao; aoEscolher: (f: File) => void; aoTirar: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className={img ? 'rr-slot cheio' : 'rr-slot'}>
      {img ? <img src={img.url} alt={rot} /> : <span className="rr-slot-vazio" aria-hidden="true">+</span>}
      <div className="rr-slot-pe">
        <b>{rot}</b>
        {img ? <span className="rr-nome">{img.nome}</span> : <span className="rr-nome">Sem imagem</span>}
        <div className="rr-linha">
          <button type="button" className="rr-btn borda" onClick={() => ref.current?.click()}>{img ? 'Trocar' : 'Enviar'}</button>
          {img && <button type="button" className="rr-btn texto" onClick={aoTirar}>Tirar</button>}
        </div>
      </div>
      <input ref={ref} type="file" hidden accept=".dcm,.dicom,.ima,application/dicom,image/png,image/jpeg,image/webp" aria-label={`Enviar ${rot}`}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) aoEscolher(f) }} />
    </div>
  )
}

/** Um arquivo com PA e perfil lado a lado: a pessoa arrasta a divisão e diz qual lado é o PA. */
function Separar({ img, serie, aoSeparar, cancelar }: { img: ImagemReducao; serie: Serie; aoSeparar: (pa: ImagemReducao, perfil: ImagemReducao) => void; cancelar: () => void }) {
  const [corte, setCorte] = useState(50)
  const [paEsquerda, setPaEsquerda] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const separar = async () => {
    setOcupado(true)
    const x = (img.w * corte) / 100
    const esq = await cortar(img.url, 0, x, `${img.nome} (esquerda)`), dir = await cortar(img.url, x, img.w, `${img.nome} (direita)`)
    setOcupado(false)
    aoSeparar(paEsquerda ? esq : dir, paEsquerda ? dir : esq)
  }
  return (
    <div className="rr-separar" role="group" aria-label={`Separar PA e perfil do ${serie}`}>
      <p><b>Separar PA e perfil ({serie === 'antes' ? 'antes' : 'depois'}).</b> Arraste a divisão até o espaço entre as duas vistas.</p>
      <div className="rr-separar-img">
        <img src={img.url} alt="Arquivo com as duas vistas" />
        <span className="rr-separar-linha" style={{ left: `${corte}%` }} />
        <span className="rr-separar-rot" style={{ left: `${corte / 2}%` }}>{paEsquerda ? 'PA' : 'Perfil'}</span>
        <span className="rr-separar-rot" style={{ left: `${50 + corte / 2}%` }}>{paEsquerda ? 'Perfil' : 'PA'}</span>
      </div>
      <label className="rr-campo">Divisão <input type="range" min={10} max={90} step={0.5} value={corte} onChange={(e) => setCorte(Number(e.target.value))} /></label>
      <div className="rr-linha">
        <button type="button" className="rr-btn borda" onClick={() => setPaEsquerda((v) => !v)}>Trocar: PA à {paEsquerda ? 'direita' : 'esquerda'}</button>
        <span className="rr-esp" />
        <button type="button" className="rr-btn texto" onClick={cancelar}>Cancelar</button>
        <button type="button" className="rr-btn primario" disabled={ocupado} onClick={() => void separar()}>Separar</button>
      </div>
    </div>
  )
}

function PassoImagens({ imgs, porImagem, abrirExemplo, seguir, erro }: { imgs: Imagens; porImagem: (k: ChaveImagem, i: ImagemReducao | undefined) => void; abrirExemplo: () => void; seguir: () => void; erro: (s: string) => void }) {
  const [juntas, setJuntas] = useState<{ serie: Serie; img: ImagemReducao } | null>(null)
  const refJuntas = useRef<HTMLInputElement>(null)
  const [serieJuntas, setSerieJuntas] = useState<Serie>('antes')
  const ler = async (f: File): Promise<ImagemReducao | null> => {
    try { const r = await lerRadiografia(f); return { url: r.url, w: r.w, h: r.h, nome: r.nome, ...(r.mmPorPx ? { mmPorPx: r.mmPorPx } : {}) } } catch (e) { erro(e instanceof Error ? e.message : 'Não consegui abrir esta imagem.'); return null }
  }
  const tem = Object.values(imgs).some(Boolean)
  const faltam = SERIES.flatMap((s) => VISTAS.filter((v) => !imgs[chaveImg(s, v)]).map((v) => `${NOME_VISTA[v]} ${s === 'antes' ? 'do antes' : 'do depois'}`))
  return (
    <main className="rr-imagens">
      <section className="rr-intro">
        <h2>Compare a radiografia de antes com a de depois da redução</h2>
        <p>Envie o antes (sem tala) e o depois (com tala), em PA e perfil. Pode faltar uma vista: o app avalia o que der e diz o que faltou.</p>
        <p className="rr-nota">{AVISO_ANONIMIZAR}</p>
        <div className="rr-linha">
          <button type="button" className="rr-btn borda" onClick={abrirExemplo}>Ver um exemplo real (perfil antes e depois com tala)</button>
        </div>
      </section>
      <div className="rr-slots">
        {SERIES.map((s) => (
          <section key={s} className="rr-serie" aria-label={NOME_SERIE[s]}>
            <header><h3>{NOME_SERIE[s]}</h3>
              <button type="button" className="rr-btn texto" onClick={() => { setSerieJuntas(s); refJuntas.current?.click() }}>PA e perfil no mesmo arquivo</button></header>
            {juntas?.serie === s
              ? <Separar img={juntas.img} serie={s} cancelar={() => setJuntas(null)} aoSeparar={(pa, perfil) => { porImagem(chaveImg(s, 'PA'), pa); porImagem(chaveImg(s, 'perfil'), perfil); setJuntas(null) }} />
              : <div className="rr-par">{VISTAS.map((v) => (
                <Slot key={v} rot={`${NOME_VISTA[v]} · ${s === 'antes' ? 'antes' : 'depois'}`} img={imgs[chaveImg(s, v)]} aoTirar={() => porImagem(chaveImg(s, v), undefined)}
                  aoEscolher={(f) => void ler(f).then((i) => { if (i) porImagem(chaveImg(s, v), i) })} />
              ))}</div>}
          </section>
        ))}
      </div>
      <input ref={refJuntas} type="file" hidden accept="image/png,image/jpeg,image/webp,.dcm,.dicom" aria-label="Enviar um arquivo com PA e perfil"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ler(f).then((i) => { if (i) setJuntas({ serie: serieJuntas, img: i }) }) }} />
      <footer className="rr-pe">
        {tem && faltam.length > 0 && <p className="rr-nota">Sem: {faltam.join(', ')}. As medidas dessas vistas ficam sem dado.</p>}
        <span className="rr-esp" />
        <button type="button" className="rr-btn primario" disabled={!tem} onClick={seguir}>Marcar os pontos →</button>
      </footer>
    </main>
  )
}

/* ------------------------------------------------------------------ passo 2: marcar */

interface Item { etapa: Etapa; serie: Serie }

function PassoMarcar({ caso, imgs, itens, ix, setIx, mudarPonto, mudarImagem, url, realce, setRealce, gerando, original, setOriginal, janela, setJanela, terminar }: {
  caso: CasoReducao; imgs: Imagens; itens: Item[]; ix: number; setIx: (i: number) => void
  mudarPonto: (k: ChaveImagem, id: IdPonto, f: (m: PontoMarcado | undefined) => PontoMarcado | undefined) => void
  mudarImagem: (k: ChaveImagem, f: (i: CasoReducao['imagens'][ChaveImagem]) => CasoReducao['imagens'][ChaveImagem]) => void
  url: string; realce: OpcoesRealce; setRealce: (o: OpcoesRealce) => void; gerando: boolean; original: boolean; setOriginal: (v: boolean) => void
  janela: Janela; setJanela: (j: Janela) => void; terminar: () => void
}) {
  const { etapa, serie } = itens[ix]
  const vista = etapa.vista
  const k = chaveImg(serie, vista)
  const img = imgs[k]!
  const dados = caso.imagens[k]
  const ids = pontosDaEtapa(etapa, dados.escala)
  const proximo = ids.find((id) => !dados.pontos[id]?.p && dados.pontos[id]?.estado !== 'invisivel') ?? null
  const raioPadrao = Math.round(Math.max(img.w, img.h) * 0.02)
  const [verJanela, setVerJanela] = useState(false)
  const outraK = chaveImg(serie === 'antes' ? 'depois' : 'antes', vista)
  const numeroDe = (id: IdPonto) => String(ETAPAS.filter((e) => e.vista === vista).flatMap((e) => e.pontos).indexOf(id) + 1)

  // todos os pontos desta imagem aparecem; os da etapa atual ficam em destaque pela lista do painel
  const ordemImagem = ETAPAS.filter((e) => e.vista === vista).flatMap((e) => pontosDaEtapa(e, dados.escala))
  const valores = useMemo(() => Object.fromEntries((Object.keys(MEDIDAS) as IdMedida[]).filter((m) => MEDIDAS[m].vista === vista).map((m) => [m, medir(caso, serie, m)])), [caso, serie, vista])
  const enquadrar = useMemo(() => {
    const pts = ids.map((id) => dados.pontos[id]?.p).filter(Boolean) as Vec[]
    const distal = vista === 'PA' ? dados.pontos.eixoB?.p : dados.pontos.eixoLB?.p
    const prox = vista === 'PA' ? dados.pontos.eixoA?.p : dados.pontos.eixoLA?.p
    const articular = ['pa-articular', 'pa-ulna', 'pa-degrau', 'pf-bordas'].includes(etapa.id)
    let caixa: Caixa | undefined
    if (articular && pts.length >= 2) caixa = caixaDe(pts, img.w, img.h, 1.2, 0.3)
    else if (articular && distal && prox) {
      // o fim distal do eixo, um pouco além dele: onde fica a articulação
      const d = { x: distal.x - prox.x, y: distal.y - prox.y }, n = Math.hypot(d.x, d.y) || 1
      const c = { x: distal.x + (d.x / n) * Math.max(img.w, img.h) * 0.12, y: distal.y + (d.y / n) * Math.max(img.w, img.h) * 0.12 }
      caixa = caixaDe([c], img.w, img.h, 0, 0.42)
    }
    return { chave: `${ix}`, caixa }
  }, [ix]) // eslint-disable-line react-hooks/exhaustive-deps

  const voltarPonto = () => { const ult = [...ids].reverse().find((id) => dados.pontos[id]?.p || dados.pontos[id]?.estado === 'invisivel'); if (ult) mudarPonto(k, ult, () => undefined) }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return
      if (e.key === 'Enter') { e.preventDefault(); if (ix < itens.length - 1) setIx(ix + 1); else terminar() }
      if ((e.key === 'z' && (e.metaKey || e.ctrlKey)) || e.key === 'Backspace') { e.preventDefault(); voltarPonto() }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })

  const incertos = ids.filter((id) => dados.pontos[id]?.estado === 'incerto')
  const esc = escalaDe(caso, serie, vista)
  const etapasVista = ETAPAS.filter((e) => e.vista === vista)

  return (
    <main className="rr-marcar">
      <section className="rr-area-visor" aria-label="Radiografia">
        <div className="rr-barra">
          <span className={`rr-serie-selo ${serie}`}>{NOME_SERIE[serie]} · {NOME_VISTA[vista]}</span>
          <span className="rr-esp" />
          <button type="button" className={realce.contrasteLocal ? 'rr-chip on' : 'rr-chip'} aria-pressed={realce.contrasteLocal} onClick={() => setRealce({ ...realce, contrasteLocal: !realce.contrasteLocal })}
            title="Contraste local adaptativo: realça a cortical através do gesso">Realçar o osso</button>
          <button type="button" className={realce.aplanar ? 'rr-chip on' : 'rr-chip'} aria-pressed={realce.aplanar} onClick={() => setRealce({ ...realce, aplanar: !realce.aplanar })}
            title="Tira a sombra larga e desigual do gesso">Tirar a sombra do gesso</button>
          <button type="button" className={original ? 'rr-chip on' : 'rr-chip'} disabled={!realceLigado(realce)} aria-label="Segure para ver o original"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setOriginal(true) }} onPointerUp={() => setOriginal(false)} onPointerCancel={() => setOriginal(false)}
            onKeyDown={(e) => { if (e.key === ' ') { e.preventDefault(); setOriginal(true) } }} onKeyUp={() => setOriginal(false)}>Segure: original</button>
          <button type="button" className={verJanela ? 'rr-chip on' : 'rr-chip'} aria-expanded={verJanela} onClick={() => setVerJanela((v) => !v)}>Brilho e contraste</button>
        </div>
        {verJanela && <div className="rr-janela" role="group" aria-label="Brilho e contraste">
          <label>Brilho <input type="range" min={-0.4} max={0.4} step={0.02} value={janela.brilho} onChange={(e) => setJanela({ ...janela, brilho: Number(e.target.value) })} /></label>
          <label>Contraste <input type="range" min={0.5} max={2.2} step={0.05} value={janela.contraste} onChange={(e) => setJanela({ ...janela, contraste: Number(e.target.value) })} /></label>
          <button type="button" className={janela.inv ? 'rr-chip on' : 'rr-chip'} aria-pressed={janela.inv} onClick={() => setJanela({ ...janela, inv: !janela.inv })}>Inverter</button>
          <button type="button" className="rr-chip" onClick={() => setJanela(JANELA0)}>Original</button>
        </div>}
        <Visor url={url} w={img.w} h={img.h} pontos={dados.pontos} ordem={ordemImagem} numero={numeroDe} cor={corDoPonto} proximo={proximo} janela={janela}
          aoPor={(id, p) => mudarPonto(k, id, (m) => ({ estado: m?.estado === 'incerto' ? 'incerto' : 'ok', raio: m?.raio, p }))}
          aoMover={(id, p) => mudarPonto(k, id, (m) => ({ ...(m ?? { estado: 'ok' }), p }))}
          desenho={(kk) => desenhoVista(vista, dados.pontos, valores, kk)} enquadrar={enquadrar} rotulo={`${NOME_SERIE[serie]}, ${NOME_VISTA[vista]}`} />
        <p className="rr-dica-visor">{gerando ? 'Gerando o realce…' : realceLigado(realce) && !original ? 'Realce ligado: só muda a imagem na tela, nunca as medidas.' : 'Imagem original.'} Roda do mouse: zoom. Arraste o fundo (ou Shift + arraste) para mover.</p>
      </section>

      <aside className="rr-painel" aria-label="Medida atual">
        <p className="rr-onde">{NOME_VISTA[vista]} · etapa {etapasVista.indexOf(etapa) + 1} de {etapasVista.length} · <span className={`rr-serie-selo ${serie}`}>{NOME_SERIE[serie]}</span></p>
        <h2>{etapa.titulo}</h2>
        <p className="rr-acao">{etapa.id.endsWith('escala') ? 'Diga como medir os milímetros nesta imagem.' : etapa.acao}</p>

        {etapa.id.endsWith('escala') && <>
          <fieldset className="rr-incidencia">
            <legend>{CRITERIO_INCIDENCIA[vista].pergunta}</legend>
            <div className="rr-linha">{(['sim', 'nao'] as const).map((r) => (
              <button key={r} type="button" className={dados.incidencia === r ? 'rr-chip on' : 'rr-chip'} aria-pressed={dados.incidencia === r}
                onClick={() => mudarImagem(k, (i) => ({ ...i, incidencia: i.incidencia === r ? undefined : r }))}>{r === 'sim' ? 'Sim' : 'Não'}</button>))}</div>
            <small>Incidência verdadeira: {textoFonte(CRITERIO_INCIDENCIA[vista].fonte)}.</small>
          </fieldset>
          <EscolhaEscala serie={serie} escala={dados.escala} temArquivo={!!img.mmPorPx} outraTem={caso.imagens[outraK].tem}
            mudar={(e) => mudarImagem(k, (i) => ({ ...i, escala: e }))} texto={esc.texto} />
        </>}

        {ids.length > 0 && <ol className="rr-pontos">
          {ids.map((id) => {
            const m = dados.pontos[id]
            const estado = m?.estado === 'invisivel' ? 'não dá para ver' : m?.p ? (m.estado === 'incerto' ? 'marcado, incerto' : 'marcado') : id === proximo ? 'toque na imagem' : 'a marcar'
            return (
              <li key={id} className={id === proximo ? 'agora' : ''}>
                <span className="rr-num" style={{ borderColor: corDoPonto(id) }}>{numeroDe(id)}</span>
                <span className="rr-ponto-nome"><b>{ROTULO_PONTO[id]}</b><small>{estado}</small></span>
                <span className="rr-ponto-acoes">
                  <button type="button" className={m?.estado === 'incerto' ? 'rr-mini on' : 'rr-mini'} aria-pressed={m?.estado === 'incerto'} disabled={m?.estado === 'invisivel'}
                    onClick={() => mudarPonto(k, id, (x) => ({ ...(x ?? {}), estado: x?.estado === 'incerto' ? 'ok' : 'incerto', raio: x?.raio ?? raioPadrao }))}>Incerto</button>
                  <button type="button" className={m?.estado === 'invisivel' ? 'rr-mini on' : 'rr-mini'} aria-pressed={m?.estado === 'invisivel'}
                    onClick={() => mudarPonto(k, id, (x) => (x?.estado === 'invisivel' ? undefined : { estado: 'invisivel' }))}>Não dá para ver</button>
                  {m?.p && <button type="button" className="rr-mini" onClick={() => mudarPonto(k, id, (x) => ({ estado: x?.estado === 'incerto' ? 'incerto' : 'ok', raio: x?.raio }))}>Remarcar</button>}
                </span>
              </li>
            )
          })}
        </ol>}
        {incertos.length > 0 && <label className="rr-campo rr-duvida">
          <span>Tamanho da dúvida{incertos.length > 1 ? ' (pontos incertos)' : ''}: <b>{dados.pontos[incertos[0]]?.raio ?? raioPadrao} px</b>{Number.isFinite(esc.calcular((s, v, id) => caso.imagens[chaveImg(s, v)].pontos[id]?.p)) ? ` ≈ ${fmt((dados.pontos[incertos[0]]?.raio ?? raioPadrao) * esc.calcular((s, v, id) => caso.imagens[chaveImg(s, v)].pontos[id]?.p), 1)} mm` : ''}</span>
          <input type="range" min={2} max={Math.round(Math.max(img.w, img.h) * 0.08)} value={dados.pontos[incertos[0]]?.raio ?? raioPadrao}
            onChange={(e) => incertos.forEach((id) => mudarPonto(k, id, (x) => ({ ...(x ?? { estado: 'incerto' }), raio: Number(e.target.value) })))} />
          <small>O círculo tracejado mostra até onde o ponto pode estar. A medida sai com a faixa que essa dúvida produz.</small>
        </label>}

        {(MEDIDAS_DA_ETAPA[etapa.id] ?? []).map((m) => <CartaoMedida key={m} caso={caso} serie={serie} medida={m} />)}
        {etapa.id.endsWith('largura') && <p className="rr-nota">Serve para conferir se as imagens são comparáveis e para transferir a escala quando o depois não tem régua.</p>}

        {serie === 'depois' && caso.imagens[outraK].tem && imgs[outraK] && ids.length > 0 && <Guia img={imgs[outraK]!} pontos={caso.imagens[outraK].pontos} ids={ids} numero={numeroDe} />}

        <p className="rr-nota rr-auto">{serie === 'depois'
          ? 'Medir sozinho fica desligado na imagem com tala: não foi testado em radiografias reais com gesso, e a malha e a sombra do gesso mudam o contorno que ele procura.'
          : 'Medir sozinho não sugere pontos aqui: a marcação é sua, nas duas séries, para que antes e depois usem o mesmo critério.'}</p>

        <div className="rr-nav">
          <button type="button" className="rr-btn borda" onClick={voltarPonto} disabled={!ids.some((id) => dados.pontos[id])}>Voltar ponto</button>
          <span className="rr-esp" />
          <button type="button" className="rr-btn borda" disabled={ix === 0} onClick={() => setIx(ix - 1)}>← Anterior</button>
          {ix < itens.length - 1
            ? <button type="button" className="rr-btn primario" onClick={() => setIx(ix + 1)}>{proximo && etapa.opcional ? 'Pular →' : 'Próximo →'}</button>
            : <button type="button" className="rr-btn primario" onClick={terminar}>Ver o resultado →</button>}
        </div>

        <details className="rr-lista">
          <summary>Todas as etapas ({ix + 1} de {itens.length})</summary>
          <ol>{itens.map((it, i) => {
            const d = caso.imagens[chaveImg(it.serie, it.etapa.vista)]
            const pid = pontosDaEtapa(it.etapa, d.escala)
            const feito = pid.length ? pid.every((id) => d.pontos[id]?.p || d.pontos[id]?.estado === 'invisivel') : d.escala.tipo !== 'nenhuma' || it.etapa.opcional
            return <li key={i}><button type="button" className={i === ix ? 'on' : ''} onClick={() => setIx(i)}>
              <span className={feito ? 'rr-feito sim' : 'rr-feito'} aria-hidden="true">{feito ? '✓' : '·'}</span>{NOME_VISTA[it.etapa.vista]} · {it.etapa.titulo} · {it.serie}</button></li>
          })}</ol>
        </details>
      </aside>
    </main>
  )
}

function EscolhaEscala({ serie, escala, temArquivo, outraTem, mudar, texto }: { serie: Serie; escala: Escala; temArquivo: boolean; outraTem: boolean; mudar: (e: Escala) => void; texto: string }) {
  const [mm, setMm] = useState(escala.tipo === 'regua' ? String(escala.mm).replace('.', ',') : '')
  const op = (tipo: Escala['tipo'], rot: string, desc: string, desligado = false) => (
    <label className={escala.tipo === tipo ? 'rr-opcao on' : 'rr-opcao'}>
      <input type="radio" name={`escala-${serie}`} checked={escala.tipo === tipo} disabled={desligado}
        onChange={() => mudar(tipo === 'regua' ? { tipo, mm: parseFloat(mm.replace(',', '.')) || 0 } : tipo === 'arquivo' ? (escala.tipo === 'arquivo' ? escala : { tipo: 'nenhuma' }) : { tipo } as Escala)} />
      <span><b>{rot}</b><small>{desc}</small></span>
    </label>
  )
  return (
    <div className="rr-escala">
      {op('regua', 'Régua ou esfera na imagem', 'Marque as duas pontas e digite a medida real.')}
      {escala.tipo === 'regua' && <label className="rr-campo">Medida real <input type="text" inputMode="decimal" value={mm} placeholder="ex.: 25" onChange={(e) => { setMm(e.target.value); mudar({ tipo: 'regua', mm: parseFloat(e.target.value.replace(',', '.')) || 0 }) }} /> mm</label>}
      {temArquivo && op('arquivo', 'Escala do arquivo (DICOM)', 'Vem do próprio exame.')}
      {outraTem && op('transferir', 'Transferir da outra imagem', `Estimativa pela largura da diáfise, marcada no mesmo nível no antes e no depois. A imagem ${serie === 'antes' ? 'do depois' : 'do antes'} precisa de régua.`)}
      {op('nenhuma', 'Sem escala', 'Só os ângulos valem. Os milímetros ficam sem dado.')}
      <p className="rr-nota">{texto}</p>
    </div>
  )
}

function CartaoMedida({ caso, serie, medida }: { caso: CasoReducao; serie: Serie; medida: IdMedida }) {
  const v = medir(caso, serie, medida)
  const f = faixaDe(v)
  const antes = serie === 'depois' ? medir(caso, 'antes', medida) : null
  const fa = antes ? faixaDe(antes) : null
  const crit = CONJUNTOS[caso.conjunto].criterios.find((c) => c.medida === medida && c.id !== 'encurtamento')
  return (
    <div className="rr-cartao">
      <div className="rr-cartao-rot">{MEDIDAS[medida].rot}</div>
      <div className="rr-cartao-val">{f ? textoFaixa(medida, f) : v.situacao === 'invisivel' ? 'não avaliável com a tala' : '—'}</div>
      {!f && v.motivo && <div className="rr-cartao-nota">{v.motivo}</div>}
      {fa && <div className="rr-cartao-nota">Antes: {textoValor(medida, fa.valor, medida === 'variancia')}</div>}
      <div className="rr-cartao-nota">Referência: {NORMAL[medida].texto} ({textoFonte(NORMAL[medida].fonte)})</div>
      {crit && <div className="rr-cartao-nota">Critério: {crit.texto} ({textoFonte(CONJUNTOS[caso.conjunto].fonte)})</div>}
      {v.escalaEstimada && <div className="rr-cartao-nota aviso">Escala estimada pela diáfise.</div>}
    </div>
  )
}

/** No depois: a imagem do antes, enquadrada nos mesmos pontos, para guiar onde marcar. */
function Guia({ img, pontos, ids, numero }: { img: ImagemReducao; pontos: Partial<Record<IdPonto, PontoMarcado>>; ids: IdPonto[]; numero: (id: IdPonto) => string }) {
  const pts = ids.map((id) => pontos[id]?.p).filter(Boolean) as Vec[]
  if (!pts.length) return <div className="rr-guia vazio">Guia: no antes estes pontos ainda não foram marcados.</div>
  const c = caixaDe(pts, img.w, img.h, 1.4, 0.25, 4 / 3)!
  const k = c.w / 260
  return (
    <figure className="rr-guia">
      <figcaption>Guia: os mesmos pontos no antes</figcaption>
      <svg viewBox={`${c.x} ${c.y} ${c.w} ${c.h}`} role="img" aria-label="Imagem do antes com os pontos equivalentes">
        <rect x={c.x} y={c.y} width={c.w} height={c.h} fill="#000" />
        <image href={img.url} x={0} y={0} width={img.w} height={img.h} />
        {ids.length >= 2 && pontos[ids[0]]?.p && pontos[ids[1]]?.p && <line x1={pontos[ids[0]]!.p!.x} y1={pontos[ids[0]]!.p!.y} x2={pontos[ids[1]]!.p!.x} y2={pontos[ids[1]]!.p!.y} stroke="#8fd3ff" strokeWidth={1.5 * k} />}
        {ids.map((id) => { const p = pontos[id]?.p; return p ? <g key={id}>
          <circle cx={p.x} cy={p.y} r={5 * k} fill="none" stroke={corDoPonto(id)} strokeWidth={2 * k} />
          <text x={p.x + 7 * k} y={p.y - 6 * k} fontSize={12 * k} fontWeight={800} fill={corDoPonto(id)} stroke="#000" strokeWidth={3 * k} paintOrder="stroke">{numero(id)}</text></g> : null })}
      </svg>
    </figure>
  )
}

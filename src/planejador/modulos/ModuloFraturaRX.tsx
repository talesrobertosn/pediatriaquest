/**
 * Fratura do planalto tibial numa radiografia aberta pela própria pessoa (fica no aparelho: endereço
 * local do navegador, nada é enviado) ou no EXEMPLO REAL: AP de um joelho ESQUERDO (marcador "L") com
 * fratura do planalto lateral e afundamento, "Lateral Tibial Plateau fracture XRay with Depression 2"
 * (LottieLattes, Wikimedia Commons, CC BY-SA 4.0), a mesma radiografia do caso real 2 da placa; os pontos
 * de partida vêm das leituras de `casoPlanaltoAfundamento.ts`. O usuário marca a
 * linha do planalto íntegro, a superfície do fragmento, as bordas para o alargamento e as duas
 * corticais; o núcleo mede o degrau articular, o alargamento e o comprimento de cada parafuso de
 * uma placa de suporte genérica. A classificação (Schatzker, AO) fica com o usuário.
 */
import { BarraPlano } from '../ui/BarraPlano'
import { useMemo, useState } from 'react'
import { dist, esc, ponto, soma, sub, unit, vec, type Vec } from '../nucleo/geometria'
import { sugerirComprimento } from '../nucleo/placas'
import { Alca, BarraDesfazer, DuasVistas, Linha, Painel, f1, pts, useArraste, useNumeroSessao, LegendasDaImagem } from './ui'
import { nomeMarco } from './nomesMarcos'
import { ativo } from '../ativos'
import { chaveDaImagem } from './chaveImagem'
import { CASO_AFUNDAMENTO } from './casoPlanaltoAfundamento'
import { CreditoSobImagem, SobreImagem, type ExemploReal } from './exemploReal'

export type ChFX = Ch
type Ch = 'refA' | 'refB' | 'fragA' | 'fragB' | 'bordaTibia' | 'bordaFemur' | 'placaA' | 'placaB' | 'opostaA' | 'opostaB' | 'largA' | 'largB'
// Exemplo real (1643×1195): joelho ESQUERDO em AP, fíbula à direita da imagem = lateral; o afundamento é do
// planalto LATERAL. Leituras em grade (as do caso real 2 da placa); o usuário corrige.
const L0 = 1643, A0 = 1195
export const INICIAL_FX: Record<Ch, Vec> = {
  refA: vec(800, 704), refB: vec(1030, 690), // planalto lateral íntegro (borda), a linha de referência
  fragA: vec(850, 724), fragB: vec(920, 722), // superfície articular afundada do planalto lateral
  bordaTibia: vec(1038, 705), bordaFemur: vec(966, 500), // alargamento lateral: rebordo tibial e côndilo femoral
  // pontos finais da cortical prolongados ao longo da mesma linha (antes 950,960 e 545,975): com a placa curta, os
  // dois subcondrais (8% e 22% da placa, regra inalterada) ficavam a ~4 mm, quase sobrepostos no desenho
  placaA: vec(1040, 750), placaB: vec(905, 1066), // cortical lateral (lado da placa)
  opostaA: vec(440, 790), opostaB: vec(605, 1080), // cortical medial
  largA: vec(432, 748), largB: vec(1034, 692), // largura do planalto, para calibrar
}
const EXEMPLO_REAL_FX: ExemploReal = {
  lado: CASO_AFUNDAMENTO.lateralidade, ladoNota: CASO_AFUNDAMENTO.ladoNota,
  descricao: `${CASO_AFUNDAMENTO.descricao} Neste módulo, a escala vem da largura do planalto informada (75 mm é só um valor de partida).`,
  escala: 'pela largura do planalto informada',
  credito: CASO_AFUNDAMENTO.credito,
}
const ROT: Partial<Record<Ch, string>> = { refA: 'planalto íntegro', fragA: 'fragmento', bordaTibia: 'borda tibial', bordaFemur: 'borda femoral', placaB: 'cortical da placa', opostaB: 'cortical oposta', largA: 'largura' }
/** O fragmento fica logo abaixo da linha íntegra: a legenda dele vai para baixo, a do planalto íntegro fica acima. */
const LADO_ROT: Partial<Record<Ch, { dx: number; dy: number; fim?: boolean }>> = { fragA: { dx: 8, dy: 24 } }
const COR: Record<Ch, string> = { refA: 'var(--verdete-claro)', refB: 'var(--verdete-claro)', fragA: 'var(--erro)', fragB: 'var(--erro)', bordaTibia: 'var(--ouro)', bordaFemur: 'var(--ouro)', placaA: '#9aa7b0', placaB: '#9aa7b0', opostaA: '#9aa7b0', opostaB: '#9aa7b0', largA: '#7fd3ff', largB: '#7fd3ff' }

/** Distância com sinal do ponto p à reta a→b; positiva = abaixo (y maior) da reta. */
function abaixoDaReta(p: Vec, a: Vec, b: Vec): number {
  const u = unit(sub(b, a))
  const n = u.x >= 0 ? vec(-u.y, u.x) : vec(u.y, -u.x) // normal apontando para baixo na tela
  return ponto(sub(p, a), n)
}

/**
 * O arquivo fica só na memória da página: serve para conferir um plano reaberto, nunca é salvo nele.
 * `sessao` separa pontos, escala e pendência por imagem: trocar de imagem nunca herda nada.
 */
interface Imagem { url: string; largura: number; altura: number; nome: string; arquivo?: File; real?: ExemploReal; sessao: string }

/** Exemplo real (radiografia de licença aberta, a mesma do caso real 2 da placa). Versão no nome: trocar a imagem muda a chave. */
export const EXEMPLO_FX: Imagem = { url: ativo(CASO_AFUNDAMENTO.img.arquivo), largura: L0, altura: A0, nome: 'exemplo real', real: EXEMPLO_REAL_FX, sessao: 'fx:real-afundamento-v1' }
const CHAVE_EXEMPLO = 'oq-sp-fx:exemplo-aberto'
// a imagem aberta sobrevive à troca de rota (sair e voltar), não ao recarregar a página (a do aparelho
// não é guardada); o exemplo volta também depois de recarregar
let ultimaImagem: Imagem | null = null
/** dito ANTES de escolher o arquivo: a imagem do aparelho não é guardada; o caminho para retomar é a mesma imagem + plano salvo */
export const AVISO_LOCAL = 'A radiografia fica só na memória desta aba: recarregar ou fechar a página a descarta, e nada é guardado nem enviado. Para retomar depois, salve o plano; volte, abra a mesma imagem e use "Abrir plano" (os pontos são conferidos com a imagem).'

export function ModuloFraturaRX() {
  const [img, setImgEstado] = useState<Imagem | null>(() => {
    if (ultimaImagem) return ultimaImagem
    try { return sessionStorage.getItem(CHAVE_EXEMPLO) === '1' ? EXEMPLO_FX : null } catch { return null }
  })
  const setImg = (i: Imagem) => {
    ultimaImagem = i; setImgEstado(i)
    try { sessionStorage.setItem(CHAVE_EXEMPLO, i.real ? '1' : '0') } catch { /* sem sessão */ }
  }
  const [erro, setErro] = useState<string | null>(null)
  const abrir = (f: File) => {
    const url = URL.createObjectURL(f); const el = new Image()
    // sessão pelo CONTEÚDO da imagem: outra imagem com o mesmo nome e tamanho começa do zero; a mesma reencontra o trabalho
    el.onload = () => { void chaveDaImagem(f, el.naturalWidth, el.naturalHeight).then((k) => { setErro(null); setImg({ url, largura: el.naturalWidth, altura: el.naturalHeight, nome: f.name, arquivo: f, sessao: `fx:${k}` }) }) }
    el.onerror = () => { URL.revokeObjectURL(url); setErro('Não foi possível abrir este arquivo como imagem. Nada foi trocado.') }
    el.src = url
  }
  const botao = <label className="botao primario">{img ? 'Trocar a radiografia' : 'Abrir radiografia do joelho (AP)'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) abrir(f) }} /></label>
  const botaoExemplo = (texto: string) => <button type="button" className={img ? '' : 'primario'} onClick={() => setImg(EXEMPLO_FX)}>{texto}</button>
  if (!img) return (
    <div className="modulo vazio">
      <div className="vazio-centro">
        <h2>Fratura do planalto tibial</h2>
        <p><b>Primeiro passo para o R1:</b> abra o exemplo (radiografia real) e arraste os pontos coloridos até as bordas do planalto e do fragmento; o degrau e o alargamento aparecem no painel.</p>
        {botaoExemplo('Abrir o exemplo (radiografia real, joelho esquerdo)')}
        <p>Ou abra uma radiografia em AP do joelho. Ela fica só neste aparelho: nada é enviado a servidor.</p>
        {botao}
        <p className="nota aviso-local">{AVISO_LOCAL}</p>
        {erro && <p className="aviso" role="alert">{erro}</p>}
        <a className="botao" href="#/placa">Ver os casos reais em “Placa e parafusos” →</a>
        <p className="nota">O exemplo é uma radiografia real de fonte aberta (LottieLattes, Wikimedia Commons, CC BY-SA 4.0), sem identificação: serve para treinar o traçado, não para tirar valores clínicos. Só publicamos radiografias reais com o direito de uso conferido.</p>
      </div>
    </div>
  )
  return <FraturaComImagem key={img.sessao} img={img} botao={botao} trocarParaExemplo={img.real ? null : botaoExemplo('Usar o exemplo (RX real)')} erro={erro} />
}

/**
 * Degrau, inclinação do fragmento, alargamento e os cinco parafusos da placa de suporte genérica (os dois
 * subcondrais param 5 mm antes da cortical oposta; os outros usam a margem configurável).
 */
export function medirFraturaRX(p: Record<Ch, Vec>, mmPx: number, margem: number) {
  const degrauA = abaixoDaReta(p.fragA, p.refA, p.refB), degrauB = abaixoDaReta(p.fragB, p.refA, p.refB)
  const dirArt = unit(sub(p.refB, p.refA))
  const alarg = Math.abs(ponto(sub(p.bordaTibia, p.bordaFemur), dirArt))
  const angFrag = Math.atan2(sub(p.fragB, p.fragA).y, sub(p.fragB, p.fragA).x) - Math.atan2(dirArt.y, dirArt.x)
  // osso entre as corticais (fechado pelo planalto em cima e por uma linha embaixo)
  const osso = [p.placaA, p.opostaA, p.opostaB, p.placaB]
  const dirParafuso = unit(sub(p.opostaA, p.placaA))
  const parafusos = [0.08, 0.22, 0.5, 0.72, 0.92].map((t, i) => {
    const entrada = soma(p.placaA, esc(sub(p.placaB, p.placaA), t))
    const dir = unit(soma(dirParafuso, esc(dirArt, 0))) // paralelos à interlinha
    const s = sugerirComprimento(soma(entrada, esc(dir, 0.5)), dir, osso, mmPx, i < 2 ? -5 : margem)
    return { i, entrada, dir, s, jangada: i < 2 }
  })
  return { degrauMm: Math.max(degrauA, degrauB) * mmPx, degrauA: degrauA * mmPx, degrauB: degrauB * mmPx, alargMm: alarg * mmPx, angFrag: (angFrag * 180) / Math.PI, parafusos }
}

/** Marcos de partida em fração da imagem (o usuário arrasta cada um para o lugar). */
function inicial(w: number, h: number): Record<Ch, Vec> {
  const r = {} as Record<Ch, Vec>
  for (const c of Object.keys(INICIAL_FX) as Ch[]) r[c] = vec((INICIAL_FX[c].x / L0) * w, (INICIAL_FX[c].y / A0) * h)
  return r
}

const limitar = (v: number, a: number, b: number, padrao: number) => (Number.isFinite(v) && v >= a && v <= b ? v : padrao)

function FraturaComImagem({ img, botao, trocarParaExemplo, erro }: { img: Imagem; botao: React.ReactNode; trocarParaExemplo: React.ReactNode; erro: string | null }) {
  const marcos0 = useMemo(() => inicial(img.largura, img.altura), [img.largura, img.altura])
  const a = useArraste<Ch>(marcos0, img.sessao)
  const p = a.p
  // escala e margem guardadas por imagem (voltar à rota não perde; outra imagem começa do padrão)
  const [largBruta, setLargMm] = useNumeroSessao(`${img.sessao}:largura`, 75)
  const [margemBruta, setMargem] = useNumeroSessao(`${img.sessao}:margem`, 2)
  const largMm = limitar(largBruta, 40, 120, 75), margem = limitar(margemBruta, 0, 10, 2)
  const mmPx = largMm / dist(p.largA, p.largB)
  const r = useMemo(() => medirFraturaRX(p, mmPx, margem), [p, mmPx, margem])

  const ext = (q: Vec, s: Vec, e: number) => { const d = unit(sub(s, q)); return [soma(q, esc(d, -e)), soma(s, esc(d, e))] }
  const [rA, rB] = ext(p.refA, p.refB, 260)
  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={vec(0.54 * img.largura, 0.64 * img.altura)} geral={`0 0 ${img.largura} ${img.altura}`} meia={0.32 * img.largura} kZoom={0.6} chave="trauma-planalto" nomeGeral="Radiografia inteira" nomeZoom="Planalto ampliado" curtoGeral="Inteira" curtoZoom="Planalto" selo={img.real ? { curto: 'RX real', longo: 'radiografia real de fonte aberta (crédito sob a imagem), joelho esquerdo' } : undefined}
        rodape={img.real ? <CreditoSobImagem ex={img.real} /> : undefined} proximo={img.real
        ? 'arraste os pontos verdes até o planalto lateral íntegro e os vermelhos até a superfície afundada; depois as bordas (amarelo) e as corticais (cinza). Leia o degrau e o alargamento no painel.'
        : 'marque a linha do planalto íntegro (verde) e a superfície do fragmento (vermelho); depois as bordas e as corticais. Informe a largura do planalto no painel (a escala vem dela).'} cena={(k) => <>
        <image href={img.url} x={0} y={0} width={img.largura} height={img.altura} />
        <line className="eixo-f" x1={rA.x} y1={rA.y} x2={rB.x} y2={rB.y} />
        <line className="corte" x1={p.fragA.x} y1={p.fragA.y} x2={p.fragB.x} y2={p.fragB.y} />
        <line className="regua" x1={p.largA.x} y1={p.largA.y} x2={p.largB.x} y2={p.largB.y} />
        <polyline className="articular" points={pts([p.bordaFemur, p.bordaTibia])} />
        <rect x={0} y={0} width={0} height={0} />
        {/* placa genérica sobre a cortical e parafusos medidos */}
        <polygon className="placa" points={pts((() => { const u = unit(sub(p.placaB, p.placaA)); const n = vec(-u.y, u.x); const off = esc(n, ponto(n, sub(p.opostaA, p.placaA)) > 0 ? -5 : 5); const top = soma(p.placaA, esc(u, -12)); const bot = p.placaB; return [top, bot, soma(bot, off), soma(top, off)] })())} />
        {r.parafusos.map((s) => s.s && <line key={s.i} className={s.jangada ? 'parafuso jangada' : 'parafuso'} x1={s.entrada.x} y1={s.entrada.y} x2={s.entrada.x + s.dir.x * s.s.sugeridoMm / mmPx} y2={s.entrada.y + s.dir.y * s.s.sugeridoMm / mmPx} />)}
        {(Object.keys(p) as Ch[]).map((c) => <Alca key={c} k={k} p={p[c]} onDown={a.pegar(c)} nome={nomeMarco(c)} aoTeclado={a.teclar(c)} cor={COR[c]} rotulo={k < 1 ? ROT[c] : undefined} ladoRotulo={LADO_ROT[c]} />)}
      </>} />
      <aside>
        <BarraPlano chaveSessao={img.sessao} esperado={{ modulo: 'fratura-planalto', nomeModulo: 'Fratura do planalto', caso: img.real ? 'exemplo-real-afundamento-v1' : `imagem-local-${img.largura}x${img.altura}`, nomeCaso: img.real ? 'exemplo real (joelho esquerdo)' : 'sua radiografia', lado: null, marcos: Object.keys(marcos0), numeros: { larguraPlanalto: [40, 120], margem: [0, 10] }, opcoes: {}, imagem: { largura: img.largura, altura: img.altura }, imagemLocal: !img.real, segmentos: [['refA', 'refB'], ['largA', 'largB'], ['fragA', 'fragB'], ['placaA', 'placaB'], ['placaA', 'opostaA']] }}
          valores={() => ({ marcos: a.p, numeros: { larguraPlanalto: largMm, margem }, opcoes: {} })}
          padrao={{ marcos: marcos0, numeros: { larguraPlanalto: 75, margem: 2 }, opcoes: {} }}
          marcos={a} bytesImagem={img.arquivo ? () => img.arquivo!.arrayBuffer() : undefined}
          aplicarValores={(p) => { setLargMm(p.numeros.larguraPlanalto); setMargem(p.numeros.margem) }} />
        <BarraDesfazer a={a} />
        <Painel titulo="Fratura do planalto">
          {img.real && <p className="nota" role="note"><b>Radiografia real, joelho esquerdo</b> (marcador "L" da imagem), de fonte aberta, com afundamento do planalto lateral; o crédito fica sob a imagem. Os pontos de partida são leituras aproximadas: confira e corrija. Os valores servem para treinar o traçado, não são referência clínica.</p>}
          {img.real && <SobreImagem ex={img.real} />}
          <div className="barra-plano">{botao}{trocarParaExemplo}</div>
          <p className="nota aviso-local">{img.real ? 'Ao trocar para um arquivo do aparelho: ' : ''}{AVISO_LOCAL}</p>
          {erro && <p className="aviso" role="alert">{erro}</p>}
          <p className="nota">Os marcos começam numa posição genérica. Marque a linha do planalto íntegro (verde), a superfície do fragmento (vermelho), as bordas tibial e femoral do lado fraturado e as duas corticais. A classificação é sua: o programa mede, não classifica.</p>
          <label className="campo">Largura do planalto <input type="number" step={1} value={largMm} onChange={(e) => setLargMm(+e.target.value)} /> mm</label>
          <p className="aviso">Sem régua: a escala vem da largura do planalto que você informar (da TC ou do lado contralateral). 75 mm é só um valor de partida.</p>
          <Linha k="Escala" v={`${mmPx.toFixed(3).replace('.', ',')} mm/px`} />
        </Painel>
        <Painel titulo="Medidas">
          <Linha k="Degrau articular" v={`${f1(r.degrauMm)} mm`} nota={`bordas do fragmento: ${f1(r.degrauA)} e ${f1(r.degrauB)} mm abaixo da linha íntegra`} />
          <Linha k="Inclinação do fragmento" v={`${f1(Math.abs(r.angFrag))}°`} nota="em relação ao planalto íntegro" />
          <Linha k="Alargamento" v={`${f1(r.alargMm)} mm`} nota="borda tibial além da borda femoral, ao longo da interlinha" />
          <p className="nota">Limites de aceitação de degrau e alargamento variam entre autores (cerca de 2 a 3 mm de degrau e 5 mm de alargamento são citados). A radiografia subestima o degrau; a TC é a referência.</p>
        </Painel>
        <Painel titulo="Placa de suporte genérica">
          <label className="campo">Margem além da cortical oposta <input type="number" step={1} value={margem} onChange={(e) => setMargem(+e.target.value)} /> mm</label>
          <ul className="bom">{r.parafusos.map((s) => <li key={s.i}>{s.jangada ? 'Subcondral' : 'Diáfise/metáfise'} {s.i + 1}: osso {s.s ? f1(s.s.medidoMm) : '—'} mm → <b>{s.s ? `${s.s.sugeridoMm} mm` : '—'}</b>{s.jangada ? ' (para 5 mm antes da cortical oposta)' : ''}</li>)}</ul>
          <p className="nota">Comprimento no plano AP, arredondado para baixo no catálogo genérico. Em 2D não se garante a ausência de penetração articular ou posterior: confira no perfil e na TC. Placa e parafusos genéricos, não correspondem a produto comercial.</p>
        </Painel>
        <p className="nota">{img.real ? 'Radiografia real de fonte aberta (CC BY-SA 4.0), sem identificação.' : 'A imagem fica só neste aparelho.'} Educacional; não validado clinicamente.</p>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}

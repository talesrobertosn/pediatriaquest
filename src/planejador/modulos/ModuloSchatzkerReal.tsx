/**
 * Placa e parafusos em radiografia REAL de fratura do planalto tibial lateral (dois casos com licença aberta).
 * Não há recorte nem deslocamento de fragmentos: a fratura já está na imagem. Fluxo em cinco passos:
 * calibrar, medir o afundamento e o alargamento (pontos arrastáveis), ver a placa anatômica genérica moldada
 * na cortical lateral, conferir os parafusos e, no caso 1, comparar com o pós-operatório real.
 * Os cálculos (escala, afundamento, alargamento, comprimento dos parafusos, lista de materiais) são os de
 * antes: só a forma da placa mudou (nucleo/placaAnatomica.ts).
 */
import { BarraPlano } from '../ui/BarraPlano'
import { useState, useRef } from 'react'
import { ativo } from '../ativos'
import { dist, esc, soma, sub, unit, vec } from '../nucleo/geometria'
import { FaixaCaso } from './FaixaCaso'
import { anatomicaForaDoCampo, montarPlacaAnatomica, parafusosDaPlaca } from '../nucleo/placaAnatomica'
import { type ModoImplante } from './PlacaSVG'
import { PlacaAnatomicaSVG } from './PlacaAnatomicaSVG'
import { ControleZoom, usePinca, Alca, BarraDesfazer, Linha, Painel, ParafusoSVG, f1, pts, useArraste, useNumeroSessao, LegendasDaImagem, Rotulo, useRotulos } from './ui'
import { nomeMarco } from './nomesMarcos'
import { BarraExportar } from '../ui/BarraExportar'
import { dadosSchatzker, mmAproximado } from '../ui/dadosExportacao'
import { SeletorCasoSchatzker, type CasoSchatzker } from './SeletorCasoSchatzker'
import { CASO_KITCHEN, afundamentoMm as calcAfundamento, alargamentoMm as calcAlargamento, escalaPlanalto, type CasoRealPlaca } from './casoSchatzkerReal'
import { CASO_AFUNDAMENTO } from './casoPlanaltoAfundamento'

const DESLOC_POS = 900 // a imagem pós-operatória entra à direita, na comparação
const ALTURA_PLACA_PADRAO = 9 // topo da cabeça da placa abaixo do rebordo lateral, em mm (o valor que o módulo já usava)

const PASSOS = [
  { titulo: 'Calibrar', fazer: 'Arraste os dois pontos dourados até as bordas medial e lateral do planalto. A largura informada (77 mm, ajustável) vira a escala em mm.' },
  { titulo: 'Medir', fazer: 'Pontos vermelhos: um no nível do planalto íntegro e outro no fundo do afundamento. Pontos azuis: bordas dos côndilos femorais, para o alargamento.' },
  { titulo: 'Placa', fazer: 'A placa anatômica genérica já vem moldada na cortical lateral. Escolha convencional ou bloqueada e ajuste a altura da cabeça abaixo do planalto.' },
  { titulo: 'Parafusos', fazer: 'Confira o comprimento de cada parafuso (medido até a cortical oposta nesta projeção), os alertas e a lista de materiais.' },
  { titulo: 'Conferir', fazer: 'Compare com o pós-operatório real (quando a fonte publica) e exporte o PNG ou o relatório.' },
] as const

export function ModuloSchatzkerReal({ caso, aoMudarCaso }: { caso: CasoSchatzker; aoMudarCaso: (c: CasoSchatzker) => void }) {
  const C: CasoRealPlaca = caso === 'afundamento' ? CASO_AFUNDAMENTO : CASO_KITCHEN
  const IMG = C.img
  const marcos0 = C.marcos
  const [passo, setPasso] = useState(0)
  const [tipo, setTipo] = useState<'convencional' | 'bloqueada'>('bloqueada')
  // abre sempre em Molde (contorno); Metal e Como no RX só se a pessoa escolher
  const [modo, setModo] = useState<ModoImplante>('molde')
  const [margem, setMargem] = useState(2)
  const [larguraMm, setLarguraMm] = useNumeroSessao(`${C.sessao}:largura-planalto`, 77)
  const [alturaPlaca, setAlturaPlaca] = useNumeroSessao(`${C.sessao}:altura-placa`, ALTURA_PLACA_PADRAO)
  const [comparar, setComparar] = useState(false)
  const ar = useArraste(marcos0, `${C.sessao}:marcos`)
  const { pl, pm, nivel, af, fl, fm } = ar.p

  const mmPx = escalaPlanalto(pm, pl, larguraMm)
  const afundamento = calcAfundamento(nivel, af, mmPx)
  const alargamento = calcAlargamento(pm, pl, fm, fl, mmPx)

  // placa moldada na cortical lateral; parafusos da cabeça paralelos à linha do planalto (medial ← lateral)
  const placa = montarPlacaAnatomica({
    cortical: C.corticalLateral, ladoDoOsso: pm, mmPx, topoY: pl.y + alturaPlaca / mmPx,
    direcaoCabeca: unit(sub(pm, pl)), bloqueada: tipo === 'bloqueada',
  })
  const { geos, alertas, bom } = parafusosDaPlaca(placa, { tipo, osso: C.osso, mmPx, margemMm: margem, alturaImg: IMG.altura })
  const comPlaca = passo >= 2
  const foraPlaca = anatomicaForaDoCampo(placa.contorno, mmPx, IMG.altura)
  const dados = dadosSchatzker({
    lateralidade: C.lateralidade, lateralidadeInferida: C.ladoInferido,
    // sem a placa na tela (passos 1 e 2), o PNG e o relatório não falam de trecho fora do campo
    foraDoCampoMm: comPlaca ? foraPlaca?.mm : null,
    tipo, larguraPlanaltoMm: larguraMm, mmPx, elevar: 1, afundamentoMm: afundamento, aberturaMm: 0, descidaMm: 0, margemMm: margem,
    parafusos: geos.map((x) => ({ id: x.s.id, tipo: x.s.tipo, diametroMm: x.s.diametroMm, comprimentoMm: x.s.comprimentoMm })),
    alertas: alertas.map((x) => ({ parafusoId: x.parafusoId, texto: x.texto })), materiais: bom,
    real: { alargamentoMm: alargamento, credito: C.credito.exportacao, links: { fonte: C.credito.url, licenca: C.credito.licenca, licencaUrl: C.credito.licencaUrl }, nome: C.nome, chave: C.id === 'real' ? undefined : `placa-e-parafusos-${C.chavePlano}` },
  })

  const k = 1.6 * (IMG.largura / 900)
  const podeComparar = !!C.imgPos && comparar && passo === 4
  const j = C.janela
  const viewBox = `${j.x} ${j.y} ${podeComparar ? 1680 : j.largura} ${IMG.altura - j.y}`
  const foraCampo = comPlaca ? foraPlaca : null
  const pz = usePinca(viewBox, ar.cancelar)
  const refRotulos = useRef<HTMLDivElement>(null)
  useRotulos(refRotulos)
  const medir = passo <= 1
  const lado = `${C.lateralidade.toLowerCase()} (${C.ladoNota})`
  return (
    <div className="modulo">
      <div className="visor-caso">
      <FaixaCaso real lado={C.lateralidade} ladoInferido={C.ladoInferido} mmPx={mmPx} comparar={podeComparar} foraDoCampoMm={foraCampo?.mm}
        credito={{ texto: C.credito.curto, url: C.credito.url }} />
      <nav className="passos-placa" aria-label="Passo a passo do planejamento">
        <ol>
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <button type="button" className={i === passo ? 'atual' : i < passo ? 'feito' : ''} aria-current={i === passo ? 'step' : undefined}
                aria-label={`Passo ${i + 1} de ${PASSOS.length}: ${p.titulo}`} onClick={() => setPasso(i)}>
                <b aria-hidden="true">{i < passo ? '✓' : i + 1}</b><span>{p.titulo}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="fazer"><small>Passo {passo + 1} de {PASSOS.length} · </small>{PASSOS[passo].fazer}</p>
        <div className="passos-nav">
          <button type="button" disabled={passo === 0} onClick={() => setPasso(passo - 1)}>← Voltar</button>
          <button type="button" className="proximo" disabled={passo === PASSOS.length - 1} onClick={() => setPasso(passo + 1)}>Próximo →</button>
        </div>
      </nav>
      <div className="vista-pinca" ref={refRotulos}>
      <svg ref={ar.svg} {...pz.props} role="img" aria-label={`Radiografia real do joelho em AP (${C.nome}), medidas e planejamento da placa lateral; dois dedos aproximam`}
        onPointerMove={(e) => { pz.props.onPointerMove(e); if (!pz.emPinca()) ar.mover(e) }} onPointerUp={(e) => { pz.props.onPointerUp(e); ar.soltar() }} onPointerCancel={(e) => { pz.props.onPointerCancel(e); ar.cancelar() }}>
        <defs><clipPath id={`sr-img-${C.id}`}><rect width={IMG.largura} height={IMG.altura} /></clipPath></defs>
        <image href={ativo(IMG.arquivo)} width={IMG.largura} height={IMG.altura} />
        {/* marcações didáticas aproximadas, lidas na imagem; com a placa na tela ficam discretas */}
        <g className={medir ? '' : 'marcas-discretas'}>
          <polygon className="anatomica" points={pts(C.areaAfundamento)} style={{ fill: 'rgba(214,168,60,.18)', stroke: 'var(--ouro)' }} />
          {C.traco && <polyline className="ref" points={pts(C.traco)} style={{ stroke: '#e5484d', fill: 'none', strokeWidth: 2 }} />}
          {medir && <polyline className="ref" points={pts(C.corticalLateral)} style={{ fill: 'none', strokeDasharray: '4 4', opacity: 0.7 }} />}
          {medir && <polyline className="ref" points={pts(C.corticalMedial)} style={{ fill: 'none', strokeDasharray: '4 4', opacity: 0.7 }} />}
          <line className="ref" x1={C.linhaArticular.a.x} y1={C.linhaArticular.a.y} x2={C.linhaArticular.b.x} y2={C.linhaArticular.b.y} />
          <line className="ref" x1={pm.x} y1={pm.y} x2={pl.x} y2={pl.y} style={{ stroke: 'var(--ouro)', strokeWidth: 1.5 }} />
          {medir && <line className="ref" x1={fm.x} y1={fm.y} x2={fl.x} y2={fl.y} style={{ stroke: '#6fb7ff', strokeWidth: 1.5 }} />}
          <line className="ref" x1={nivel.x} y1={nivel.y} x2={af.x} y2={af.y} style={{ stroke: '#e5484d', strokeWidth: 2 }} />
        </g>
        {comPlaca && (
          <g clipPath={`url(#sr-img-${C.id})`}>
            {geos.map(({ s, g }) => (
              <ParafusoSVG key={s.id} modo={modo} entrada={g.entrada} ponta={g.ponta} diametroMm={s.diametroMm} mmPorPx={mmPx}
                tipo={s.tipo === 'bloqueado' ? 'bloqueado' : s.tipo === 'esponjoso' ? 'esponjoso' : 'cortical'} roscaMm={s.tipo === 'esponjoso' ? 16 : undefined} />
            ))}
            <PlacaAnatomicaSVG placa={placa} mmPx={mmPx} modo={modo} parafusosNosFuros={new Set(geos.map((x) => x.s.id))} />
          </g>
        )}
        {/* legendas por cima da placa e dos parafusos */}
        {medir && <Rotulo ancora={C.rotulos.linha} dx={0} dy={0}>linha articular</Rotulo>}
        {medir && C.traco && C.rotulos.traco && <Rotulo ancora={C.rotulos.traco} dx={0} dy={0}>traço</Rotulo>}
        {medir && <Rotulo ancora={C.rotulos.afundamento} dx={0} dy={0}>afundamento</Rotulo>}
        {medir && <Rotulo ancora={vec((pm.x + pl.x) / 2 - 40, (pm.y + pl.y) / 2 + 22)} dx={0} dy={0}>planalto {f1(dist(pm, pl) * mmPx)} mm</Rotulo>}
        {medir && <Rotulo ancora={vec((fm.x + fl.x) / 2 - 40, fm.y - 8)} dx={0} dy={0}>côndilos {f1(dist(fm, fl) * mmPx)} mm</Rotulo>}
        {medir && <Rotulo ancora={vec(af.x + 10, af.y + 16)} dx={0} dy={0}>{f1(afundamento)} mm</Rotulo>}
        {passo === 3 && geos.map(({ s, g }) => (
          <Rotulo key={s.id} ancora={soma(g.ponta, esc(g.direcao, 10))} dx={0} dy={0} fim={g.direcao.x < 0}>{s.id} · {s.comprimentoMm} mm</Rotulo>
        ))}
        {medir && <>
          <Alca p={pm} k={k} cor="var(--ouro)" rotulo="medial" onDown={ar.pegar('pm')} nome={nomeMarco('pm')} aoTeclado={ar.teclar('pm')} />
          <Alca p={pl} k={k} cor="var(--ouro)" rotulo="lateral" onDown={ar.pegar('pl')} nome={nomeMarco('pl')} aoTeclado={ar.teclar('pl')} />
          <Alca p={nivel} k={k} cor="#e5484d" onDown={ar.pegar('nivel')} nome={nomeMarco('nivel')} aoTeclado={ar.teclar('nivel')} />
          <Alca p={af} k={k} cor="#e5484d" onDown={ar.pegar('af')} nome={nomeMarco('af')} aoTeclado={ar.teclar('af')} />
          <Alca p={fm} k={k} cor="#6fb7ff" onDown={ar.pegar('fm')} nome={nomeMarco('fm')} aoTeclado={ar.teclar('fm')} />
          <Alca p={fl} k={k} cor="#6fb7ff" onDown={ar.pegar('fl')} nome={nomeMarco('fl')} aoTeclado={ar.teclar('fl')} />
        </>}
        {foraCampo && (
          <g aria-hidden="true">
            <line className="limite-campo" x1={foraCampo.x0 - 6} y1={IMG.altura - 2} x2={foraCampo.x1 + 6} y2={IMG.altura - 2} />
            <path className="limite-campo" d={`M ${(foraCampo.x0 + foraCampo.x1) / 2 - 10} ${IMG.altura - 22} l 10 12 l 10 -12`} />
          </g>
        )}
        {foraCampo && <Rotulo ancora={vec((foraCampo.x0 + foraCampo.x1) / 2, IMG.altura - 24)} dx={-60} dy={-6}>placa segue {mmAproximado(foraCampo.mm)} fora do RX</Rotulo>}
        {podeComparar && C.imgPos && (
          <g transform={`translate(${DESLOC_POS} 0)`}>
            <image href={ativo(C.imgPos.arquivo)} width={C.imgPos.largura} height={C.imgPos.altura} />
          </g>
        )}
      </svg>
      <ControleZoom p={pz} />
      </div>
      <p className="credito-rx">Radiografia: {C.credito.autoria}, <a href={C.credito.url} target="_blank" rel="noreferrer">{C.credito.obra}</a>, licença <a href={C.credito.licencaUrl} target="_blank" rel="noreferrer">{C.credito.licenca}</a>. Placa e parafusos desenhados por cima (virtuais).</p>
      </div>
      <aside>
        <BarraExportar dados={dados} />
        <Painel titulo="Caso">
          <SeletorCasoSchatzker caso={caso} aoMudar={aoMudarCaso} lateralidade={lado} nome={C.nome} />
          <details className="sobre-caso"><summary>Sobre a imagem e o crédito</summary>
            <p className="nota">{C.descricao}</p>
            <p className="nota credito">Radiografia: {C.credito.autoria}. <a style={{ color: 'var(--ouro)' }} href={C.credito.url} target="_blank" rel="noreferrer">{C.credito.obra}</a>, <a style={{ color: 'var(--ouro)' }} href={C.credito.licencaUrl} target="_blank" rel="noreferrer">{C.credito.licenca}</a>.</p>
          </details>
        </Painel>
        {passo === 0 && (
          <Painel titulo="1 · Calibrar a imagem">
            <label className="campo">Largura do planalto <input type="number" min={55} max={100} step={1} value={larguraMm} onChange={(e) => setLarguraMm(Math.min(100, Math.max(55, +e.target.value || 77)))} /> mm</label>
            <Linha k="Escala estimada" v={`${mmPx.toFixed(3).replace('.', ',')} mm/px`} nota="pela largura do planalto; sem marcador de calibração" />
            <p className="nota">Sem um objeto de tamanho conhecido na radiografia, a escala é uma estimativa: todos os milímetros do módulo são aproximados.</p>
          </Painel>
        )}
        {passo === 1 && (
          <Painel titulo="2 · Medir no pré-operatório">
            <Linha k="Afundamento articular" v={`${f1(afundamento)} mm`} nota="entre os dois pontos vermelhos: nível íntegro e superfície afundada" />
            <Linha k="Alargamento do planalto" v={`${f1(alargamento)} mm`} nota="planalto (dourado) menos côndilos femorais (azul); atenção a partir de 5 mm" />
            <p className="nota">Afundamento maior que 2 a 3 mm e alargamento maior que 5 mm costumam pesar a favor da cirurgia. A radiografia só mostra o plano frontal: profundidade e rotação do fragmento pedem tomografia.</p>
          </Painel>
        )}
        {passo === 2 && (
          <Painel titulo="3 · Placa lateral anatômica">
            <div className="seg" role="group" aria-label="Tipo de placa">
              <button className={tipo === 'convencional' ? 'on' : ''} aria-pressed={tipo === 'convencional'} onClick={() => setTipo('convencional')}>Convencional (suporte)</button>
              <button className={tipo === 'bloqueada' ? 'on' : ''} aria-pressed={tipo === 'bloqueada'} onClick={() => setTipo('bloqueada')}>Bloqueada</button>
            </div>
            <div className="seg" role="group" aria-label="Aparência dos implantes">
              {(['molde', 'metal', 'radiografico'] as const).map(m => <button key={m} aria-pressed={modo === m}
                className={modo === m ? 'on' : ''} onClick={() => setModo(m)}
                title={m === 'molde' ? 'Contorno fino, como a transparência do fabricante sobre a radiografia' : m === 'metal' ? 'Implante com volume e brilho' : 'Branco, como o implante aparece na radiografia pós-operatória'}>{m === 'molde' ? 'Molde' : m === 'metal' ? 'Metal' : 'Como no RX'}</button>)}
            </div>
            <label className="campo">Topo da placa abaixo do planalto lateral <input type="number" min={4} max={20} step={1} value={alturaPlaca} onChange={(e) => setAlturaPlaca(Math.min(20, Math.max(4, +e.target.value || ALTURA_PLACA_PADRAO)))} /> mm</label>
            <p className="nota">A forma acompanha a cortical lateral lida na imagem: cabeça alargada sobre a metáfise, com quatro orifícios em zigue-zague para os parafusos logo abaixo da superfície articular (em "jangada"), e corpo estreito com orifícios a cada 13 mm. {tipo === 'bloqueada' ? 'Na bloqueada, os orifícios têm rosca e a cabeça do parafuso trava na placa (ângulo fixo); os do corpo são combinados (rosca ou compressão).' : 'Na convencional, os parafusos apertam a placa contra o osso; os da cabeça são esponjosos.'}</p>
            <p className="nota">Implante genérico educacional, sem marca nem catálogo: não corresponde a nenhum produto. O valor inicial da altura (9 mm) é só o ponto de partida do desenho.</p>
          </Painel>
        )}
        {passo === 3 && (
          <Painel titulo="4 · Parafusos e materiais">
            <label className="campo">Margem após a cortical <input type="number" step={0.5} value={margem} onChange={(e) => setMargem(+e.target.value)} /> mm</label>
            <table className="tabela-parafusos">
              <thead><tr><th scope="col">Furo</th><th scope="col">Parafuso</th><th scope="col">Medido</th><th scope="col">Escolhido</th></tr></thead>
              <tbody>{geos.map((x) => (
                <tr key={x.s.id}><th scope="row">{x.s.id}</th><td>{x.s.tipo} {x.s.diametroMm.toFixed(1).replace('.', ',')}</td>
                  <td>{x.medidoMm === null ? '—' : `${Math.round(x.medidoMm)} mm`}</td><td><b>{x.s.comprimentoMm} mm</b></td></tr>
              ))}</tbody>
            </table>
            <p className="nota">C1 a C4: cabeça (paralelos à linha do planalto; medida até a cortical oposta menos 5 mm e a margem, mínimo 30 mm). D…: corpo (perpendiculares à placa; medida mais a margem). Só entram os orifícios dentro da radiografia.</p>
            {alertas.map((x, i) => <p key={i} className="aviso">{x.parafusoId}: {x.texto}</p>)}
            <h3>Lista de materiais</h3>
            <ul className="bom">{bom.map((b) => <li key={b.descricao}><span>{b.quantidade}×</span> {b.descricao}</li>)}</ul>
            <p className="nota">Comprimentos medidos nesta projeção, com a escala estimada. Implantes genéricos educacionais.</p>
          </Painel>
        )}
        {passo === 4 && (
          <Painel titulo="5 · Conferir e exportar">
            {C.imgPos ? (
              <>
                <button className={comparar ? 'on' : ''} aria-pressed={comparar} onClick={() => setComparar(!comparar)}>
                  {comparar ? 'Ocultar o pós-operatório real' : 'Comparar com o pós-operatório real'}
                </button>
                <p className="nota">Mostra o pós-operatório real do mesmo joelho ao lado do seu plano. O plano é didático: a fixação real usa outro implante e outra estratégia, e não deve ser copiada.</p>
              </>
            ) : <p className="nota">A fonte deste caso não publica o pós-operatório: não há com o que comparar.</p>}
            <p className="nota">Use Exportar PNG ou Relatório no alto do painel. O crédito da radiografia vai junto.</p>
          </Painel>
        )}
        <BarraPlano chaveSessao={`${C.sessao}:marcos`} esperado={{ modulo: 'placa', nomeModulo: 'Placa e parafusos', caso: C.chavePlano, nomeCaso: C.id === 'real' ? 'caso real' : `caso real: ${C.nome}`, lado: C.lateralidade === 'Esquerdo' ? 'E' : 'D', marcos: Object.keys(marcos0), numeros: { larguraPlanalto: [40, 120], margem: [0, 10] }, opcoes: { placa: ['convencional', 'bloqueada'], implante: ['molde', 'metal', 'radiografico'] }, imagem: { largura: IMG.largura, altura: IMG.altura }, segmentos: [['pl', 'pm'], ['fl', 'fm']] }}
          valores={() => ({ marcos: ar.p, numeros: { larguraPlanalto: larguraMm, margem }, opcoes: { placa: tipo, implante: modo } })}
          padrao={{ marcos: marcos0, numeros: { larguraPlanalto: 77, margem: 2 }, opcoes: { placa: 'bloqueada', implante: 'molde' } }}
          marcos={ar} aplicarValores={(p) => { setLarguraMm(p.numeros.larguraPlanalto); setMargem(p.numeros.margem); setTipo(p.opcoes.placa as 'convencional' | 'bloqueada'); setModo(p.opcoes.implante as ModoImplante) }} />
        <BarraDesfazer a={ar} />
        <LegendasDaImagem />
      </aside>
    </div>
  )
}

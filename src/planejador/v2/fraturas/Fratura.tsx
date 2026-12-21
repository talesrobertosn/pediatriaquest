import { checklistFratura } from '../checklist/fratura'
import { EntradaReducao } from '../reducao/Entrada'
import { linhasReferencia } from '../linhasReferencia'
import { useCalibrarImagem, type ReferenciaImagem } from '../calibrarImagem'
import { EvidenciaTornozelo } from './EvidenciaTornozelo'
/**
 * Fraturas guiadas por marcos (rádio distal, tornozelo, transtrocantérica, colo do fêmur) na tela única da v2.
 * Só interface: as medidas vêm do núcleo do PC (nucleo/radioDistal, tornozelo, femurProximal, coloFemur), sem
 * recalcular nada aqui. Valores de referência só onde o núcleo traz fonte, sempre com o selo "conferir".
 * Classificações aparecem como AJUDA visual (critérios); quem escolhe é a pessoa.
 */
import { SEM_REFERENCIA } from '../laudo/referencias'
import { SegP } from './SegPergunta'
import { contribuicoesPorMarco, diferencasMedidas, distanciasAoGabarito } from '../ensino/porMarco'
import { BotaoProva, fraseProva, resumoProva, LegendaGabarito, PontoGabarito, posto, ResultadoProva, useProva } from '../ensino/Prova'
import { usePontosVoltar } from '../voltarMarcacao'
import { avisoErro, cartaoErro, incertezaDuasPontas } from '../calibracao'
import { EscalaTamanhoCtx } from '../ExplicaTamanho'
import { escalaTamanhoFratura } from '../ensino/explicaTamanhos'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { escalarPontos, lerRadiografia, type RxPropria } from '../arquivo'
import { AvisoMarcar, OPACIDADE_SUGESTAO, RESUMO_MARCAR, semMarcos } from '../sugestao'
import { baixarPdfEmEscala, exportarPng, type FormatoLaudo, exportarRelatorio, montarImagem, textoDe } from '../exportar'
import { bloqueioMoldeFratura, ImprimirEscala, useAmpliacao } from '../escala'
import { cruz, dist, esc, soma, sub, vec, type Vec } from '../../nucleo/geometria'
import { useArraste, useNumeroSessao } from '../../modulos/ui'
import { PREFIXO, useEstadoSessao } from '../salvos'
import { IMPL_TZ_PLANO, TZ_CORTICAIS, TZ_ROT_CORTICAIS } from './tornozeloPlano'
import { IMPL_RD, LINHA_PENDENTE, limiteVolarConfirmado, RD_CORTICAIS, RD_ETAPA_CORTICAIS, RD_ROT_CORTICAIS } from './radioVolar'
import { EXEMPLO_RD, EXEMPLO_REAL_RD, ETAPAS_RD, INICIAL_RD, ROT_RD } from '../../modulos/ModuloRadioDistal'
import { ConfiabilidadeRD } from './ConfiabilidadeRD'
import { GOTA_TOLERANCIA_GRAUS, REFERENCIAS_RADIO_DISTAL, alturaRadial, anguloGotaLagrima, degrauEGapRadioDistal, gotaLagrimaForaDoNormal, distanciaAP, inclinacaoRadial, tiltVolar, varianciaUlnar, type Eixo } from '../../nucleo/radioDistal'
import { EXEMPLO_TZ, EXEMPLO_REAL_TZ, ETAPAS_TZ, INICIAL_TZ } from '../../modulos/ModuloTornozelo'
import { EXEMPLO_TT, EXEMPLO_REAL_TT, ETAPAS_TT, INICIAL_TT } from '../../modulos/ModuloTranstrocanterica'
import {
  anguloTalocrural, distanciaParalelaMm, espacoClaroMedialMm, espacoClaroSuperiorMm, espacoClaroTibiofibularMm, inclinacaoTalar,
  REFERENCIAS_TORNOZELO, sobreposicaoPctFibula, sobreposicaoTibiofibularMm, varianciaFibularMm, type Plafond,
} from '../../nucleo/tornozelo'
import {
  anguloColoDiafise, anguloParafusoDiafise, comprimentoMm, deslocamentoEntrada, distanciaPontaApice, espessuraParedeLateral, razaoParker, REFERENCIAS_FEMUR_PROXIMAL,
} from '../../nucleo/femurProximal'
import { EvidenciaColo } from './EvidenciaColo'
import { anguloPauwels, avaliarCanulados, entradaTrocanterMenorTexto, grupoPauwels, MONTAGEM_CANULADOS, tiltPosteriorPalm } from '../../nucleo/coloFemur'
import { ativo } from '../../ativos'
import { Cartoes, Dock, Instrucao, Passo, Seg, Tela, proximoVisivel, useFeitos, useModo, type Ferramenta, type Medida } from '../Tela'
import { ConsultaSuprimed } from './ConsultaSuprimed'
import { EscalaExemploCtx, Etiqueta, Fantasma, Marco, Molde, MOLDE, Traco, VisorSvg, caminhoCirculo, useFantasma, type Regiao } from '../VisorSvg'
import { AVISO_ESCALA_EXEMPLO, aproximarMm } from '../escalaExemplo'
import { CenaAlinhar, PainelAlinhar, PosAlinhado, useAlinhamento, type PosAlinhavel } from '../alinhar'
import { chaveLinkPropria, deFracao, emFracao, incidenciaAoReabrir, planoCompativel, postosDoLink } from '../link'
import { Icone } from '../icones'
import { aj, RotAjuda, type ItemAjuda } from '../ajuda'
import { COR, f1, fs } from '../joelho/comum'
import { Parafuso } from '../moldes/implantes'
import { valoresDiafise } from '../laudo/criteriosDiafise'
import { anguloNoCatalogo, angulosDoImplante } from '../../nucleo/autoImplante'
import { comprimentoComercial, ROTULO_COMERCIAL } from '../../nucleo/comercial'
import { CFG_R10, TITULO_R10 } from './diafiseUmero'
import { CFG_R12B, TITULO_R12B } from './r12b'
import { CFG_MAO, TITULO_MAO } from './mao'
import { CFG_CORA, TITULO_CORA } from './cora'
import { CFG_R14, TITULO_R14 } from './r14'
import { CFG_PE, TITULO_PE } from './pe'
import { CFG_QUADRIL_INFANTIL, TITULO_QUADRIL_INFANTIL, configurarInfantil, VISTAS_EPIFISE } from './quadrilInfantil'
import { CFG_R19, TITULO_R19 } from './r19'
import { CFG_R20, TITULO_R20 } from './r20'
import { anguloDiafiseHoje, cefalicoNoLadoSao, desvioDiafiseMm, espelharNoReduzido, ladoBomNaImagem, medirFemurSao, type MarcosFemurSao } from '../../nucleo/ladoBom'
import { marcosLadoSaoTT } from '../../nucleo/autoImplante'
import { bordaAoCalcarMm, escalaPelaCabeca, girarEm, planejarColoFemur, planejarTranstrocanterica, CABECA_SUPOSTA_MM, type MarcosColoFemur, type MarcosTranstrocanterica } from '../../nucleo/autoImplante'
import { AVISO_AUTO, PainelPlanejar, PorQue, useEstadoPlano, type PlanoTela } from '../planejarSozinho'
import { assinaturaPlano, previaVale } from '../previaPlano'
import type { Escolha } from '../../nucleo/autoImplante'
import { CATALOGO_TT } from '../../nucleo/autoImplante'
import { CondutaRadioDistal } from './CondutaRadioDistal'
import { dadosDiscussaoRD, medidasParciaisRD } from './medidasParciaisRD'
import { faltaIncidencia, incluiVista, opcoesDasEtapas, variasVistas, vistaDaRede } from '../motor/incidencias'
import { lerPunho, type RxPunho, type ParPunho } from './lerPunho'
import { destinoDoPonto, metadesPunho, naVista, VistasPunho } from './VistasPunho'
import { ROTULOS, prepararEnvioRx, segundaDoPunho, type Incidencia } from '../catalogo/entrega'
import { useMedirSozinho } from '../motor/MedirSozinho'
import { useRede } from '../motor/useRede'
import { descritoresDeConfigs, type AtlasDescritor } from '../motor/atlasCasos'
import { CaixaCriterios, Laudo, linhasDoLaudo, medidasEmTexto, temLaudo, textoDoLaudo } from '../laudo/Laudo'
import { SugestoesTamanho } from './SugestoesTamanho'
import { comReferenciaTT, exportarComparacao } from '../laudo/referenciaComparacao'
import { textoProntuarioGenerico } from '../laudo/prontuario'
import { criteriosDoHalux } from '../laudo/criteriosHalux'
import { avaliarCriterios, criteriosDe, linhaProntuarioCriterios } from '../laudo/criterios'
import { GuiaMarcar, useTutorial } from '../tutorial/Tutorial'
import { FiguraPerfilRD } from '../tutorial/figuraPerfilRD'
import { AnelAlvo, cap, corEtapa, etapaDaLinha, etapaDoMarco, LegendaCores, marcosDesenhados, OrdemPontos, RotulosMarcar } from './coresMarcar'
import { aceitarSugestoes, etapaSeguinte, etapaSugerida, idsAltas, pontoDoToque, pontoParaAceitar, posicoesExibidas, semPosicaoDoExemplo, type Sugestoes } from './alvoSugestao'
import { RADIOGRAFIA } from '../catalogo/radiografia'
import { composta } from '../catalogo/entrega'
import { useMiraManual } from './MiraManual'
import './marcacao.css'
import { AvisoToque, PainelAlvo, seloDoNivel, useEnterAceita } from './PainelAlvo'
import { fonteDeConfig } from '../tutorial/fontes'
import { fraseEspecifica } from '../tutorial/frases'
import { CenaPosTT, URL_POS_AP, URL_PRE_AP, URL_PRE_QD } from './ttSuprimedCena'
import { PRE_MARCOS, TTS_POS, TTS_PRE, compararTT, escalaDoPre, estimativasEscalaPos, medirPos, sugestaoAO, type PlanoNumeros } from './ttSuprimed'
import type { ModoPos } from '../atq/comparar'
import { CatalogoTT } from './CatalogoTT'
import { avisoTT, modeloTT, padraoTT, trocarModeloTT } from '../../nucleo/implantes/catalogo/transtrocanterica'
import { AVISO_MOLDE, cefalicoPassaNaHaste, DIM, geoBloqueio, geoCefalico, geoFemur, geoHaste, hasteDe, MoldeDhs, MoldeHaste } from './moldes'

/** `explica`: termos da etapa explicados na hora, uma frase cada (aparecem sob a instrução do Marcar) */
export interface Etapa { titulo: string; acao: string; marcos: string[]; vista?: string; lado?: string; explica?: string[] }
export type Opcoes = Record<string, number>
export interface Implante {
  /** pontos do molde (arrastáveis no passo Implante) */
  inicial: Record<string, Vec>
  marcos: string[]
  opcoes: Opcoes
  controles: (o: Opcoes, set: (o: Opcoes) => void, p: Record<string, Vec>, mmPx: number) => ReactNode
  desenho: (p: Record<string, Vec>, mmPx: number, k: number, o: Opcoes) => ReactNode
  /** desenhado logo acima das radiografias (`img`), antes das linhas: a prévia que gira um fragmento (CORA) */
  fundo?: (p: Record<string, Vec>, o: Opcoes, img: ReactNode, largura: number, altura: number) => ReactNode
  medidas: (p: Record<string, Vec>, mmPx: number, o: Opcoes) => Medida[]
  aviso?: (p: Record<string, Vec>, mmPx: number, o: Opcoes) => string | null
  /** pontos do molde que somem com a opção escolhida (ex.: a entrada da haste no DHS) */
  ocultos?: (o: Opcoes) => string[]
  foco?: Regiao
  /** UMA frase curta; com opções de implante diferentes, a frase da opção escolhida */
  frase: string | ((o: Opcoes) => string)
  /** o tamanho anterior e o próximo do molde (ex.: um furo a menos e um a mais), desenhados como fantasma */
  vizinhos?: (o: Opcoes) => Opcoes[]
  /**
   * "Planejar sozinho": dados os marcos (automáticos ou à mão), propõe os pontos e as opções do molde, com o porquê.
   * null se faltam marcos. Docs: docs/planejador/PLANEJAR-SOZINHO.md.
   */
  planejar?: (p: Record<string, Vec>, mmPx: number, o: Opcoes, ctx: CtxPlano) => PlanoTela | null
  /** escolhas que só valem para o plano automático (ex.: centro-centro ou centro-baixo) */
  planejarControles?: (o: Opcoes, set: (o: Opcoes) => void) => ReactNode
  /** região da vista quando o molde foi feito no lado são (opção `ladoBom`): os dois lados */
  focoLadoBom?: Regiao
}
/** contexto do plano automático: classificações marcadas, de onde veio a escala e o tamanho da imagem (lado bom cortado) */
export interface CtxPlano { escolha: Record<string, string>; medido: boolean; propria: boolean; largura?: number; altura?: number; /** a pessoa disse que a imagem tem o outro lado (marcos "C") */ outro?: boolean }
/** marcos do outro lado (lado bom) no quadril */
const CHAVES_SAO = ['cabecaCA', 'cabecaCB', 'coloCA', 'coloCB', 'diafCA', 'diafCB'] as const
const estadoSao = (p: Record<string, Vec>, ctx: CtxPlano) => ladoBomNaImagem(CHAVES_SAO.map((k) => p[k]), ctx.largura, ctx.altura)
/** o molde no lado são (cabeça e elemento cefálico, em âmbar), quando o plano foi feito do lado bom */
/** os marcos do molde no lado são da transtrocantérica, com os pontos do plano de lá (pontaC, entradaC, cortLatC) */
function pSaoTT(p: Record<string, Vec>): Record<string, Vec> | null {
  if (!p.pontaC || !p.cortLatC || CHAVES_SAO.some((c) => !p[c])) return null
  return { cabecaA: p.cabecaCA, cabecaB: p.cabecaCB, coloA: p.coloCA, coloB: p.coloCB, diafA: p.diafCA, diafB: p.diafCB, cortLat: p.cortLatC, ponta: p.pontaC, entrada: p.entradaC ?? p.pontaC,
    ...(p.bloqLatC && p.bloqMedC ? { bloqLat: p.bloqLatC, bloqMed: p.bloqMedC } : {}) }
}
/** Os tamanhos do plano no lado são, escritos no desenho e no painel: haste, elemento cefálico, bloqueio, ponta-ápice. */
export function tamanhosSaoTT(p0: Record<string, Vec>, mmPx: number, o: Opcoes) {
  const q = pSaoTT(p0)
  if (!q || !Number.isFinite(mmPx)) return null
  const H = hasteDe(o), f = geoFemur(q), cef = geoCefalico(q, f, anguloTTde(o)), h = geoHaste(q, f, mmPx, H)
  const largBloq = q.bloqLat && q.bloqMed ? Math.abs(cruz(f.d, sub(q.bloqLat, q.bloqMed))) * mmPx : undefined
  const bl = geoBloqueio(q, f, mmPx, largBloq, H)
  const cefMedido = cef.lateral ? comprimentoMm(cef.lateral, q.ponta, mmPx) : NaN
  // como o planejador do lado são: comprimento comercial (cefálico de 5 em 5, AB-07) e −5 só com encurtamento esperado
  // (o.compressao, do Planejar sozinho; Campbell 15, p. 2668; AB-14)
  const cefArred = comprimentoComercial(cefMedido, 'cefalico', 'perto'), cefMm = o.cefalicoMm || (o.tipo === 0 ? cefArred - (o.compressao ? 5 : 0) : NaN)
  return { q, f, cef, h, bl, largBloq, cefMedido, cefArred, cefMm, pontaApice: comprimentoMm(q.ponta, cef.apice, mmPx), ccd: anguloColoDiafise(f.centro, f.meioColo, q.diafA, q.diafB) }
}
/** o molde inteiro da transtrocantérica no LADO SÃO (haste ou DHS, elemento cefálico, bloqueio) */
function MoldeSaoTT({ p, mmPx, k, o }: { p: Record<string, Vec>; mmPx: number; k: number; o: Opcoes }) {
  const q = pSaoTT(p)
  if (!q) return null
  const f = geoFemur(q), cef = geoCefalico(q, f, anguloTTde(o)), t = tamanhosSaoTT(p, mmPx, o)
  // rótulos dos tamanhos do lado MEDIAL da haste (o lateral costuma estar na borda da imagem)
  const modelo = modeloTT(o.modeloTT)
  const ladoMed = -(Math.sign(q.cortLat.x - q.diafA.x) || -1), fim = ladoMed < 0
  const mx = (x: number, folga: number) => x + ladoMed * folga
  return <>
    <Molde d={caminhoCirculo(f.centro, f.raio)} k={k} cor={MOLDE.ambar} larg={1.4} veu={0} tracejado />
    {o.tipo === 0 ? <MoldeHaste o={o} p={q} g={f} mmPx={mmPx} k={k} cef={cef} folgaMm={o.folgaSao} bloqueioLarguraMm={t?.largBloq} H={hasteDe(o)} /> : <MoldeDhs o={o} p={q} g={f} mmPx={mmPx} k={k} cef={cef} furos={o.furos} />}
    <Etiqueta referencia={null} p={vec(f.centro.x - 44 * k, f.centro.y - f.raio - 12 * k)} k={k} cor={MOLDE.ambar}>molde do lado são</Etiqueta>
    {t && o.tipo === 0 && <g style={{ pointerEvents: 'none' }}>
      {/* elemento cefálico: acima da cabeça, à direita do rótulo do molde */}
      <Etiqueta referencia={modelo && o.cefalicoMm ? ['transtrocanterica', modelo.tipo === 0 ? 'hpf2-cefalico' : 'dhs-cefalico'] : 'sem'} p={vec(f.centro.x + f.raio + 10 * k, f.centro.y - 8 * k)} k={k} cor={MOLDE.ambar}>{o.modeloTT && !o.cefalicoMm ? `AP ${f1(t.cefMedido)} mm` : `Cefálico ${t.cefMm} mm`}</Etiqueta>
      <Etiqueta referencia={o.modeloTT && !o.cefalicoMm ? null : 'sem'} p={vec(f.centro.x + f.raio + 10 * k, f.centro.y + 10 * k)} k={k}>{o.modeloTT && !o.cefalicoMm ? 'conferir no perfil' : o.cefalicoMm ? `medido ${f1(t.cefMedido)} na AP · ${o.modeloTT ? "manual" : "tamanho do caso"}` : <>medido {f1(t.cefMedido)} → {t.cefArred}{o.compressao ? ' − 5 (encurtamento esperado)' : ''}</>}</Etiqueta>
      <Etiqueta referencia="sem" p={vec(f.centro.x + f.raio + 10 * k, f.centro.y + 28 * k)} k={k}>ponta {f1(t.pontaApice)} mm do ápice</Etiqueta>
      {/* haste: ao lado do segmento distal; com pouco espaço na tela (celular), só as linhas principais */}
      {(() => { const curto = (t.bl.b.y - t.h.curva.y) / k < 150; return <>
        <Etiqueta referencia={modelo?.tipo === 0 ? ['transtrocanterica', 'hpf2'] : 'sem'} p={vec(mx(t.h.curva.x, 12 / mmPx + 14 * k), t.h.curva.y + (curto ? 0 : 40) * k)} k={k} cor={MOLDE.ciano} fim={fim}>Haste {hasteDe(o).curtaMm} mm · {o.angulo}°{curto ? ` · Ø ${fs(hasteDe(o).distMm, 0)}` : ''}</Etiqueta>
        {!curto && <Etiqueta referencia={modelo?.tipo === 0 ? ['transtrocanterica', 'hpf2'] : 'sem'} p={vec(mx(t.h.curva.x, 12 / mmPx + 14 * k), t.h.curva.y + 58 * k)} k={k} fim={fim}>{!o.modeloTT && `Ø ${fs(hasteDe(o).proxMm, 1)} prox. · `}Ø {fs(hasteDe(o).distMm, 0)} distal</Etiqueta>}
        {/* bloqueio: acima do parafuso distal, longe do crédito da imagem */}
        <Etiqueta referencia={modelo?.tipo === 0 ? ['transtrocanterica', 'hpf2-bloqueio'] : 'sem'} p={vec(mx(t.bl.b.x, 12 * k), t.bl.b.y - (curto ? 16 : 34) * k)} k={k} cor={MOLDE.ambar} fim={fim}>{o.modeloTT ? 'Bloqueio Ø 4,5 · conferir' : `Bloqueio ${t.bl.comprimentoMm} mm · Ø 5`}</Etiqueta>
        {!curto && <Etiqueta referencia="sem" p={vec(mx(t.bl.b.x, 12 * k), t.bl.b.y - 16 * k)} k={k} fim={fim}>{t.bl.medido ? `diáfise ${f1(t.largBloq ?? NaN)} mm no furo` : 'diáfise típica: confira'}</Etiqueta>}
      </> })()}
    </g>}
  </>
}
function MoldeLadoSao({ p, mmPx, k, angulo, cef }: { p: Record<string, Vec>; mmPx: number; k: number; angulo?: number; cef?: boolean }) {
  if (CHAVES_SAO.some((c) => !p[c]) || !Number.isFinite(mmPx)) return null
  const s = medirFemurSao(p as unknown as MarcosFemurSao, mmPx)
  const latMm = p.cortLat ? Math.abs((p.diafB.x - p.diafA.x) * (p.cortLat.y - p.diafA.y) - (p.diafB.y - p.diafA.y) * (p.cortLat.x - p.diafA.x)) / dist(p.diafA, p.diafB) * mmPx : NaN
  const c = cef && angulo && Number.isFinite(latMm) ? cefalicoNoLadoSao(s, { a: p.diafCA, b: p.diafCB }, angulo, latMm, CATALOGO_TT.pontaApiceMm, mmPx) : null
  return <g style={{ pointerEvents: 'none' }}>
    <Molde d={caminhoCirculo(s.centro, s.raio)} k={k} cor={MOLDE.ambar} larg={1.4} veu={0} tracejado />
    {c?.lateral && <Parafuso a={c.lateral} b={c.ponta} diamMm={CATALOGO_TT.diamCefalicoMm} mmPx={mmPx} k={k} tipo="cefalico" cor={MOLDE.ambar} />}
    <Etiqueta referencia={null} p={vec(s.centro.x - 40 * k, s.centro.y - s.raio - 10 * k)} k={k} cor={MOLDE.ambar}>molde no lado são</Etiqueta>
  </g>
}
/** escala para o plano numa radiografia própria sem calibração: estimada pela cabeça, sempre rotulada */
export function escalaDoPlano(p: Record<string, Vec>, mmPx: number, ctx: CtxPlano): { mm: number; rotulo?: string } {
  if (ctx.medido) return { mm: mmPx }
  if (ctx.propria && p.cabecaA && p.cabecaB) {
    const e = escalaPelaCabeca(p.cabecaA, p.cabecaB)
    if (Number.isFinite(e)) return { mm: e, rotulo: `Escala estimada pela cabeça (${CABECA_SUPOSTA_MM} mm suposto, sem fonte): tamanhos aproximados. Calibre para medir.` }
  }
  return { mm: mmPx, rotulo: 'Escala de exemplo, não medida: tamanhos ilustrativos.' }
}
export interface Classificacao { nome: string; ajuda?: ItemAjuda; pergunta: string; opcoes: { v: string; criterio: string }[] }
export interface Config {
  rota: string
  /** troca rótulos e etapas conforme a via de entrada da haste (opção `via`); sem ela, nada muda */
  adaptarVia?: (c: Config, via: number) => Config
  imagens: { url: string; x: number; w: number; h: number }[]
  largura: number
  altura: number
  inicial: Record<string, Vec>
  etapas: Etapa[]
  credito: string
  /** pares de marcos ligados por linha, com a cor */
  linhas: [string, string, string][]
  /** `medido`: a pessoa digitou a medida real (sem ela, com `escalaParafuso`, as distâncias saem em diâmetros do parafuso) */
  medidas: (p: Record<string, Vec>, mmPx: number, medido: boolean, o: Opcoes) => Medida[]
  /** Se só há sugestão ou aviso, aguarde a medida confirmada antes de liberar o laudo e o prontuário. */
  laudoPendente?: (medidas: Medida[]) => boolean
  /** desenho extra das medidas (linhas de construção), sobre a radiografia */
  extras?: (p: Record<string, Vec>, mmPx: number, k: number, passo: 'marcar' | 'implante' | 'conferir', etapa: string, medido: boolean, o: Opcoes) => ReactNode
  /** escolhas da pessoa que valem desde o passo Marcar (ex.: de que lado da imagem fica o lateral) */
  opcoes?: Opcoes
  /** controles dessas escolhas, no painel do passo Marcar e do Conferir */
  controlesMarcar?: (o: Opcoes, set: (o: Opcoes) => void, propria: boolean) => ReactNode
  foco?: (e: Etapa) => Regiao | undefined
  panoramica?: (p: Record<string, Vec>, e: Etapa) => { joelho: Regiao; medida: Regiao }
  curto: (etapa: string) => string
  /**
   * Rótulo da linha de uma etapa no Marcar (no lugar do nome curto): o texto, o número medido com o normal (só com a
   * etapa feita) e onde escrever, fora do osso, com um traço até a ponta da linha. Só exibição.
   */
  rotuloLinha?: (titulo: string, p: Record<string, Vec>, mmPx: number) => { texto: string; sub?: string[]; ancora?: (k: number) => { p: Vec; fim: boolean; alvo?: Vec } } | undefined
  /** esquema maior na dica da barra de marcos, para a etapa de nome `titulo` (num: número do ponto na radiografia) */
  figuraDica?: (titulo: string, num: (marco: string) => number | undefined) => ReactNode
  /** a radiografia não tem esfera nem régua: a escala é estimada e nada de régua é desenhado até a pessoa calibrar */
  escalaDicom?: number
  semMarcador?: string
  /** marcas fixas de orientação sobre a imagem (ex.: dorsal e volar no perfil) */
  orientacao?: { p: Vec; texto: string; fim?: boolean }[]
  /** a mesma orientação como selo fixo do visor, nas etapas daquela vista */
  seloOrientacao?: { vista: string; texto: string }
  /** imagem com duas incidências lado a lado (rádio distal: PA e perfil): o nome de cada metade sobre ela e a moldura na metade do passo atual (UX2-23); `id` é o `vista` da etapa */
  metades?: { id: string; rotulo: string; x: number; w: number }[]
  implante?: Implante
  classificacoes?: Classificacao[]
  /** não há radiografia real no app para este módulo: abre vazio, esperando a do usuário */
  semImagem?: { titulo: string; texto: string; frase?: string }
  rotulos?: Record<string, string>
  /** crédito completo (título da fonte, autor, licença e endereço) para o PNG e o relatório */
  creditoLongo?: string
  /**
   * Escala pelo parafuso real (pós-operatório): calA e calB são as bordas do parafuso. Sem o diâmetro digitado, nada
   * de milímetro suposto: as distâncias saem em diâmetros do parafuso (a razão corrige a ampliação de cada incidência).
   */
  escalaParafuso?: { frase: string; nota: string; /** o implante da escala, quando não é parafuso (ex.: 'fio') */ nome?: string }
  /** o outro caso do mesmo módulo para comparar (pré-operatório ⇄ pós-operatório real) */
  comparar?: { href: string; rot: string }
  /** motor próprio do "Medir sozinho" ('halux': pé AP, eixos pelas corticais, sem casos modelo) */
  motorMedir?: 'halux'
  /** pares de marcos que formam eixos: a prévia do "Medir sozinho" desenha o traço entre eles */
  paresMedir?: [string, string][]
  /** na radiografia da pessoa, a medida (pelo id da ajuda) aparece assim que os marcos dela estiverem confirmados */
  parciais?: Record<string, string[]>
  /**
   * pós-operatório real do MESMO paciente: entra na cortina do Conferir (plano × pós real), alinhado ao pré pelos
   * dois pares anatômicos de `alinhar` (a pessoa ajusta no modo Alinhar)
   */
  posReal?: PosAlinhavel
  /** região do passo Conferir ('tudo' = a imagem inteira, as duas incidências); sem ela, a caixa dos marcos */
  focoConferir?: Regiao | 'tudo'
  /** a imagem traz uma régua (ex.: a escala do visualizador): calA e calB nas pontas dela; mm = o tamanho escrito nela */
  regua?: { frase: string; rot: string; nota: string; mm: number; /** a medida já vem calibrada (transferida de outra radiografia): o caso abre em milímetros, sem o aviso de escala de exemplo */ pronta?: boolean }
  /** modo em que o caso abre, quando não é o de só medir (o plano feito já aparece) */
  modoPadrao?: 'medir' | 'planejar'
  /** versão dos pontos guardados na sessão (troca quando o caso muda de imagem) */
  versao?: string
  /** nome do passo do implante quando não é implante (ex.: 'Osteotomia' no CORA) */
  rotImplante?: string
  /** aviso do passo do implante no lugar do aviso de molde genérico */
  avisoImplante?: string
  /** pós-operatório real: o plano automático (ideal pela regra com fonte) desenhado por cima, para comparar */
  compararAuto?: (p: Record<string, Vec>, mmPx: number, medido: boolean) => { desenho: (k: number) => ReactNode; itens: Medida[]; escolhas: Escolha[] } | null
  /**
   * Outro lado (lado bom, Tales 14/12/2026): marcos do osso que têm par no outro lado (chave + 'C'). Com "Outro lado na
   * imagem: Sim" no Marcar, aparece a etapa "Outro lado" e o planejar sozinho faz o molde nele.
   */
  outroLado?: { chaves: string[]; acao: string }
}

const g = (v: number) => (Number.isFinite(v) ? `${f1(v)}` : '—')
const sinal = (v: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f1(v)}` : '—')
const CINZA = '#b9c3c8'
const LINHA_ROT: Record<string, string> = { calA: 'esfera, borda 1', calB: 'esfera, borda 2' }

/* ---------------- transtrocantérica ---------------- */
const TT_EXTRA = { tuber: vec(40, 480), pontaTroc: vec(82, 330), cortLat: vec(57, 640) }
const TT_IMPL = { ponta: vec(338, 366), entrada: vec(92, 334) }
const RF = REFERENCIAS_FEMUR_PROXIMAL
const ajTT = (id: string) => aj('transtrocanterica', id)
function paredeLateral(p: Record<string, Vec>, mmPx: number) {
  const f = geoFemur(p)
  return espessuraParedeLateral({ tuberculoInominado: p.tuber, corticalLateral: p.cortLat, diafAlta: p.diafA, diafBaixa: p.diafB, centroCabeca: f.centro, tracoA: p.tracoA, tracoB: p.tracoB, mmPorPx: mmPx })
}
// Se arredondar esconder o lado do corte, mantenha a desigualdade à vista.
function valorJuntoAoCorte(v: number, corte: number) {
  return v !== corte && g(v) === g(corte) ? `${v > corte ? '>' : '<'}${g(corte)}` : g(v)
}
function medidasTT(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const f = geoFemur(p), c = geoFemur({ cabecaA: p.cabecaCA, cabecaB: p.cabecaCB, coloA: p.coloCA, coloB: p.coloCB, diafA: p.diafCA, diafB: p.diafCB })
  const ccd = anguloColoDiafise(f.centro, f.meioColo, p.diafA, p.diafB), ccdC = anguloColoDiafise(c.centro, c.meioColo, p.diafCA, p.diafCB)
  const lwt = medido ? paredeLateral(p, mmPx).espessuraMm : null
  return [
    { rot: 'Colo-diáfise', val: g(ccd), un: '°', destaque: true, nota: `outro lado ${g(ccdC)}° · diferença ${sinal(ccd - ccdC)}° · entre observadores, ±6° (Wilson, p. 375)`, ajuda: ajTT('2.4-ccd') },
    { rot: 'Parede lateral', val: lwt === null ? '—' : valorJuntoAoCorte(lwt, RF.paredeLateralHsuMm.valor), valorExato: lwt ?? undefined, un: 'mm', nota: !medido ? 'calibre a AP para medir a parede' : lwt === null ? 'confira o traço e o eixo da diáfise' : 'confira a origem na cortical lateral, 30 mm abaixo do tubérculo', atencao: lwt !== null && lwt <= RF.paredeLateralHsuMm.valor, ajuda: ajTT('2.5-lwt') },
    { rot: 'Cortical medial', val: g(comprimentoMm(p.calcarA, p.calcarB, mmPx)), un: 'mm', nota: 'distância entre pontos, sem direção', ajuda: ajTT('2.6-cortical-medial') },
    { rot: 'Cabeça', val: g(comprimentoMm(p.cabecaA, p.cabecaB, mmPx)), un: 'mm', nota: `outro lado ${g(comprimentoMm(p.cabecaCA, p.cabecaCB, mmPx))}` },
  ]
}
function extrasTT(p: Record<string, Vec>, mmPx: number, k: number, passo: string, etapa: string, medido: boolean) {
  const lw = paredeLateral(p, mmPx), f = geoFemur(p)
  const parede = passo === 'conferir' || (passo === 'marcar' && (etapa === 'Parede lateral' || etapa === 'Traço'))
  return <>
    {(passo !== 'marcar' || etapa === 'Cabeça femoral') && <Molde d={caminhoCirculo(f.centro, f.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}
    {medido && parede && Number.isFinite(lw.referencia.x) && <>
      <circle cx={lw.referencia.x} cy={lw.referencia.y} r={3 * k} fill={COR.marco} style={{ pointerEvents: 'none' }} />
      {lw.intersecao && <><Traco a={lw.referencia} b={lw.intersecao} k={k} cor={COR.marco} larg={1.3} tracejado />
        {/* rótulo no meio da reta de 135° (longe da placa e dos parafusos da cortical lateral) */}
        <Etiqueta referencia={['transtrocanterica', '2.5-lwt']} p={vec((lw.referencia.x + lw.intersecao.x) / 2 + 2 * k, (lw.referencia.y + lw.intersecao.y) / 2 + 26 * k)} k={k} cor={COR.marco}>{valorJuntoAoCorte(lw.espessuraMm ?? NaN, RF.paredeLateralHsuMm.valor)} mm</Etiqueta></>}
    </>}
  </>
}
/** AB-04: o ângulo segue o catálogo do implante (haste 125/130/135°; DHS 130 a 150°) */
const tipoTT = (o: Opcoes) => (o.tipo === 1 ? 'dhs' : 'haste-curta')
const anguloTTde = (o: Opcoes) => modeloTT(o.modeloTT)?.angulo ?? anguloNoCatalogo(o.angulo, tipoTT(o))
function passoAngulo(o: Opcoes, sentido: 1 | -1): number {
  const c = angulosDoImplante(tipoTT(o)), i = c.indexOf(anguloTTde(o))
  return c[Math.min(c.length - 1, Math.max(0, i + sentido))]
}
const IMPL_TT: Implante = {
  inicial: TT_IMPL, marcos: ['ponta', 'entrada'], opcoes: trocarModeloTT({}, padraoTT(0)), foco: { x: -24, y: 196, w: 564, h: 884 }, // até a ponta da haste: o bloqueio distal longe do crédito
  focoLadoBom: { x: -24, y: 196, w: 1480, h: 884 },
  frase: 'Arraste a ponta do parafuso na cabeça; na haste, também a entrada no trocânter.', ocultos: (o) => (o.ladoBom && !o.espelhar ? ['entrada', 'ponta'] : o.tipo === 1 || o.ladoBom ? ['entrada'] : []), // lado bom: a ponta arrasta o bloco inteiro
  controles: (o, set) => <>
    <SegP cheio pergunta="Qual implante?" opcoes={[{ v: 0, r: 'Haste curta' }, { v: 1, r: 'DHS' }]} valor={o.tipo} aoMudar={(v) => { if (v !== o.tipo) set(trocarModeloTT(o, padraoTT(v))) }} />
    <CatalogoTT o={o} set={set} />
    {!o.modeloTT && <Passo rot={<RotAjuda item={ajTT('2.8-angulo-parafuso')!}>Ângulo do implante</RotAjuda>} val={`${anguloTTde(o)}°`} menos={() => set({ ...o, angulo: passoAngulo(o, -1) })} mais={() => set({ ...o, angulo: passoAngulo(o, 1) })} />}
    {!!o.ladoBom && <SegP cheio pergunta="Onde mostrar o molde?" opcoes={[{ v: 0, r: 'Só o lado são' }, { v: 1, r: 'Levar ao fraturado' }]} valor={o.espelhar ? 1 : 0} aoMudar={(v) => set({ ...o, espelhar: v })} />}
    {o.reducaoPlano !== undefined && (!o.ladoBom || !!o.espelhar) && <SegP cheio pergunta="A cabeça fica como está ou reduzida?" opcoes={[{ v: 0, r: 'Como está' }, { v: 1, r: 'Reduzida' }]} valor={o.reducao ? 1 : 0} aoMudar={(v) => set({ ...o, reducao: v ? o.reducaoPlano : 0 })} />}
    {!o.modeloTT && o.tipo === 1 && <Passo rot="Furos da placa" val={String(o.furos ?? DIM.dhs.furos)} menos={() => set({ ...o, furos: Math.max(2, (o.furos ?? DIM.dhs.furos) - 1) })} mais={() => set({ ...o, furos: Math.min(6, (o.furos ?? DIM.dhs.furos) + 1) })} />}
  </>,
  planejarControles: (o, set) => <SegP cheio pergunta="Onde mirar na cabeça?" opcoes={[{ v: 0, r: 'Centro-centro' }, { v: 1, r: 'Centro-baixo' }]} valor={o.alvo ?? 0} aoMudar={(v) => set({ ...o, alvo: v })} />,
  planejar: (p, mmPx, o, ctx) => planoTT(p, mmPx, o, ctx),
  desenho: (p0, mmPx, k, o) => {
    const p = blocoTT(p0, o), f = geoFemur(p), cef = geoCefalico(p, f, anguloTTde(o)), f0 = geoFemur(p0)
    const dv = o.ladoBom && p !== p0 ? desvioDiafiseMm(p0.diafA, p0.diafB, p.diafA, p.diafB, f.centro, mmPx) : NaN
    const ang = Number.isFinite(dv) ? anguloDiafiseHoje(p0.diafA, p0.diafB, p.diafA, p.diafB, f.centro) : null
    const meio0 = vec((p0.diafA.x + p0.diafB.x) / 2, (p0.diafA.y + p0.diafB.y) / 2)
    const meioB = Number.isFinite(dv) ? soma(p.diafA, esc(f.d, (meio0.x - p.diafA.x) * f.d.x + (meio0.y - p.diafA.y) * f.d.y)) : meio0
    // lado bom: por padrão o plano fica SÓ no lado são; levar ao fraturado é escolha (o.espelhar)
    if (o.ladoBom && !o.espelhar) return <g style={{ pointerEvents: 'none' }}><MoldeSaoTT p={p0} mmPx={mmPx} k={k} o={o} /></g>
    return <>
      {/* lado bom: a diáfise de hoje em branco tracejado e o ângulo dela com o eixo do lado são espelhado (posição do membro) */}
      {Number.isFinite(dv) && <g style={{ pointerEvents: 'none' }}>
        <Traco a={soma(p0.diafA, esc(sub(p0.diafA, p0.diafB), 0.6))} b={p0.diafB} k={k} cor="#fff" larg={1.4} tracejado />
        <Etiqueta referencia="sem" p={vec(f.centro.x < meio0.x ? Math.min(meio0.x, meioB.x) - 178 * k : Math.max(meio0.x, meioB.x) + 8 * k, meio0.y - 14 * k)} k={k}>diáfise de hoje ~{fs(ang?.graus ?? NaN, 0)}° em {ang?.abducao ? 'abdução' : 'adução'}</Etiqueta>
      </g>}
      {/* redução: a cabeça hoje (tracejado branco, desenhado nos extras) e a reduzida (tracejado âmbar), com a seta */}
      {!!o.reducao && <g style={{ pointerEvents: 'none' }}>
        <Molde d={caminhoCirculo(f.centro, f.raio)} k={k} cor={MOLDE.ambar} larg={1.4} veu={0} tracejado />
        <Seta a={f0.centro} b={f.centro} k={k} cor={MOLDE.ambar} />
        <Etiqueta referencia={null} p={vec(f.centro.x - 24 * k, f.centro.y - f.raio - 8 * k)} k={k} cor={MOLDE.ambar}>reduzida</Etiqueta>
      </g>}
      {!!o.ladoBom && <g style={{ pointerEvents: 'none' }}><MoldeSaoTT p={p0} mmPx={mmPx} k={k} o={o} /></g>}
      {(!!o.ladoBom || !!o.reserva) && <Etiqueta referencia={null} p={vec(f.centro.x - 60 * k, f.centro.y + f.raio + 22 * k)} k={k} cor={MOLDE.ambar}>{o.ladoBom ? 'molde do lado são, espelhado' : 'reserva: lado fraturado reduzido'}</Etiqueta>}
      {o.tipo === 0 ? <MoldeHaste o={o} p={p} g={f} mmPx={mmPx} k={k} cef={cef} folgaMm={o.folga} H={hasteDe(o)} /> : <MoldeDhs o={o} p={p} g={f} mmPx={mmPx} k={k} cef={cef} furos={o.furos} />}
      {!!o.folga && !(o.modeloTT && o.cefalicoMm) && cef.lateral && <g style={{ pointerEvents: 'none' }}>
        <Traco a={cef.lateral} b={soma(cef.lateral, esc(cef.w, o.folga / mmPx))} k={k} cor="#fb7185" larg={2.4} />
        <Etiqueta referencia="sem" p={vec(cef.lateral.x + 8 * k, cef.lateral.y + 30 * k)} k={k} cor="#fb7185">folga {fs(o.folga, 0)} mm</Etiqueta>
      </g>}
      {Number.isFinite(cef.apice.x) && <><Traco a={p.ponta} b={cef.apice} k={k} cor="#fff" larg={1.2} tracejado />
        <circle cx={cef.apice.x} cy={cef.apice.y} r={3 * k} fill="#fff" style={{ pointerEvents: 'none' }} />
        <Etiqueta referencia="sem" p={vec(cef.apice.x + 8 * k, cef.apice.y - 8 * k)} k={k}>{f1(comprimentoMm(p.ponta, cef.apice, mmPx))} mm</Etiqueta></>}
    </>
  },
  medidas: (p0, mmPx, o) => {
    const modelo = modeloTT(o.modeloTT)
    const catalogo: Medida[] = modelo ? [
      { rot: modelo.tipo === 1 ? 'Placa DHS' : 'Haste', tamanho: 'catalogo-comprimento' as const, val: String(modelo.comprimentoMm), un: 'mm', destaque: true, nota: `${modelo.linha} · ${modelo.tamanho} · cód. ${modelo.id}` },
      ...(o.cefalicoMm ? [{ rot: 'Cefálico manual', faixa: modelo.tipo === 0 ? 'hpf2-cefalico' : 'dhs-cefalico', tamanho: 'catalogo-parafuso' as const, val: String(o.cefalicoMm), un: 'mm', nota: `Rosca de ${o.roscaTT} mm · confira a cortical lateral` }] : []),
    ] : []
    const t = o.ladoBom && !o.espelhar ? tamanhosSaoTT(p0, mmPx, o) : null
    if (t) {
      const pk = t.cef.parker ? razaoParker(t.q.ponta, t.cef.parker[0], t.cef.parker[1]) : NaN
      return [
        ...catalogo,
        ...(modelo || o.tipo !== 0 ? [] : [{ rot: 'Haste', tamanho: 'tt-haste-comp' as const, val: String(hasteDe(o).curtaMm), un: 'mm', destaque: true, nota: `${o.hasteCurtaMm ? 'do caso' : 'curta (molde)'} · ${o.angulo}° · Ø ${fs(hasteDe(o).proxMm, 1)}/${fs(hasteDe(o).distMm, 0)} mm`, ajuda: ajTT('2.10-haste') }]),
        ...(modelo || o.tipo !== 0 ? [{ rot: 'Cortical à ponta (AP)', tamanho: 'tt-cortical' as const, val: g(t.cefMedido), un: 'mm', nota: 'Medida projetada. Confira o perfil e a tabela.' }] : [{ rot: 'Parafuso cefálico', tamanho: 'tt-cefalico' as const, val: String(t.cefMm), un: 'mm', destaque: true, nota: o.cefalicoMm ? `tamanho do caso (autor); medido ${f1(t.cefMedido)} mm do cortical lateral à ponta alvo, na AP (a AP encurta o parafuso)` : `medido ${f1(t.cefMedido)} → ${t.cefArred}${o.compressao ? ' − 5 (encurtamento esperado; Campbell 15, p. 2668)' : ' (comercial de 5 em 5; −5 só se esperado encurtamento, Campbell 15)'}`, ajuda: ajTT('2.9-comprimento-parafuso') }]),
        ...(o.tipo !== 0 ? [] : modelo ? [{ rot: 'Diáfise no bloqueio', tamanho: 'tt-diafise' as const, val: g(t.largBloq ?? NaN), un: 'mm', nota: 'Bloqueio Ø 4,5 mm · conferir o nível e o comprimento' }] : [{ rot: 'Bloqueio distal', tamanho: 'tt-bloqueio' as const, val: String(t.bl.comprimentoMm), un: 'mm', destaque: true, nota: t.bl.medido ? `Ø 5 · diáfise ${f1(t.largBloq ?? NaN)} mm no furo + 2 (teto AO: até 2 mm além)` : 'Ø 5 · diáfise típica (sem a largura medida): confira' }]),
        { rot: 'Ângulo do implante', faixa: modelo ? modelo.tipo === 0 ? 'hpf2' : 'dhs-502' : undefined, val: String(anguloTTde(o)), un: '°', nota: `colo-diáfise do lado são ${g(t.ccd)}°`, ajuda: ajTT('2.8-angulo-parafuso') },
        { rot: 'Ponta-ápice (AP)', val: g(t.pontaApice), un: 'mm', nota: 'lado são; a TAD soma o perfil', ajuda: ajTT('2.1-tad') },
        { rot: 'Parker (AP)', val: Number.isFinite(pk) ? f1(pk) : '—', nota: '0 = borda inferior, 100 = superior', ajuda: ajTT('2.3-parker') },
      ]
    }
    const p = blocoTT(p0, o), f = geoFemur(p), cef = geoCefalico(p, f, anguloTTde(o))
    const pk = cef.parker ? razaoParker(p.ponta, cef.parker[0], cef.parker[1]) : NaN
    const ccd = anguloColoDiafise(f.centro, f.meioColo, p0.diafA, p0.diafB) // a redução é a do colo sobre a diáfise de hoje
    const m: Medida[] = [
      ...catalogo,
      // inteiros: com decimal o "→" estourava o cartão a 1440
      ...(o.reducao ? [{ rot: 'Redução', val: `${fs(anguloColoDiafise(geoFemur(p0).centro, geoFemur(p0).meioColo, p0.diafA, p0.diafB), 0)} → ${fs(ccd, 0)}`, un: '°', nota: 'colo-diáfise hoje → reduzido' }] : []),
      { rot: 'Ponta-ápice (AP)', val: g(comprimentoMm(p.ponta, cef.apice, mmPx)), un: 'mm', destaque: true, nota: 'só a AP; a TAD soma o perfil', ajuda: ajTT('2.1-tad') },
      { rot: 'Parker (AP)', val: Number.isFinite(pk) ? f1(pk) : '—', nota: '0 = borda inferior, 100 = superior', ajuda: ajTT('2.3-parker') },
      { rot: 'Parafuso × diáfise', val: cef.lateral ? g(anguloParafusoDiafise(cef.lateral, p.ponta, p.diafA, p.diafB)) : '—', un: '°', nota: `colo-diáfise ${g(ccd)}°`, ajuda: ajTT('2.8-angulo-parafuso') },
      modelo ? { rot: 'Estimativa AP', tamanho: 'tt-estimativa-manual' as const, val: cef.lateral ? g(comprimentoMm(cef.lateral, p.ponta, mmPx) - (o.folga ?? 0)) : '—', un: 'mm', nota: o.folga ? `medida ${g(comprimentoMm(cef.lateral ?? p.ponta, p.ponta, mmPx))} − folga ${fs(o.folga, 0)}` : 'aproximado', ajuda: ajTT('2.9-comprimento-parafuso') }
        : { rot: 'Parafuso cefálico', tamanho: 'tt-cefalico-manual' as const, val: cef.lateral ? String(comprimentoComercial(comprimentoMm(cef.lateral, p.ponta, mmPx) - (o.folga ?? 0), 'cefalico', 'baixo')) : '—', un: 'mm', nota: `medida ${g(comprimentoMm(cef.lateral ?? p.ponta, p.ponta, mmPx))}${o.folga ? ` − folga ${fs(o.folga, 0)}` : ''} · ${ROTULO_COMERCIAL}`, ajuda: ajTT('2.9-comprimento-parafuso') },
    ]
    if (o.tipo === 0) m.push({ rot: 'Entrada da haste', val: sinal(deslocamentoEntrada(p.pontaTroc, p.entrada, p.diafA, p.diafB, f.centro, mmPx)), un: 'mm', nota: 'da ponta do trocânter; + = medial', ajuda: ajTT('2.10-haste') })
    // A parede lateral vem da AP original, nunca do molde após a redução simulada.
    return m
  },
  aviso: (p0, mmPx, o) => {
    const p = blocoTT(p0, o), f = geoFemur(p), cef = geoCefalico(p, f, anguloTTde(o))
    if (!cef.lateral) return 'O parafuso não encontra a parede lateral neste ângulo.'
    if (o.tipo === 0 && !cefalicoPassaNaHaste(p, f, mmPx, cef, hasteDe(o))) return 'O parafuso não passa pela haste: arraste a entrada ou a ponta.'
    const modelo = modeloTT(o.modeloTT)
    if (modelo && !o.cefalicoMm) {
      const sao = o.ladoBom && !o.espelhar ? tamanhosSaoTT(p0, mmPx, o) : null
      const mm = sao ? sao.cefMedido - (o.folgaSao || 0) : comprimentoMm(cef.lateral, p.ponta, mmPx) - (o.folga || 0)
      const tabela = modelo.parafusos
      if (mm < tabela[0] || mm > tabela[tabela.length - 1]) return `Conferir · estimativa AP fora da faixa de ${tabela[0]} a ${tabela[tabela.length - 1]} mm. Confira escala e perfil.`
    }
    return null
  },
}

/**
 * Lado bom: o molde do lado são como UM bloco rígido no fraturado (espelhado, ancorado na cabeça reduzida). A ponta
 * arrastada leva o bloco inteiro (haste no eixo reduzido, entrada, cortical lateral e elemento cefálico). Sem os
 * pontos do plano do lado são, os marcos reduzidos de sempre (reserva).
 */
function blocoTT(p0: Record<string, Vec>, o: Opcoes): Record<string, Vec> {
  const p = reduzidoTT(p0, o), s = o.ladoBom ? pSaoTT(p0) : null
  if (!s) return p
  const cs = geoFemur(s).centro, cr = geoFemur(p).centro
  const T = (q: Vec) => espelharNoReduzido(q, cs, cr, cr)
  const t = sub(p0.ponta, T(s.ponta)), M = (q: Vec) => soma(T(q), t)
  return { ...p, diafA: M(s.diafA), diafB: M(s.diafB), cortLat: M(s.cortLat), entrada: M(s.entrada), ponta: p0.ponta }
}
/** Os marcos com a cabeça e o colo na posição reduzida (giro `o.reducao` em graus em torno do calcar medial). */
function reduzidoTT(p: Record<string, Vec>, o: Opcoes): Record<string, Vec> {
  if (!o.reducao || !p.calcarA) return p
  const gi = (q: Vec) => girarEm(q, p.calcarA, o.reducao)
  return { ...p, cabecaA: gi(p.cabecaA), cabecaB: gi(p.cabecaB), coloA: gi(p.coloA), coloB: gi(p.coloB) }
}
export function Seta({ a, b, k, cor }: { a: Vec; b: Vec; k: number; cor: string }) {
  const d = dist(a, b)
  if (!(d > 6 * k)) return null
  const u = vec((b.x - a.x) / d, (b.y - a.y) / d), n = vec(-u.y, u.x), base = soma(b, esc(u, -7 * k))
  return <><Traco a={a} b={base} k={k} cor={cor} larg={1.6} />
    <path d={`M${b.x},${b.y}L${base.x + n.x * 4 * k},${base.y + n.y * 4 * k}L${base.x - n.x * 4 * k},${base.y - n.y * 4 * k}Z`} fill={cor} /></>
}

/** Plano automático da transtrocantérica pelo núcleo (nucleo/autoImplante): o tipo é o que a pessoa escolheu. */
function planoTT(p: Record<string, Vec>, mmPxTela: number, o: Opcoes, ctx: CtxPlano): PlanoTela | null {
  const esc = escalaDoPlano(p, mmPxTela, ctx), mmPx = esc.mm
  if (!Number.isFinite(mmPx)) return null
  // Sem régua confirmada, a estimativa do tamanho do molde não deve classificar a parede.
  const marcos = p as unknown as MarcosTranstrocanterica
  const r = planejarTranstrocanterica(ctx.medido ? marcos : { ...marcos, tuber: undefined }, mmPx, {
    tipo: o.tipo === 1 ? 'dhs' : 'haste-curta', modeloTT: o.modeloTT, anguloGraus: anguloTTde(o), alvo: o.alvo === 1 ? 'inferior' : 'centro', classificacao: ctx.escolha['AO/OTA 31A'] || undefined,
    // a mesma regra do aviso do molde: o parafuso cruza o segmento proximal da haste desenhada
    passaNaHaste: (entrada, ponta, ang) => { const q = { ...p, entrada, ponta }, f = geoFemur(q); return cefalicoPassaNaHaste(q, f, mmPxTela, geoCefalico(q, f, ang), hasteDe(o)) },
    ladoBom: estadoSao(p, ctx),
    // a mesma regra, com os marcos do molde no lado são
    passaNaHasteSao: (entrada, ponta, ang) => {
      const s = marcosLadoSaoTT(p as unknown as MarcosTranstrocanterica, mmPx)
      if (!s) return false
      const q = { ...(s as unknown as Record<string, Vec>), entrada, ponta }, f = geoFemur(q)
      return cefalicoPassaNaHaste(q, f, mmPxTela, geoCefalico(q, f, ang), hasteDe(o))
    },
  })
  const item = modeloTT(o.modeloTT)
  return {
    semTamanho: !r.ok,
    pontos: { ponta: r.ponta, ...(r.entrada ? { entrada: r.entrada } : {}),
      ...(r.sao ? { pontaC: r.sao.ponta, cortLatC: r.sao.cortLat, ...(r.sao.entrada ? { entradaC: r.sao.entrada } : {}) } : {}) },
    opcoes: { ...o, ...(o.modeloTT ? { cefalicoMm: 0 } : {}), angulo: r.anguloGraus, reducao: r.reducao.graus, reducaoPlano: r.reducao.graus, folga: o.tipo === 1 ? 0 : r.folgaLateralMm, ladoBom: r.sao ? 1 : 0, reserva: r.sao ? 0 : 1,
      folgaSao: o.tipo === 1 || !r.sao ? 0 : r.sao.plano.folgaLateralMm, compressao: r.compressao ? 1 : 0, ...(r.furosPlaca ? { furos: r.furosPlaca } : {}) },
    escolhas: r.escolhas, avisos: r.avisos, tipo: r.tipoDescrito, escala: esc.rotulo,
    resumo: [
      { rot: o.modeloTT ? 'Estimativa AP' : o.tipo === 1 ? 'Parafuso deslizante' : 'Elemento cefálico', tamanho: 'tt-estimativa' as const, val: g(r.comprimentoParafusoMm), un: 'mm', destaque: true, nota: r.sao ? `lado são ${fs(r.sao.comprimentoMm, 0)} mm${r.compressao ? ` → ${fs(comprimentoComercial(r.sao.comprimentoMm, 'cefalico', 'perto'), 0)} − 5 (encurtamento esperado)` : ' → comercial de 5 em 5'}` : `reserva: medida ${g(r.comprimentoMedidoMm)}${r.compressao ? ' − 5 compressão' : ''}` },
      { rot: 'Redução', val: `${fs(r.reducao.ccdHojeGraus, 0)} → ${fs(r.sao ? r.sao.ccdGraus : r.anguloGraus, 0)}`, un: '°', nota: r.sao ? `meta do lado são · implante ${r.anguloGraus}°` : 'reserva: lado fraturado' },
      { rot: 'TAD estimada', faixa: 'tad-estimada', val: g(r.tadEstimadaMm), un: 'mm', nota: `AP ${f1(r.pontaApiceApMm)} mm + perfil suposto · sem comparação clínica · conferir` },
      item ? (item.tipo === 1
        ? { rot: 'Placa', tamanho: 'catalogo-furos' as const, val: String(item.furos), un: 'furos', nota: item.linha }
        : { rot: 'Haste', tamanho: 'catalogo-diametro' as const, val: String(item.diametroMm), un: 'mm', nota: item.linha })
      : o.tipo === 1 ? { rot: 'Placa', tamanho: 'tt-placa-furos' as const, val: String(r.furosPlaca), un: 'furos' } : { rot: 'Haste', tamanho: 'tt-haste-diam' as const, val: String(r.hasteDiamMm), un: 'mm', nota: 'curta (molde)' },
    ],
  }
}

/* ---------------- tornozelo ---------------- */
// tfA/tfB: ponto inicial de exemplo refeito na rodada 6 (borda medial da fíbula e assoalho da incisura, pela leitura
// do perfil de cinza da imagem em y = 622); antes 302/324, estreito demais. Não é regra: a pessoa confere e arrasta.
const RT = REFERENCIAS_TORNOZELO
const TZ_EXTRA = { tfA: vec(297, 622), tfB: vec(325, 622), tubAnt: vec(282, 612), fibLat: vec(137, 612), fibMed: vec(292, 420), malLat: vec(124, 898), malMed: vec(640, 828), procLat: vec(282, 842) }
const ajTZ = (id: string) => aj('tornozelo', id)
const plafond = (p: Record<string, Vec>): Plafond => ({ lat: p.plafondA, med: p.plafondB })
function medidasTZ(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const P = plafond(p)
  const em = espacoClaroMedialMm(p.cecA, p.cecB, P, mmPx), es = espacoClaroSuperiorMm(P, p.domoA, p.domoB, mmPx)
  const tf = espacoClaroTibiofibularMm(p.tfA, p.tfB, P, mmPx)
  const sob = sobreposicaoTibiofibularMm(p.tfA, p.tubAnt, P, mmPx), larg = distanciaParalelaMm(p.fibLat, p.tfA, P, mmPx), pct = sobreposicaoPctFibula(sob, larg)
  const tc = anguloTalocrural(P, p.malLat, p.malMed), it = inclinacaoTalar(P, p.domoA, p.domoB, mmPx)
  const nivelPendente = tf.alturaForaDaFaixa || !Number.isFinite(tf.alturaMm)
  const vf = varianciaFibularMm(p.malLat, p.procLat, P, mmPx, p.tfB)
  return [
    { rot: 'Espaço claro medial', val: g(em), un: 'mm', destaque: true, nota: `superior ${g(es)} mm · confira a incidência, a rotação e a carga`, ajuda: ajTZ('2.1-espaco-medial') },
    { rot: 'Espaço claro superior', val: g(es), un: 'mm', ajuda: ajTZ('2.2-espaco-superior') },
    { rot: 'Tibiofibular', val: valorJuntoAoCorte(tf.mm, tf.mm <= 5 ? 5 : 6), valorExato: tf.mm, un: 'mm',
      faixa: nivelPendente ? 'tibiofibular-nivel-pendente' : undefined,
      nota: `a ${g(tf.alturaMm)} mm do plafond${nivelPendente ? ' · confira o nível de 10 mm' : ''}`, atencao: medido && !nivelPendente && tf.mm > RT.espacoClaroTibiofibularMm.valor, ajuda: ajTZ('2.3-espaco-tibiofibular') },
    { rot: 'Sobreposição', val: g(sob), un: 'mm', nota: `${g(pct)}% da fíbula · AP e mortise têm referências diferentes`, ajuda: ajTZ('2.4-sobreposicao-tibiofibular') },
    { rot: 'Talocrural', val: g(tc.perpendicular), un: '°', nota: `perpendicular · paralela ${g(tc.paralelo)}°`, ajuda: ajTZ('2.5-angulo-talocrural') },
    { rot: 'Comprimento da fíbula', val: sinal(vf), un: 'mm', nota: '+ = ponta abaixo do processo lateral', ajuda: ajTZ('2.7-comprimento-fibula') },
    { rot: 'Inclinação do tálus', val: g(it.graus), un: '°', nota: 'cúpula contra o plafond na imagem frontal. Os limites de estresse em inversão não se aplicam aqui · conferir', ajuda: ajTZ('2.9-inclinacao-talar') },
  ]
}
function extrasTZ(p: Record<string, Vec>, _mmPx: number, k: number) {
  return <Traco a={p.malLat} b={p.malMed} k={k} cor={COR.eixo} larg={1.2} tracejado />
}
/* ---------------- colo do fêmur ---------------- */
// Caso real (rodada 9): pelve AP e axial do quadril do mesmo paciente, lado esquerdo pelo título da fonte (sem letra
// de lado na imagem). A axial vem ao lado da AP, na mesma altura (661×1124 desenhada em 657×1117, x a partir de 1421).
// Pontos iniciais lidos na imagem ampliada: são pontos de partida, a pessoa confere e arrasta.
const CF_AP = { w: 1397, h: 1117 }, CF_AX = { x: 1421, w: 657, h: 1117 }
const ax = (x: number, y: number) => vec(CF_AX.x + x * (CF_AX.w / 661), y * (CF_AX.h / 1124))
const CF_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 75 px valem 25 mm só como escala de exemplo (≈0,33 mm/px); a pessoa calibra se tiver medida
  calA: vec(1150, 1060), calB: vec(1225, 1060),
  // UX2-22 (15/12): cabeça recentrada nas duas bordas, na altura do centro (círculo de ≈80 px sobre a cabeça, não sobre a bacia); lado bom igual
  // rodada 21 (revisão do PC): a cabeça pelo contorno inteiro (antes uma corda menor, raio 65 → 80 px) e a cortical
  // inferior no colo mais estreito (antes na base, 20 px abaixo); com isso o inferior planejado fica a menos de 4 mm
  cabecaA: vec(1028, 518), cabecaB: vec(1188, 518), coloA: vec(1218, 540), coloB: vec(1118, 640),
  diafA: vec(1231, 860), diafB: vec(1230, 1080), tracoA: vec(1178, 448), tracoB: vec(1108, 602), calcar: vec(1132, 700), trocMenor: vec(1095, 760),
  // cortical lateral (planejar sozinho: as entradas dos canulados ficam na reta por ela, paralela à diáfise)
  cortLat: vec(1318, 720),
  // lado bom (Tales, 14/12): o quadril direito inteiro na mesma AP; pontos de partida lidos na imagem ampliada (conferir)
  cabecaCA: vec(253, 555), cabecaCB: vec(417, 555), coloCA: vec(247, 587), coloCB: vec(300, 668), diafCA: vec(176, 880), diafCB: vec(207, 1080),
  // axial: três pontos no contorno da cabeça e três cortes do colo. Posições iniciais ilustrativas, sem escala do perfil.
  cabAx1: ax(328, 290), cabAx2: ax(375, 195), cabAx3: ax(456, 201),
  colAntM: ax(446, 395), colPostM: ax(409, 399), colAnt1: ax(452, 377), colPost1: ax(407, 382), colAnt2: ax(440, 412), colPost2: ax(412, 415),
}
// Rodada 11 (revisão do PC, P1): o inferior entrava 6 mm abaixo do trocânter menor e os dois mediam 123/115 mm. Agora as
// entradas ficam na cortical lateral ACIMA do trocânter menor (inferior ≈6 mm acima), paralelos (≈35°) e com a ponta a
// ≈6 mm do contorno da cabeça marcada: ≈106 e ≈112 mm na escala de exemplo. Só os pontos de partida mudaram.
const CF_IMPL = { infE: vec(1322, 742), infP: vec(1060, 559), supE: vec(1334, 692), supP: vec(1057, 498) }
const ajCF = (id: string) => aj('colo-do-femur', id)
function palm(p: Record<string, Vec>) {
  const cortes = ['1', 'M', '2'].map(i => ({ anterior: p['colAnt' + i], posterior: p['colPost' + i] }))
  if (cortes.some(c => !c.anterior || !c.posterior)) return null
  return tiltPosteriorPalm([p.cabAx1, p.cabAx2, p.cabAx3], cortes)
}
function medidasCF(p: Record<string, Vec>, o: Opcoes = {}): Medida[] {
  const f = geoFemur(p), pw = anguloPauwels(p.tracoA, p.tracoB, p.diafA, p.diafB, 'perpendicularDiafise'), gp = grupoPauwels(pw)
  const t = palm(p), confirmada = o.ant === 1
  return [
    { rot: 'Pauwels', val: valorJuntoAoCorte(pw, pw <= 30 ? 30 : 50), valorExato: pw, un: '°', destaque: true, nota: gp ? `Grupo ${gp} sugerido · perpendicular à diáfise · conferir` : 'contra a perpendicular à diáfise', ajuda: ajCF('2.3-pauwels') },
    { rot: 'Colo-diáfise', val: g(anguloColoDiafise(f.centro, f.meioColo, p.diafA, p.diafB)), un: '°', ajuda: ajCF('2.5-ccd') },
    // a axial não tem marcador: a medida com sinal só aparece após confirmar qual borda é a anterior
    { rot: 'Inclinação posterior (axial)', faixa: confirmada ? undefined : 'palm-orientacao-pendente',
      val: t && confirmada ? sinal(t.tiltGraus) : '—', valorExato: confirmada ? t?.tiltGraus : undefined, un: '°',
      nota: !t ? 'confira o círculo e a ordem anterior e posterior dos cortes' : confirmada ? 'estimativa · + posterior · conferir a escala do perfil'
        : 'Confirme o lado na axial antes de interpretar o sinal.',
      ajuda: ajCF('2.4-tilt-posterior') },
  ]
}
function extrasCF(p: Record<string, Vec>, _m: number, k: number, passo: string, etapa: string, _medido = false, o: Opcoes = {}) {
  const f = geoFemur(p), t = palm(p), axial = passo !== 'marcar' || etapa.endsWith('(axial)')
  const m1 = medio2(p.colAnt1, p.colPost1)
  return <>
    {(passo !== 'marcar' || etapa === 'Cabeça femoral') && <Molde d={caminhoCirculo(f.centro, f.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}
    {axial && t && <>
      <Molde d={caminhoCirculo(t.centro, t.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />
      {/* linha média do colo (pelos meios dos cortes) até a cabeça, e o raio do centro até onde ela sai */}
      <Traco a={t.eixoDistal} b={t.pontoMcl} k={k} cor={COR.marco} larg={1.3} tracejado />
      <Traco a={t.pontoMcl} b={t.centro} k={k} cor="#fff" larg={1.3} />
      <circle cx={t.centro.x} cy={t.centro.y} r={3 * k} fill="#fff" style={{ pointerEvents: 'none' }} />
      {m1 && <circle cx={m1.x} cy={m1.y} r={2.5 * k} fill={COR.marco} style={{ pointerEvents: 'none' }} />}
      {o.ant === 1 && <Etiqueta referencia={['colo-femur', '2.4-tilt-posterior']} p={vec(t.centro.x + 10 * k, t.centro.y - 10 * k)} k={k}>{sinal(t.tiltGraus)}°</Etiqueta>}
    </>}
    {axial && <>
      {/* As bordas anterior e posterior só são identificadas após confirmação. */}
      <Etiqueta referencia={null} p={vec(p.colAnt2.x - 8 * k, p.colAnt2.y + 36 * k)} k={k} cor={COR.marco} fim>{o.ant === 1 ? 'Anterior' : 'Confirme o lado'}</Etiqueta>
      {o.ant === 1 && <Etiqueta referencia={null} p={vec(p.colPost2.x - 8 * k, p.colPost2.y + 14 * k)} k={k} cor={COR.marco} fim>Posterior</Etiqueta>}
    </>}
  </>
}
/** Plano automático do colo: três canulados em triângulo invertido (na AP, o inferior e o par superior). */
/** pivô da redução do colo: a ponta do traço mais distal ao longo da diáfise */
function pivoCF(p: Record<string, Vec>) { const d = sub(p.diafB, p.diafA); return (p.tracoA.x * d.x + p.tracoA.y * d.y) > (p.tracoB.x * d.x + p.tracoB.y * d.y) ? p.tracoA : p.tracoB }
/** a cabeça na posição reduzida (giro `o.reducao` em graus em torno do pivô); o colo marcado é do fragmento distal */
function reduzidoCF(p: Record<string, Vec>, o: Opcoes): Record<string, Vec> {
  if (!o.reducao) return p
  const pv = pivoCF(p)
  return { ...p, cabecaA: girarEm(p.cabecaA, pv, o.reducao), cabecaB: girarEm(p.cabecaB, pv, o.reducao) }
}
function planoCF(p: Record<string, Vec>, mmPxTela: number, o: Opcoes, ctx: CtxPlano): PlanoTela | null {
  const esc = escalaDoPlano(p, mmPxTela, ctx)
  if (!Number.isFinite(esc.mm) || !p.cortLat) return null
  const desviada = ctx.escolha.Garden === 'III' || ctx.escolha.Garden === 'IV'
  const ccd = anguloColoDiafise(geoFemur(p).centro, geoFemur(p).meioColo, p.diafA, p.diafB)
  // sempre considerar a redução: desviada marcada, ou sem classificação e o colo-diáfise longe da referência
  // a meta: o colo-diáfise do lado são quando ele aparece inteiro (lado bom); senão a referência do núcleo (reserva)
  const sao = estadoSao(p, ctx) === 'ok' ? medirFemurSao(p as unknown as MarcosFemurSao, esc.mm).ccdGraus : NaN
  const reduzir = desviada || (!ctx.escolha.Garden && Math.abs(ccd - (Number.isFinite(sao) ? sao : RF.anguloColoDiafiseGraus.valor)) > 10)
  const r = planejarColoFemur(p as unknown as MarcosColoFemur, esc.mm, { reduzir, ladoBom: estadoSao(p, ctx) })
  return {
    semTamanho: !r.ok,
    pontos: { infE: r.inferior.entrada, infP: r.inferior.ponta, supE: r.superior.entrada, supP: r.superior.ponta },
    opcoes: { ...o, reducao: r.reducao.graus, reducaoPlano: r.reducao.graus, ladoBom: Number.isFinite(sao) ? 1 : 0 },
    escolhas: r.escolhas, escala: esc.rotulo,
    avisos: [...(desviada ? ['Garden III ou IV marcado: o plano é feito na cabeça reduzida (no idoso com desvio, a fonte descreve artroplastia: Campbell 15, p. 2654).'] : []), ...r.avisos],
    resumo: [
      { rot: 'Comprimentos', tamanho: 'colo-comprimentos' as const, val: `${fs(r.inferior.comprimentoMm, 0)} · ${fs(r.superior.comprimentoMm, 0)} · ${fs(r.superior.comprimentoMm, 0)}`, un: 'mm', destaque: true, nota: 'inferior · 2 superiores (sobrepostos na AP)' },
      ...(r.reducao.graus ? [{ rot: 'Redução', val: `${g(r.reducao.ccdHojeGraus)} → ${g(r.reducao.alvoGraus)}`, un: '°', nota: Number.isFinite(sao) ? 'colo-diáfise: meta do lado são' : 'colo-diáfise hoje → reduzido' }] : []),
      { rot: 'Inferior ao calcar', val: g(r.bordaCalcarMm), un: 'mm', nota: 'fonte: menos de 4', atencao: r.bordaCalcarMm >= 4 },
      { rot: 'Entre parafusos', val: g(r.afastamentoMm), un: 'mm', nota: 'fonte: 1 cm ou mais', atencao: r.afastamentoMm < 10 },
    ],
  }
}
const medio2 = (a: Vec, b: Vec) => vec((a.x + b.x) / 2, (a.y + b.y) / 2)
const IMPL_CF: Implante = {
  inicial: CF_IMPL, marcos: ['infE', 'infP', 'supE', 'supP'], opcoes: {}, foco: { x: 980, y: 400, w: 400, h: 440 },
  focoLadoBom: { x: 120, y: 400, w: 1280, h: 560 },
  frase: 'Arraste a entrada e a ponta dos parafusos; o de baixo junto ao calcar.',
  planejar: (p, mmPx, o, ctx) => planoCF(p, mmPx, o, ctx),
  controles: (o, set) => o.reducaoPlano ? <SegP cheio pergunta="A cabeça fica como está ou reduzida?" opcoes={[{ v: 0, r: 'Como está' }, { v: 1, r: 'Reduzida' }]} valor={o.reducao ? 1 : 0} aoMudar={(v) => set({ ...o, reducao: v ? o.reducaoPlano : 0 })} /> : null,
  desenho: (p, mmPx, k, o) => <>
    {!!o.ladoBom && <MoldeLadoSao p={p} mmPx={mmPx} k={k} />}
    {!!o.reducao && (() => { const h = geoFemur(p), r = geoFemur(reduzidoCF(p, o)); return <g style={{ pointerEvents: 'none' }}>
      <Molde d={caminhoCirculo(r.centro, r.raio)} k={k} cor={MOLDE.ambar} larg={1.4} veu={0} tracejado />
      <Seta a={h.centro} b={r.centro} k={k} cor={MOLDE.ambar} />
      <Etiqueta referencia={null} p={vec(r.centro.x - 24 * k, r.centro.y - r.raio - 8 * k)} k={k} cor={MOLDE.ambar}>reduzida</Etiqueta></g> })()}
    <Parafuso a={p.infE} b={p.infP} diamMm={DIM.canulado.diamMm} mmPx={mmPx} k={k} tipo="canulado" cor={MOLDE.ambar} />
    <Parafuso a={p.supE} b={p.supP} diamMm={DIM.canulado.diamMm} mmPx={mmPx} k={k} tipo="canulado" cor={MOLDE.ambar} />
    {/* AB-15: o par superior (anterior e posterior) se sobrepõe na AP: o desenho mostra um, o rótulo diz que são dois */}
    <Etiqueta referencia={['colo-femur', 'montagem-canulados']} p={vec(p.supE.x + 10 * k, p.supE.y - 10 * k)} k={k} cor={MOLDE.ambar}>2 superiores (sobrepostos na AP)</Etiqueta>
    <Etiqueta referencia={null} p={vec(p.infE.x + 10 * k, p.infE.y + 22 * k)} k={k} cor={MOLDE.ambar}>inferior</Etiqueta>
  </>,
  medidas: (p0, mmPx, o) => {
    const p = reduzidoCF(p0, o), f = geoFemur(p)
    const r = avaliarCanulados({ parafusos: [{ entrada: p.infE, ponta: p.infP }, { entrada: p.supE, ponta: p.supP }], mmPorPx: mmPx, diametroMm: DIM.canulado.diamMm,
      corticalRef: [p.coloB, p.calcar], indiceReferencia: 0, cabeca: { centro: f.centro, raio: f.raio }, diafAlta: p.diafA, diafBaixa: p.diafB, trocanterMenor: p.trocMenor })
    const bordaCalcar = bordaAoCalcarMm(p.infE, p.infP, { coloA: p.coloA, coloB: p.coloB, diafA: p.diafA, diafB: p.diafB }, mmPx, DIM.canulado.diamMm)
    return [
      // a mesma medida do planejar sozinho: borda do inferior à cortical inferior do colo mais estreito (fonte: menos de 4)
      { rot: 'Inferior ao calcar', val: g(bordaCalcar), un: 'mm', destaque: true, nota: 'borda ao calcar, no colo mais estreito · fonte: menos de 4', atencao: bordaCalcar >= 4, ajuda: ajCF('2.7-parafusos-canulados') },
      { rot: 'Paralelismo', val: g(r.paralelismoMaxGraus), un: '°', nota: `afastamento ${g(r.espacamentoMm[0])} mm` },
      { rot: 'Ponta ao contorno', val: (r.pontaSubcondralMm ?? []).map(g).join(' · '), un: 'mm', nota: 'inferior · superior' },
      // AB-07: comprimento comercial dos canulados (de 5 em 5 mm, para baixo: não passar do subcondral)
      { rot: 'Comprimentos', tamanho: 'colo-comprimentos-manual' as const, val: [comprimentoComercial(comprimentoMm(p.infE, p.infP, mmPx), 'canulado', 'baixo'), ...Array(2).fill(comprimentoComercial(comprimentoMm(p.supE, p.supP, mmPx), 'canulado', 'baixo'))].join(' · '), un: 'mm', nota: `inferior · 2 superiores · ${ROTULO_COMERCIAL}`, ajuda: ajCF('2.8-comprimento-parafusos') },
      // AB-15: a entrada por extenso, acima ou abaixo do trocânter menor (a técnica pede não começar abaixo dele)
      { rot: 'Entrada inferior', val: entradaTrocanterMenorTexto(r.entradaAbaixoTrocanterMenorMm ?? NaN).texto, atencao: entradaTrocanterMenorTexto(r.entradaAbaixoTrocanterMenorMm ?? NaN).abaixo, nota: 'a técnica pede não começar abaixo do trocânter menor (Campbell 15, p. 2654)' },
      { rot: 'Montagem', faixa: 'montagem-canulados', val: `${MONTAGEM_CANULADOS.n} canulados`, nota: MONTAGEM_CANULADOS.texto, mais: MONTAGEM_CANULADOS.fonte },
    ]
  },
}

/* ---------------- pós-operatórios reais (comparar) ---------------- */
// Medidas sobre o implante real, pelas mesmas funções do núcleo. Escala pelo parafuso: sem o diâmetro digitado, as
// distâncias saem em diâmetros do parafuso (nenhum diâmetro é suposto); com ele, em mm.
const unid = (medido: boolean) => (medido ? 'mm' : 'diâm.')
const num = (v: number, medido: boolean) => (medido ? g(v) : fs(v, 2))
/** diâmetro em que as distâncias saem: o real (mm) quando a pessoa digitou; senão 1 (unidade = um diâmetro do parafuso) */
const diamParafuso = (p: Record<string, Vec>, mmPx: number, medido: boolean) => (medido ? mmPx * dist(p.calA, p.calB) : 1)

// DHS com parafuso antirrotação, AP e perfil (outro paciente, quadril direito pela anatomia; sem letra de lado).
// Imagem da fonte cortada em duas: AP (colunas 2–663) em x 0 e perfil (667–1286) em x 686.
const DHS = { ap: { w: 662, h: 946 }, pf: { x: 686, w: 620, h: 946 } }
const DHS_INICIAL: Record<string, Vec> = {
  calA: vec(368, 210), calB: vec(404, 232), pontaAp: vec(453, 112), apiceAp: vec(468, 80),
  bordaPA: vec(1013, 224), bordaPB: vec(1061, 236), pontaPf: vec(1066, 105), apicePf: vec(1074, 74),
}
function tadDhs(p: Record<string, Vec>, mmPx: number, medido: boolean) {
  return distanciaPontaApice({ ponta: p.pontaAp, apice: p.apiceAp, bordaParafusoA: p.calA, bordaParafusoB: p.calB },
    { ponta: p.pontaPf, apice: p.apicePf, bordaParafusoA: p.bordaPA, bordaParafusoB: p.bordaPB }, diamParafuso(p, mmPx, medido))
}
function medidasDhs(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const r = tadDhs(p, mmPx, medido), un = unid(medido)
  return [
    { rot: 'TAD (AP + perfil)', val: medido ? valorJuntoAoCorte(r.tadMm, RF.tadClassicoMm.valor) : num(r.tadMm, false), valorExato: medido ? r.tadMm : undefined, un, destaque: true, ajuda: ajTT('2.1-tad'),
      nota: medido ? `Baumgaertner, p. 1058 · confira o ápice e o diâmetro em cada vista` : 'em diâmetros do parafuso: digite o diâmetro real para ter mm', atencao: medido && r.tadMm > RF.tadClassicoMm.valor },
    { rot: 'Ponta-ápice na AP', val: num(r.apMm, medido), un, nota: 'escala pelas bordas do parafuso na AP' },
    { rot: 'Ponta-ápice no perfil', val: num(r.perfilMm, medido), un, nota: 'escala pelas bordas do parafuso no perfil', ajuda: ajTT('2.11-escala') },
    { rot: 'Ampliação perfil ÷ AP', val: fs(r.fatorAp / r.fatorPerfil, 2), nota: 'largura do parafuso no perfil sobre a da AP' },
  ]
}
/**
 * Plano automático × DHS real: em cada incidência, a ponta ideal fica no eixo do parafuso, a 8 mm do ápice (a mesma
 * regra do planejar sozinho; TAD do plano 16 mm, abaixo de 25), centro-centro. Só com o diâmetro real (mm).
 */
function compararDhs(p: Record<string, Vec>, mmPx: number, medido: boolean) {
  if (!medido) return null
  const diam = mmPx * dist(p.calA, p.calB), alvoMm = CATALOGO_TT.pontaApiceMm
  const ideal = (ponta: Vec, apice: Vec, bA: Vec, bB: Vec) => {
    const b = sub(bB, bA), n = Math.hypot(b.x, b.y), mmP = diam / n
    let u = vec(-b.y / n, b.x / n)
    if ((apice.x - ponta.x) * u.x + (apice.y - ponta.y) * u.y < 0) u = vec(-u.x, -u.y)
    const q = sub(apice, esc(u, alvoMm / mmP))
    return { q, difMm: dist(ponta, q) * mmP * Math.sign((q.x - ponta.x) * u.x + (q.y - ponta.y) * u.y) }
  }
  const ap = ideal(p.pontaAp, p.apiceAp, p.calA, p.calB), pf = ideal(p.pontaPf, p.apicePf, p.bordaPA, p.bordaPB), real = tadDhs(p, mmPx, true)
  const escolhas: Escolha[] = [
    { rot: 'Ponta do modelo', valor: `${alvoMm} mm do ápice`, fonte: null, regra: 'Centro-centro nas duas incidências por regra do modelo, sem fonte.' },
    { rot: 'TAD do plano', valor: `${2 * alvoMm} mm`, fonte: null, regra: `${alvoMm} mm na AP + ${alvoMm} mm no perfil por regra do modelo, sem fonte.` },
  ]
  return {
    desenho: (k: number) => <>{[[p.pontaAp, ap.q], [p.pontaPf, pf.q]].map(([a, b], i) => <g key={i} className="c-previa">
      <Traco a={a} b={b} k={k} cor={MOLDE.ciano} larg={1.4} tracejado />
      <circle cx={b.x} cy={b.y} r={5 * k} fill="none" stroke={MOLDE.ciano} strokeWidth={2 * k} style={{ pointerEvents: 'none' }} />
      <Etiqueta referencia={null} p={vec(b.x + (i ? -10 : 10) * k, b.y + 18 * k)} k={k} cor={MOLDE.ciano} fim={i === 1}>plano</Etiqueta></g>)}</>,
    itens: [
      { rot: 'TAD: plano × real', val: `${2 * alvoMm} · ${valorJuntoAoCorte(real.tadMm, RF.tadClassicoMm.valor)}`, un: 'mm', destaque: true, ref: 'Somente para a soma medida em AP e perfil, até 25 mm', fonte: 'Rockwood e Green 10ª ed., p. 2719 do PDF. Baumgaertner et al., 1995, p. 1058.', nota: 'O plano é regra do modelo, sem fonte · conferir', atencao: real.tadMm > RF.tadClassicoMm.valor },
      { rot: 'Real × plano (AP)', val: sinal(ap.difMm), un: 'mm', nota: '+ = a ponta real ficou aquém' },
      { rot: 'Real × plano (perfil)', val: sinal(pf.difMm), un: 'mm', nota: '+ = a ponta real ficou aquém' },
    ],
    escolhas,
  }
}
function extrasDhs(p: Record<string, Vec>, mmPx: number, k: number, _passo: string, _etapa: string, medido = false) {
  const r = tadDhs(p, mmPx, medido)
  return <>
    {/* rótulo para dentro do quadro: à direita na AP, à esquerda no perfil (a borda direita corta no celular) */}
    {([['pontaAp', 'apiceAp', r.apMm, false], ['pontaPf', 'apicePf', r.perfilMm, true]] as const).map(([a, b, v, fim]) => <g key={a}>
      <Traco a={p[a]} b={p[b]} k={k} cor="#fff" larg={1.2} tracejado />
      <Etiqueta referencia="sem" p={vec(p[b].x + (fim ? -10 : 10) * k, p[b].y - 6 * k)} k={k} fim={fim}>{num(v, medido)} {unid(medido)}</Etiqueta>
    </g>)}
  </>
}

// Colo do fêmur com três parafusos canulados, AP (outro paciente, quadril esquerdo pelo "L" da imagem). Recortada da
// fonte (colunas 230–1104, linhas 0–1059): saíram a data, a hora, o número de registro e a régua da borda.
const CAN = { w: 875, h: 1060 }
const CAN_INICIAL: Record<string, Vec> = {
  calA: vec(435, 346), calB: vec(425, 356),
  cabecaA: vec(305, 305), cabecaB: vec(415, 305), coloA: vec(432, 318), coloB: vec(357, 373),
  diafA: vec(474, 620), diafB: vec(490, 940), calcar: vec(397, 416), trocMenor: vec(388, 462),
  supE: vec(512, 427), supP: vec(342, 270), medE: vec(511, 452), medP: vec(326, 310), infE: vec(502, 475), infP: vec(333, 322),
}
function medidasCan(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const f = geoFemur(p), un = unid(medido), d = diamParafuso(p, mmPx, medido)
  const r = avaliarCanulados({ parafusos: [{ entrada: p.supE, ponta: p.supP }, { entrada: p.medE, ponta: p.medP }, { entrada: p.infE, ponta: p.infP }],
    mmPorPx: mmPx, diametroMm: d, corticalRef: [p.coloB, p.calcar], indiceReferencia: 2, cabeca: { centro: f.centro, raio: f.raio }, diafAlta: p.diafA, diafBaixa: p.diafB, trocanterMenor: p.trocMenor })
  return [
    { rot: 'Paralelismo', val: g(r.paralelismoMaxGraus), un: '°', destaque: true, nota: 'maior ângulo entre os parafusos (não depende da escala)', ajuda: ajCF('2.7-parafusos-canulados') },
    { rot: 'Inferior à cortical', val: num(r.bordaCorticalMm ?? NaN, medido), un, nota: 'borda do parafuso inferior ao calcar · sem limiar com fonte' },
    // listas de três valores: o cartão mostra o extremo e a nota traz os três (cabe no cartão a 390 px)
    { rot: 'Maior afastamento', val: num(Math.max(...r.espacamentoMm), medido), un, nota: `entre as entradas: ${r.espacamentoMm.map((v) => num(v, medido)).join(' · ')} (sup.–méd., sup.–inf., méd.–inf.)` },
    { rot: 'Ponta mais perto do contorno', val: num(Math.min(...(r.pontaSubcondralMm ?? [NaN])), medido), un, nota: `superior, médio, inferior: ${(r.pontaSubcondralMm ?? []).map((v) => num(v, medido)).join(' · ')}` },
    { rot: 'Entrada inferior', val: medido ? sinal(r.entradaAbaixoTrocanterMenorMm ?? NaN) : fs(r.entradaAbaixoTrocanterMenorMm ?? NaN, 2), un, nota: 'do trocânter menor, ao longo da diáfise; + = distal' },
    { rot: 'Colo-diáfise', val: g(anguloColoDiafise(f.centro, f.meioColo, p.diafA, p.diafB)), un: '°', ajuda: ajCF('2.5-ccd') },
  ]
}

/* rádio distal, rodada 20: pontos e etapas novos (o resto vem do módulo do PC, sem mudança) */
// Monfils, perfil a partir de x = 793. Projeção aproximada no lábio volar, com contornos sobrepostos.
// O primeiro marcador indica a direção da gota. A interseção com a diáfise é apenas o prolongamento.
const RD_EXTRA = { degA: vec(453, 698), degB: vec(457, 697), gotaBase: vec(1051, 647), gotaPonta: vec(1074, 618) }
const gotaDoExemplo = (p: Record<string, Vec>) =>
  p.gotaBase.x === RD_EXTRA.gotaBase.x && p.gotaBase.y === RD_EXTRA.gotaBase.y &&
  p.gotaPonta.x === RD_EXTRA.gotaPonta.x && p.gotaPonta.y === RD_EXTRA.gotaPonta.y
const RD_DEGRAU: Etapa = { titulo: 'Degrau (PA)', acao: 'Marque a borda articular mais distal de cada lado do traço. Se houver sobreposição, confira a imagem.', marcos: ['degA', 'degB'], vista: 'PA' }
// Perfil, na ordem: eixo → bordas (tilt e distância AP) → gota. Cada termo é explicado uma vez, em uma frase (Tales, 15/12/2026).
const RD_REF = REFERENCIAS_RADIO_DISTAL
const RD_EIXO_PERFIL: Etapa = { ...ETAPAS_RD[4], explica: ['Eixo do rádio: a linha pelo centro do canal da diáfise; os ângulos do perfil saem dele.'] }
const RD_BORDAS: Etapa = { ...ETAPAS_RD[5], acao: 'Marque as bordas volar e dorsal.', explica: [
  `Inclinação volar (tilt): quanto a superfície articular olha para a palma, medida entre a linha das duas bordas e a perpendicular ao eixo; normal ≈ ${RD_REF.tiltVolarGraus.valor}° volar.`,
  `Distância AP: o comprimento entre as duas bordas, de volar a dorsal; normal ≈ ${RD_REF.distanciaApMm.valor} mm.`] }
const RD_GOTA: Etapa = { titulo: 'Gota de lágrima (perfil)', acao: 'Marque o centro e a ponta do U no lado da palma.', marcos: ['gotaBase', 'gotaPonta'], vista: 'perfil', explica: [
  `O U fica no lábio volar da faceta do semilunar. A linha acompanha o osso sob a cartilagem. No exemplo há sobreposição. Confira o contorno antes de interpretar o ângulo de referência de ${RD_REF.anguloGotaLagrimaGraus.valor}°.`] }

// Radiografia cedida pelo autor (Tales, 14/12/2026), uso autorizado no site: transtrocantérica do fêmur ESQUERDO
// (à direita da imagem) com o lado são à esquerda, que serve de molde (colo-diáfise do lado são ≈ 126°).
// AP da pelve 1380×1045 e, ao lado, dois APs do quadril esquerdo (1392×895). Sem esfera: escala suposta.
const TTA = { ap: { w: 1380, h: 1045 }, qd: { x: 1420, w: 1392, h: 895 } }
/** Lado são do caso cedido (coordenadas da imagem cortada; a original tem x + 345): para o molde espelhado. */
export const TT_AUTOR_LADO_SAO = { centro: vec(345, 458), raio: 88, pontaTroc: vec(145, 415), cortLat: vec(92, 612), trocMenor: vec(275, 680), diafA: vec(147.5, 850), diafB: vec(139, 1000) }
const CFG_TT_AUTOR: Omit<Config, 'rotulos' | 'linhas'> = {
  rota: 'transtrocanterica', largura: TTA.qd.x + TTA.qd.w, altura: TTA.ap.h, versao: 'autor-v1', credito: 'RX: cedida pelo autor (Tales), uso autorizado',
  creditoLongo: 'Radiografias cedidas pelo autor (Tales, OrtoQuestões), uso autorizado no site; sem identificação (só os marcadores D e E); desenho por cima',
  imagens: [{ url: ativo('casos/transtrocanterica-esquerda-autor-ap.webp'), x: 0, w: TTA.ap.w, h: TTA.ap.h },
    { url: ativo('casos/transtrocanterica-esquerda-autor-quadril.webp'), x: TTA.qd.x, w: TTA.qd.w, h: TTA.qd.h }],
  inicial: {
    // 100 px = 25 mm só como escala estimada (0,25 mm/px: cabeça do lado são com 176 px ≈ 44 mm, diáfise 128 px ≈ 32 mm)
    calA: vec(40, 1010), calB: vec(140, 1010),
    cabecaA: vec(1031, 394), cabecaB: vec(919, 542), coloA: vec(1062, 448), coloB: vec(1098, 552), diafA: vec(1237, 750), diafB: vec(1294, 994),
    tuber: vec(1200, 470), pontaTroc: vec(1268, 438), cortLat: vec(1268, 660), calcarA: vec(1092, 562), calcarB: vec(1165, 640), tracoA: vec(1250, 500), tracoB: vec(1100, 640),
    // lado são (direito, à esquerda da imagem): cabeça c = (345,458), r = 88 (diâmetro na borda superolateral e inferomedial);
    // colo-diáfise ≈ 126°; diáfise por (147,5;850) e (139;1000)
    cabecaCA: vec(292, 388), cabecaCB: vec(398, 528), coloCA: vec(245, 469), coloCB: vec(293, 545), diafCA: vec(147.5, 850), diafCB: vec(139, 1000),
    // o molde do lado bom: ponta do trocânter e cortical lateral do lado são (TT_AUTOR_LADO_SAO)
    pontaTrocC: TT_AUTOR_LADO_SAO.pontaTroc, cortLatC: TT_AUTOR_LADO_SAO.cortLat,
    // largura da diáfise do lado são no nível do furo de bloqueio (corticais lateral e medial, y ≈ 1012): ~31 mm
    bloqLatC: vec(75, 1012), bloqMedC: vec(201, 1012),
  },
  etapas: [
    { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] },
    ETAPAS_TT[1], ETAPAS_TT[2], ETAPAS_TT[3],
    { titulo: 'Parede lateral', acao: 'Na AP, marque o tubérculo inominado (saliência lateral do trocânter maior), a ponta do trocânter maior e a cortical lateral abaixo do traço.', lado: 'fraturado', marcos: ['tuber', 'pontaTroc', 'cortLat'] },
    ETAPAS_TT[5], ETAPAS_TT[4],
    { ...ETAPAS_TT[6], acao: 'Marque o lado são (direito): cabeça, colo, diáfise, a ponta do trocânter maior e a cortical lateral. É o molde do planejamento.', marcos: [...ETAPAS_TT[6].marcos, 'pontaTrocC', 'cortLatC'] }, ETAPAS_TT[7],
  ],
  medidas: medidasTT, extras: extrasTT,
  implante: { ...IMPL_TT, inicial: { ponta: vec(917, 450), entrada: vec(1258, 446) }, opcoes: { tipo: 0, angulo: 125 }, foco: { x: 840, y: 330, w: 540, h: 715 }, focoLadoBom: { x: 0, y: 300, w: 1380, h: 745 } },
  semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é estimada (≈0,25 mm/px, pela cabeça do lado são com cerca de 44 mm). Os ângulos valem; os milímetros são aproximados.',
  orientacao: [{ p: vec(TTA.ap.w - 16, TTA.ap.h - 16), texto: 'AP da pelve', fim: true }, { p: vec(TTA.qd.x + TTA.qd.w - 16, TTA.qd.h - 16), texto: 'quadril esquerdo', fim: true }],
  foco: (e) => (e.lado === 'outro' ? { x: 0, y: 300, w: 520, h: 745 } : e.marcos.some((k) => k === 'calA') || !e.marcos.length ? { x: 0, y: 0, w: TTA.ap.w, h: TTA.ap.h }
    : e.marcos.includes('diafA') ? { x: 880, y: 380, w: 500, h: 665 } : { x: 840, y: 320, w: 540, h: 480 }),
  focoConferir: { x: 760, y: 300, w: 620, h: 745 },
  curto: (t) => t.replace('Eixo da diáfise', 'Diáfise').replace('Lado contralateral', 'Lado são').replace('Cabeça femoral', 'Cabeça'),
  comparar: { href: '#/transtrocanterica', rot: 'Outro caso: fratura à direita (Wikimedia Commons)' },
}

export const CFG: Record<string, Config> = {
  'radio-distal': {
    // rodada 20: degrau e afastamento articular no PA e gota de lágrima no perfil (pontos novos, olhando a imagem)
    rota: 'radio-distal', largura: EXEMPLO_RD.largura, altura: EXEMPLO_RD.altura, inicial: { ...INICIAL_RD, ...RD_EXTRA, ...RD_CORTICAIS }, credito: EXEMPLO_REAL_RD.credito.curto,
    etapas: [...ETAPAS_RD.slice(0, 4), RD_DEGRAU, RD_EIXO_PERFIL, RD_BORDAS, RD_GOTA, RD_ETAPA_CORTICAIS, ETAPAS_RD[6]],
    controlesMarcar: () => <ConfiabilidadeRD />,
    implante: IMPL_RD, rotImplante: 'Placa volar',
    outroLado: { chaves: ['eixoLA', 'eixoLB', 'bordaVolar', 'bordaDorsal', 'corVol', 'corDor', 'aguaVolar'], acao: 'No perfil do outro punho, marque o eixo, bordas volar e dorsal, corticais e limite proximal à linha d’água. O molde é feito nele.' },
    rotulos: { ...ROT_RD, degA: 'superfície, lado 1 do degrau', degB: 'superfície, lado 2 do degrau', gotaBase: 'gota de lágrima, centro proximal', gotaPonta: 'gota de lágrima, ponta', ...RD_ROT_CORTICAIS },
    imagens: (EXEMPLO_RD.vistas ?? []).map((v) => ({ url: v.url, x: v.x, w: v.largura, h: v.altura })),
    linhas: [['calA', 'calB', COR.calib], ['eixoA', 'eixoB', COR.marco], ['cantoUlnar', 'estiloide', COR.eixo], ['eixoLA', 'eixoLB', COR.marco], ['bordaVolar', 'bordaDorsal', COR.eixo], ['degA', 'degB', COR.traco], ['gotaBase', 'gotaPonta', COR.traco], ['corVol', 'corDor', CINZA]],
    // medidas pelo núcleo do PC (nucleo/radioDistal.ts), sem recalcular na tela; eixos orientados de proximal (A) para distal (B)
    medidas: (p, mmPx) => {
      const pa: Eixo = { prox: p.eixoA, dist: p.eixoB }, perfil: Eixo = { prox: p.eixoLA, dist: p.eixoLB }
      const incl = inclinacaoRadial(pa, p.cantoUlnar, p.estiloide), alt = alturaRadial(pa, p.estiloide, p.cabecaUlna, mmPx)
      const vu = varianciaUlnar(pa, p.cantoUlnar, p.cabecaUlna, mmPx), tilt = tiltVolar(perfil, p.bordaVolar, p.bordaDorsal)
      const dg = degrauEGapRadioDistal(pa, p.degA, p.degB, mmPx), gota = anguloGotaLagrima(perfil, p.gotaBase, p.gotaPonta), dap = distanciaAP(p.bordaVolar, p.bordaDorsal, mmPx)
      const a = (id: string) => aj('radio-distal', id)
      // valor com o normal ao lado; o normal só com a fonte do núcleo (REFERENCIAS_RADIO_DISTAL), sempre "conferir"
      const R = REFERENCIAS_RADIO_DISTAL, fonte = (f: string) => f.split(' ')[0]
      return [
        { rot: 'Inclinação radial', val: g(incl), un: '°', destaque: true, nota: `normal ≈ ${R.inclinacaoRadialGraus.valor}° (${fonte(R.inclinacaoRadialGraus.fonte)}, conferir)`, ajuda: a('2.1-inclinacao-radial') },
        { rot: 'Altura radial', val: g(alt.mm), un: 'mm', nota: `normal ≈ ${R.alturaRadialMm.valor} mm (${fonte(R.alturaRadialMm.fonte)}, conferir)`, ajuda: a('2.2-altura-radial') },
        { rot: 'Variância ulnar', val: Number.isFinite(vu.mm) ? `${vu.mm > 0 ? '+' : ''}${f1(vu.mm)}` : '—', un: 'mm', nota: `${vu.px > 0 ? 'ulna mais distal' : vu.px < 0 ? 'ulna mais proximal' : 'mesmo nível'} · normal ≈ ${f1(R.varianciaUlnarMm.valor)} mm (GR15, conferir)`, ajuda: a('2.3-variancia-ulnar') },
        // convenção do núcleo: positivo = borda dorsal mais distal (inclinação volar, o normal); negativo = inclinação dorsal
        { rot: 'Inclinação no perfil', val: Number.isFinite(tilt) ? f1(Math.abs(tilt)) : '—', un: Number.isFinite(tilt) ? (tilt < 0 ? '° dorsal' : '° volar') : '°', nota: `normal ≈ ${R.tiltVolarGraus.valor}° volar (${fonte(R.tiltVolarGraus.fonte)}, conferir)`, ajuda: a('2.4-tilt-volar') },
        { rot: 'Degrau articular', val: g(dg.degrauMm), un: 'mm', ajuda: a('2.5-degrau-articular'), atencao: dg.degrauMm > R.degrauArticularMm.valor,
          nota: 'Paralelo ao eixo do rádio. Watson et al., 2016, fig. 1c. Conferir os limites após a redução.' },
        { rot: 'Afastamento articular', val: g(dg.gapMm), valorExato: dg.gapMm, un: 'mm', ajuda: a('2.6-gap-articular'),
          nota: 'Perpendicular ao eixo do rádio. Watson et al., 2016, fig. 1c. Conferir.' },
        { rot: 'Gota de lágrima', val: g(gota), un: '°', ajuda: a('2.7-gota-de-lagrima'), atencao: !!gotaLagrimaForaDoNormal(gota), nota: `${gotaDoExemplo(p) ? 'Traçado aproximado do exemplo. Contornos sobrepostos, conferir. ' : ''}normal ≈ ${R.anguloGotaLagrimaGraus.valor}° (${fonte(R.anguloGotaLagrimaGraus.fonte).replace(';', '')}, conferir)${gotaLagrimaForaDoNormal(gota) ? ` · fora de ±${GOTA_TOLERANCIA_GRAUS}° (regra do modelo, sem fonte)` : ''}` },
        { rot: 'Distância AP', val: g(dap.mm), un: 'mm', ajuda: a('2.8-distancia-anteroposterior'), nota: `normal ≈ ${R.distanciaApMm.valor} mm (${fonte(R.distanciaApMm.fonte)}, conferir)`, mais: 'entre as bordas volar e dorsal do perfil · aumenta no cisalhamento da faceta' },
      ]
    },
    // rótulos do perfil (Tales, 15/12/2026): "Bordas (tilt)" e "Gota de lágrima" fora do osso, do lado volar, com um traço até
    // a linha; ao terminar a etapa, o número medido com o normal. Só exibição: as contas são as do núcleo, as mesmas dos cartões.
    rotuloLinha: (titulo, p, mmPx) => {
      if (titulo !== 'Bordas (perfil)' && titulo !== 'Gota de lágrima (perfil)') return undefined
      const perfil: Eixo = { prox: p.eixoLA, dist: p.eixoLB }
      // o lado volar do perfil (para onde o osso termina); o texto vai para além dele, fora do osso
      const dir = p.bordaVolar.x >= p.bordaDorsal.x ? 1 : -1, xFora = (k: number) => (dir > 0 ? Math.max(p.bordaVolar.x, p.gotaPonta.x) : Math.min(p.bordaVolar.x, p.gotaPonta.x)) + dir * 16 * k
      if (titulo === 'Bordas (perfil)') {
        const tilt = tiltVolar(perfil, p.bordaVolar, p.bordaDorsal), dap = distanciaAP(p.bordaVolar, p.bordaDorsal, mmPx)
        const sub = [Number.isFinite(tilt) ? `${f1(Math.abs(tilt))}° ${tilt < 0 ? 'dorsal' : 'volar'}` : '—',
          `AP ${Number.isFinite(dap.mm) ? g(dap.mm) : '—'} mm`]
        return { texto: 'Bordas (tilt)', sub, ancora: (k) => ({ p: vec(xFora(k), p.bordaVolar.y + 20 * k), fim: dir < 0, alvo: p.bordaVolar }) }
      }
      const gota = anguloGotaLagrima(perfil, p.gotaBase, p.gotaPonta)
      return { texto: 'Gota de lágrima', sub: [`${Number.isFinite(gota) ? f1(gota) : '—'}°`, ...(gotaDoExemplo(p) ? ['aproximado · conferir'] : [])],
        ancora: (k) => ({ p: vec(xFora(k), p.gotaPonta.y + 14 * k), fim: dir < 0, alvo: p.gotaPonta }) }
    },
    figuraDica: (titulo, num) => titulo === 'Gota de lágrima (perfil)' ? <FiguraPerfilRD qual="gota" compacta numeros={[num('gotaBase') ?? 1, num('gotaPonta') ?? 2]} />
      : titulo === 'Bordas (perfil)' ? <FiguraPerfilRD qual="bordas" compacta numeros={[num('bordaVolar') ?? 1, num('bordaDorsal') ?? 2]} /> : undefined,
    foco: (e) => (e.titulo === 'Corticais (perfil)' ? { x: 800, y: 560, w: 400, h: 560 } : e.titulo === 'Bordas (perfil)' || e.titulo === 'Gota de lágrima (perfil)' ? { x: 810, y: 470, w: 470, h: 420 } : e.titulo === 'Degrau (PA)' ? { x: 260, y: 560, w: 400, h: 260 } : e.vista === 'perfil' ? { x: 793, y: 0, w: 599, h: 1600 } : e.vista === 'PA' ? { x: 0, y: 0, w: 769, h: 1600 } : undefined),
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é estimada (≈0,11 mm/px, pelo tamanho típico do punho adulto). Os ângulos valem; os milímetros são aproximados.',
    // perfil do punho esquerdo: dorsal à esquerda (o carpo desviado para lá), volar à direita (eminência tenar e pisiforme)
    orientacao: [{ p: vec(845, 870), texto: 'dorsal' }, { p: vec(1150, 870), texto: 'volar', fim: true }],
    seloOrientacao: { vista: 'perfil', texto: 'Perfil: dorsal ◀ ▶ volar' },
    metades: (EXEMPLO_RD.vistas ?? []).slice(0, 2).map((v, i) => ({ id: i ? 'perfil' : 'PA', rotulo: i ? 'Perfil' : 'PA', x: v.x, w: v.largura })),
    curto: (t) => ({ 'Eixo do rádio (PA)': 'Eixo PA', 'Superfície articular (PA)': 'Articular', 'Cabeça da ulna (PA)': 'Ulna', 'Eixo do rádio (perfil)': 'Eixo perfil', 'Bordas (perfil)': 'Bordas', 'Degrau (PA)': 'Degrau', 'Gota de lágrima (perfil)': 'Gota' } as Record<string, string>)[t] ?? t,
  },
  tornozelo: {
    rota: 'tornozelo', largura: EXEMPLO_TZ.largura, altura: EXEMPLO_TZ.altura, inicial: { ...INICIAL_TZ, ...TZ_EXTRA, ...TZ_CORTICAIS }, credito: EXEMPLO_REAL_TZ.credito.curto,
    outroLado: { chaves: ['plafondA', 'plafondB', 'fibLatP', 'fibLat', 'malLat', 'tfA', 'tfB', 'fibMed', 'tibMed'], acao: 'No outro tornozelo: plafond, a fíbula (cortical lateral, ponta do maléolo, bordas medial) e a cortical medial da tíbia. O molde é feito nele.' },
    etapas: [
      ETAPAS_TZ[0], ETAPAS_TZ[1], ETAPAS_TZ[2], ETAPAS_TZ[3],
      { titulo: 'Sindesmose', acao: 'A 1 cm do plafond: borda medial da fíbula, incisura, tubérculo anterior e borda lateral da fíbula.', marcos: ['tfA', 'tfB', 'tubAnt', 'fibLat'] },
      { titulo: 'Maléolos', acao: 'Pontas dos dois maléolos e o processo lateral do tálus.', marcos: ['malLat', 'malMed', 'procLat'] },
      ETAPAS_TZ[5],
      { titulo: 'Fíbula', acao: 'Acima do traço: a borda medial da fíbula e a cortical lateral dela; e a cortical medial da tíbia a 2 a 3 cm do plafond.', marcos: ['fibMed', 'fibLatP', 'tibMed'] },
      ETAPAS_TZ[6],
    ],
    imagens: [{ url: EXEMPLO_TZ.url, x: 0, w: EXEMPLO_TZ.largura, h: EXEMPLO_TZ.altura }],
    rotulos: { ...TZ_ROT_CORTICAIS, fibMed: 'borda medial da fíbula, acima', placaA: 'placa, ponta distal', placaB: 'placa, direção', sindA: 'sindesmose, entrada', sindB: 'sindesmose, saída', tubAnt: 'tubérculo anterior da tíbia, borda lateral', fibLat: 'borda lateral da fíbula', malLat: 'ponta do maléolo lateral', malMed: 'ponta do maléolo medial', procLat: 'processo lateral do tálus' },
    linhas: [['calA', 'calB', COR.calib], ['plafondA', 'plafondB', COR.eixo], ['domoA', 'domoB', COR.eixo], ['cecA', 'cecB', COR.marco], ['tfA', 'tfB', COR.marco], ['fibLat', 'tubAnt', CINZA], ['tracoA', 'tracoB', COR.traco], ['fibLat', 'fibLatP', CINZA]],
    medidas: medidasTZ, extras: extrasTZ, implante: IMPL_TZ_PLANO,
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : e.titulo === 'Maléolos' ? { x: 40, y: 560, w: 720, h: 400 } : e.titulo === 'Fíbula' ? { x: 40, y: 220, w: 680, h: 600 } : e.titulo.startsWith('Traço') ? { x: 40, y: 300, w: 480, h: 500 } : { x: 100, y: 470, w: 560, h: 420 }),
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é estimada (≈0,11 mm/px, suposta). Os ângulos valem; os milímetros são aproximados.',
    curto: (t) => t.replace('Plafond tibial', 'Plafond').replace('Cúpula do tálus', 'Tálus').replace('Espaço medial', 'Medial').replace('Traço da fíbula', 'Traço'),
    classificacoes: [
      { nome: 'Weber', pergunta: 'Onde está o traço da fíbula em relação à sindesmose?', opcoes: [
        { v: 'A', criterio: 'abaixo da sindesmose' }, { v: 'B', criterio: 'no nível da sindesmose' }, { v: 'C', criterio: 'acima da sindesmose' }] },
      { nome: 'Lauge-Hansen', pergunta: 'Posição do pé e força, pelos achados (reprodutibilidade limitada).', opcoes: [
        { v: 'SA', criterio: 'supinação-adução: fíbula transversa abaixo do plafond; medial vertical' },
        { v: 'SER', criterio: 'supinação-rotação externa: fíbula oblíqua no nível da sindesmose' },
        { v: 'PA', criterio: 'pronação-abdução: fíbula transversa ou cominuta acima; medial transverso' },
        { v: 'PER', criterio: 'pronação-rotação externa: fíbula alta, acima da sindesmose' }] },
    ],
  },
  transtrocanterica: {
    rota: 'transtrocanterica', largura: EXEMPLO_TT.largura, altura: EXEMPLO_TT.altura, inicial: { ...INICIAL_TT, ...TT_EXTRA, pontaTrocC: vec(1352, 333), cortLatC: vec(1352, 640) }, credito: EXEMPLO_REAL_TT.credito.curto,
    etapas: [
      ETAPAS_TT[0], ETAPAS_TT[1], ETAPAS_TT[2], ETAPAS_TT[3],
      { titulo: 'Parede lateral', acao: 'Na AP, marque o tubérculo inominado (saliência lateral do trocânter maior), a ponta do trocânter maior e a cortical lateral abaixo do traço.', lado: 'fraturado', marcos: ['tuber', 'pontaTroc', 'cortLat'] },
      ...[ETAPAS_TT[5], ETAPAS_TT[4], ETAPAS_TT[6], ETAPAS_TT[7]].map((e) => (e.lado === 'outro'
        ? { ...e, acao: 'Marque o outro lado (lado bom): cabeça, colo, diáfise, a ponta do trocânter maior e a cortical lateral. O molde é feito nele.', marcos: [...e.marcos, 'pontaTrocC', 'cortLatC'] } : e)),
    ],
    imagens: [{ url: EXEMPLO_TT.url, x: 0, w: EXEMPLO_TT.largura, h: EXEMPLO_TT.altura }],
    rotulos: { tuber: 'tubérculo inominado', pontaTroc: 'ponta do trocânter maior', cortLat: 'cortical lateral da diáfise', ponta: 'ponta do parafuso cefálico', entrada: 'entrada da haste',
      cabecaA: 'cabeça, borda superolateral', cabecaB: 'cabeça, borda inferomedial', coloA: 'colo, cortical superior', coloB: 'colo, cortical inferior', diafA: 'diáfise, ponto alto', diafB: 'diáfise, ponto baixo',
      calcarA: 'cortical medial, proximal', calcarB: 'cortical medial, distal', cabecaCA: 'outro lado: cabeça, borda 1', cabecaCB: 'outro lado: cabeça, borda 2', coloCA: 'outro lado: colo superior',
      coloCB: 'outro lado: colo inferior', diafCA: 'outro lado: diáfise alta', diafCB: 'outro lado: diáfise baixa', pontaTrocC: 'outro lado: ponta do trocânter maior', cortLatC: 'outro lado: cortical lateral da diáfise' },
    linhas: [['calA', 'calB', COR.calib], ['cabecaA', 'cabecaB', COR.eixo], ['coloA', 'coloB', COR.eixo], ['diafA', 'diafB', COR.marco], ['calcarA', 'calcarB', COR.marco], ['tracoA', 'tracoB', COR.traco],
      ['cabecaCA', 'cabecaCB', CINZA], ['coloCA', 'coloCB', CINZA], ['diafCA', 'diafCB', CINZA]],
    medidas: medidasTT, extras: extrasTT, implante: IMPL_TT,
    foco: (e) => (e.lado === 'outro' ? { x: 950, y: 220, w: 484, h: 867 } : e.marcos.some((k) => k === 'calA') || !e.marcos.length ? undefined
      : e.marcos.includes('diafA') ? { x: 0, y: 380, w: 420, h: 707 } : { x: 0, y: 250, w: 470, h: 470 }),
    curto: (t) => t.replace('Eixo da diáfise', 'Diáfise').replace('Lado contralateral', 'Outro lado').replace('Cabeça femoral', 'Cabeça'),
    comparar: { href: '#/transtrocanterica?caso=dhs-pos', rot: 'Comparar com um pós-operatório real (DHS, AP e perfil, TAD)' },
    classificacoes: [
      { nome: 'AO/OTA 31A', ajuda: ajTT('2.5-lwt'), pergunta: 'Pelo traço e pela parede lateral (medida acima).', opcoes: [
        { v: 'A1', criterio: 'pertrocantérica com parede lateral íntegra acima de 20,5 mm' },
        { v: 'A2', criterio: 'pertrocantérica multifragmentar; parede lateral de 20,5 mm ou menos' },
        { v: 'A3', criterio: 'intertrocantérica: traço reverso ou transverso' }] },
    ],
  },
  'colo-femur': {
    rota: 'colo-femur', largura: CF_AX.x + CF_AX.w, altura: CF_AP.h, inicial: CF_INICIAL, versao: 'r22', credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0',
    creditoLongo: 'Radiografias: Hellerhoff, "Mediale Schenkelhalsfraktur links 83W - CR ap - 001" e "Mediale Schenkelhalsfraktur links 83W - CR Huefte axial - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; desenho por cima sob a mesma licença',
    imagens: [{ url: ativo('casos/colo-femur-esquerdo-ap.jpg'), x: 0, w: CF_AP.w, h: CF_AP.h }, { url: ativo('casos/colo-femur-esquerdo-axial.jpg'), x: CF_AX.x, w: CF_AX.w, h: CF_AX.h }],
    etapas: [
      { ...ETAPAS_TT[0], vista: 'AP' }, { ...ETAPAS_TT[1], vista: 'AP' }, { ...ETAPAS_TT[2], vista: 'AP' }, { ...ETAPAS_TT[3], vista: 'AP' },
      { titulo: 'Traço', acao: 'AP de quadril. Una as pontas superior e inferior do traço. A referência é perpendicular à diáfise.', marcos: ['tracoA', 'tracoB'], vista: 'AP' },
      { titulo: 'Calcar', acao: 'Cortical inferior do colo (calcar), o trocânter menor e um ponto na cortical lateral.', marcos: ['calcar', 'trocMenor', 'cortLat'], vista: 'AP' },
      { titulo: 'Outro lado', acao: 'Lado bom: duas bordas da cabeça, o colo (superior e inferior) e a diáfise (alta e baixa) do outro quadril. O plano sozinho mira o colo-diáfise dele.', marcos: ['cabecaCA', 'cabecaCB', 'coloCA', 'coloCB', 'diafCA', 'diafCB'], vista: 'AP', lado: 'outro' },
      { titulo: 'Cabeça (axial)', acao: 'Três pontos no contorno da cabeça, longe do colo.', marcos: ['cabAx1', 'cabAx2', 'cabAx3'], vista: 'axial' },
      { titulo: 'Colo (axial)', acao: 'Perfil cruzado. Marque a parte mais estreita e dois cortes paralelos, um de cada lado. No estudo, a distância ao central foi de 5 mm.', marcos: ['colAntM', 'colPostM', 'colAnt1', 'colPost1', 'colAnt2', 'colPost2'], vista: 'axial' },
      { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
    ],
    rotulos: { calcar: 'calcar', trocMenor: 'trocânter menor', cortLat: 'cortical lateral da diáfise', infE: 'parafuso inferior, entrada', infP: 'parafuso inferior, ponta', supE: 'parafuso superior, entrada', supP: 'parafuso superior, ponta',
      cabAx1: 'axial: contorno da cabeça 1', cabAx2: 'axial: contorno da cabeça 2', cabAx3: 'axial: contorno da cabeça 3',
      cabecaCA: 'outro lado: cabeça, borda 1', cabecaCB: 'outro lado: cabeça, borda 2', coloCA: 'outro lado: colo superior', coloCB: 'outro lado: colo inferior', diafCA: 'outro lado: diáfise alta', diafCB: 'outro lado: diáfise baixa',
      colAntM: 'axial: colo, anterior no centro', colPostM: 'axial: colo, posterior no centro',
      colAnt1: 'axial: colo, borda anterior (corte 1)', colPost1: 'axial: colo, borda posterior (corte 1)', colAnt2: 'axial: colo, borda anterior (corte 2)', colPost2: 'axial: colo, borda posterior (corte 2)' },
    linhas: [['calA', 'calB', COR.calib], ['cabecaA', 'cabecaB', COR.eixo], ['coloA', 'coloB', COR.eixo], ['diafA', 'diafB', COR.marco], ['coloB', 'calcar', COR.marco], ['tracoA', 'tracoB', COR.traco],
      ['colAntM', 'colPostM', COR.marco], ['colAnt1', 'colPost1', COR.marco], ['colAnt2', 'colPost2', COR.marco], ['cabecaCA', 'cabecaCB', CINZA], ['coloCA', 'coloCB', CINZA], ['diafCA', 'diafCB', CINZA]],
    medidas: (p, _m, _med, o) => medidasCF(p, o), implante: IMPL_CF, extras: extrasCF, opcoes: { ant: 0 },
    controlesMarcar: (o, set) => <>
      <SegP cheio pergunta="Já confirmou qual borda é a anterior?" opcoes={[{ v: 0, r: 'A confirmar' }, { v: 1, r: 'Confirmei as bordas' }]} valor={o.ant ?? 0} aoMudar={(v) => set({ ...o, ant: v })} />
      <p className="v-nota">Confira a orientação no exame original. Se as bordas estiverem trocadas, corrija os pontos em Marcar. Sem identificação segura, deixe a confirmar. A escala da AP não calibra o perfil.</p>
    </>,
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,33 mm/px, suposta). Os ângulos valem; os milímetros são aproximados.',
    seloOrientacao: { vista: 'axial', texto: 'Axial · sem marcador de orientação' },
    orientacao: [{ p: vec(CF_AP.w - 16, CF_AP.h - 16), texto: 'AP · quadril esquerdo', fim: true }, { p: vec(CF_AX.x + CF_AX.w - 16, CF_AP.h - 16), texto: 'axial', fim: true }],
    foco: (e) => (e.vista === 'axial' ? { x: CF_AX.x + 200, y: 110, w: 400, h: 520 } : e.lado === 'outro' ? { x: 80, y: 400, w: 440, h: 717 } : e.marcos.some((k) => k === 'calA') || !e.marcos.length ? undefined
      : e.marcos.includes('diafA') ? { x: 940, y: 400, w: 440, h: 717 } : { x: 960, y: 380, w: 420, h: 460 }),
    curto: (t) => t.replace('Eixo da diáfise', 'Diáfise').replace('Cabeça femoral', 'Cabeça').replace(' (axial)', ' axial'),
    comparar: { href: '#/colo-femur?caso=canulados-pos', rot: 'Comparar com um pós-operatório real (canulados)' },
    classificacoes: [
      { nome: 'Garden', ajuda: ajCF('2.1-garden-desvio'), pergunta: 'Compare o desvio e as trabéculas na AP. A concordância melhora ao distinguir sem e com desvio (κ de 0,31 para 0,52, van Embden et al., 2012, p. 405).', opcoes: [
        { v: 'I', criterio: 'incompleta ou impactada em valgo' }, { v: 'II', criterio: 'completa, sem desvio' },
        { v: 'III', criterio: 'completa, desvio parcial: trabéculas desalinhadas' }, { v: 'IV', criterio: 'completa, desvio total: trabéculas da cabeça paralelas às do acetábulo' }] },
      { nome: 'Pauwels', ajuda: ajCF('2.3-pauwels'), pergunta: 'Ângulo modificado, pela perpendicular à diáfise. Confira a rotação e o traço (ICC entre observadores de 0,675 no pré-operatório, Ruangsillapanan et al., 2023, p. 1290).', opcoes: [
        { v: 'I', criterio: 'menos de 30°' }, { v: 'II', criterio: 'de 30 a 50°' }, { v: 'III', criterio: 'mais de 50°' }] },
    ],
  },
  'colo-femur:canulados-pos': {
    rota: 'colo-femur', largura: CAN.w, altura: CAN.h, inicial: CAN_INICIAL, credito: 'RX: Sjoehest, Wikimedia Commons, CC BY-SA 3.0',
    creditoLongo: 'Radiografia: Sjoehest, "Shf medial verschraubt.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; recortada (sem data, hora nem registro) e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/colo-femur-canulados-pos-ap.jpg'), x: 0, w: CAN.w, h: CAN.h }],
    escalaParafuso: { frase: 'Leve os pontos azuis às bordas do parafuso de cima e digite o diâmetro dele.', nota: 'Diâmetro na descrição cirúrgica ou no catálogo. Sem ele, as distâncias saem em diâmetros do parafuso.' },
    etapas: [
      { titulo: 'Calibrar', acao: 'Bordas do parafuso superior.', marcos: ['calA', 'calB'] },
      { ...ETAPAS_TT[1] }, { ...ETAPAS_TT[2] }, { ...ETAPAS_TT[3] },
      { titulo: 'Calcar', acao: 'Cortical inferior do colo (calcar) e o trocânter menor.', marcos: ['calcar', 'trocMenor'] },
      { titulo: 'Parafusos', acao: 'Entrada (cabeça do parafuso) e ponta dos três parafusos: superior, médio e inferior.', marcos: ['supE', 'supP', 'medE', 'medP', 'infE', 'infP'] },
      { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
    ],
    rotulos: { calA: 'parafuso superior, borda 1', calB: 'parafuso superior, borda 2', calcar: 'calcar', trocMenor: 'trocânter menor', supE: 'parafuso superior, entrada', supP: 'parafuso superior, ponta',
      medE: 'parafuso médio, entrada', medP: 'parafuso médio, ponta', infE: 'parafuso inferior, entrada', infP: 'parafuso inferior, ponta' },
    linhas: [['calA', 'calB', COR.calib], ['cabecaA', 'cabecaB', COR.eixo], ['coloA', 'coloB', COR.eixo], ['diafA', 'diafB', COR.marco], ['coloB', 'calcar', COR.marco],
      ['supE', 'supP', MOLDE.ciano], ['medE', 'medP', MOLDE.ciano], ['infE', 'infP', MOLDE.ciano]],
    medidas: medidasCan, focoConferir: { x: 230, y: 200, w: 420, h: 480 },
    extras: (p, _m, k, passo, etapa) => { const f = geoFemur(p); return passo !== 'marcar' || etapa === 'Cabeça femoral' || etapa === 'Parafusos' ? <Molde d={caminhoCirculo(f.centro, f.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado /> : null },
    foco: (e) => (e.marcos.includes('diafA') ? { x: 230, y: 200, w: 420, h: 820 } : { x: 230, y: 200, w: 380, h: 340 }),
    curto: (t) => t.replace('Eixo da diáfise', 'Diáfise').replace('Cabeça femoral', 'Cabeça'),
    comparar: { href: '#/colo-femur', rot: 'Voltar ao caso pré-operatório (AP e axial)' },
  },
  'transtrocanterica:dhs-pos': {
    rota: 'transtrocanterica', largura: DHS.pf.x + DHS.pf.w, altura: DHS.ap.h, inicial: DHS_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0',
    creditoLongo: 'Radiografia: Hellerhoff, "Dynamische Hueftschraube mit Antirotationsschraube 83M - CR 2 Ebenen - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; cortada em AP e perfil e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/transtrocanterica-dhs-pos-ap.jpg'), x: 0, w: DHS.ap.w, h: DHS.ap.h }, { url: ativo('casos/transtrocanterica-dhs-pos-perfil.jpg'), x: DHS.pf.x, w: DHS.pf.w, h: DHS.pf.h }],
    escalaParafuso: { frase: 'Leve os pontos azuis às bordas da parte lisa do parafuso, na AP, e digite o diâmetro dela.', nota: 'Sem o diâmetro, a distância ponta-ápice sai em diâmetros do parafuso (cada incidência pela largura do parafuso nela).' },
    etapas: [
      { titulo: 'Calibrar', acao: 'AP do quadril operado. Marque a largura do parafuso cefálico perpendicular ao eixo e informe o diâmetro real desse trecho.', marcos: ['calA', 'calB'], vista: 'AP' },
      { titulo: 'Ponta e ápice (AP)', acao: 'Na AP, marque o centro da ponta. Siga o eixo do colo pelo centro da cabeça até o osso subcondral.', marcos: ['pontaAp', 'apiceAp'], vista: 'AP' },
      { titulo: 'Bordas (perfil)', acao: 'Perfil verdadeiro. Marque a largura do mesmo trecho do parafuso, perpendicular ao eixo.', marcos: ['bordaPA', 'bordaPB'], vista: 'perfil' },
      { titulo: 'Ponta e ápice (perfil)', acao: 'No perfil, marque o centro da ponta e o ápice subcondral no eixo do colo.', marcos: ['pontaPf', 'apicePf'], vista: 'perfil' },
      { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
    ],
    rotulos: { calA: 'parafuso na AP, borda 1', calB: 'parafuso na AP, borda 2', pontaAp: 'AP: ponta do parafuso', apiceAp: 'AP: ápice da cabeça',
      bordaPA: 'perfil: parafuso, borda 1', bordaPB: 'perfil: parafuso, borda 2', pontaPf: 'perfil: ponta do parafuso', apicePf: 'perfil: ápice da cabeça' },
    linhas: [['calA', 'calB', COR.calib], ['bordaPA', 'bordaPB', COR.calib]],
    medidas: medidasDhs, extras: extrasDhs, focoConferir: 'tudo', compararAuto: compararDhs,
    orientacao: [{ p: vec(16, 930), texto: 'AP' }, { p: vec(DHS.pf.x + DHS.pf.w - 16, 930), texto: 'perfil', fim: true }],
    foco: (e) => (e.vista === 'perfil' ? { x: DHS.pf.x + 150, y: 20, w: 330, h: 360 } : e.vista === 'AP' ? { x: 230, y: 20, w: 340, h: 360 } : undefined),
    curto: (t) => t.replace('Ponta e ápice', 'Ponta').replace(' (AP)', ' AP').replace(' (perfil)', ' perfil'),
    comparar: { href: '#/transtrocanterica', rot: 'Voltar ao caso pré-operatório (planejar)' },
  },
  ...CFG_R10,
  ...CFG_R12B,
  ...CFG_MAO,
  ...CFG_CORA,
  ...CFG_R14,
  ...CFG_PE,
  ...CFG_QUADRIL_INFANTIL,
  ...CFG_R19,
  ...CFG_R20,
}

// os mesmos rótulos e linhas do caso principal da transtrocantérica
CFG['transtrocanterica:esquerda'] = { ...CFG_TT_AUTOR, rotulos: CFG.transtrocanterica.rotulos, linhas: CFG.transtrocanterica.linhas }

// Caso do autor com pré E pós (haste 11 × 170, parafuso cefálico de 85 mm): `?caso=esquerda-pos`. Escalas, marcos e contas em ttSuprimed.ts.
export const CHAVE_TTS = 'transtrocanterica:esquerda-pos'
const ESC_PRE_TTS = escalaDoPre(estimativasEscalaPos().adotada.mmPx)
CFG[CHAVE_TTS] = {
  rota: 'transtrocanterica', largura: TTS_PRE.qd.x + TTS_PRE.qd.w, altura: TTS_PRE.ap.h, versao: 'suprimed-v1', credito: 'RX: cedida pelo autor (Tales), uso autorizado',
  creditoLongo: 'Radiografias do autor (Tales, OrtoQuestões), autorizadas como exemplo no site; sem identificação (só os marcadores D e E); desenho por cima',
  imagens: [{ url: URL_PRE_AP, x: 0, w: TTS_PRE.ap.w, h: TTS_PRE.ap.h }, { url: URL_PRE_QD, x: TTS_PRE.qd.x, w: TTS_PRE.qd.w, h: TTS_PRE.qd.h }],
  inicial: {
    ...PRE_MARCOS,
    // plano do módulo (lado são como molde, haste curta de 135°): pontas do parafuso e entradas, fraturado e são
    ponta: vec(724.86, 373.11), entrada: vec(877.79, 388.67), pontaC: vec(280.38, 379.83), entradaC: vec(128, 400),
  },
  etapas: [
    { titulo: 'Calibrar', acao: 'A escala do pré vem da cabeça femoral direita (sã).', marcos: ['calA', 'calB'] },
    ETAPAS_TT[1], ETAPAS_TT[2], ETAPAS_TT[3],
    { titulo: 'Parede lateral', acao: 'Na AP, marque o tubérculo inominado (saliência lateral do trocânter maior), a ponta do trocânter maior e a cortical lateral abaixo do traço.', lado: 'fraturado', marcos: ['tuber', 'pontaTroc', 'cortLat'] },
    ETAPAS_TT[5], ETAPAS_TT[4],
    { ...ETAPAS_TT[6], acao: 'Marque o lado são (direito): cabeça, colo, diáfise, a ponta do trocânter maior e a cortical lateral no nível do parafuso. É o molde do planejamento.', marcos: [...ETAPAS_TT[6].marcos, 'pontaTrocC', 'cortLatC'] }, ETAPAS_TT[7],
  ].map((e) => ({ ...e, vista: 'AP' })),
  medidas: medidasTT, extras: extrasTT,
  implante: { ...IMPL_TT,
    inicial: { ponta: vec(724.86, 373.11), entrada: vec(877.79, 388.67) },
    // do caso: haste Suprimed 11 × 170 mm (Ø proximal ≈ 16 mm medido no pós), parafuso cefálico de 85 mm, ângulo do módulo (135°, o mais próximo do colo-diáfise são)
    opcoes: { tipo: 0, angulo: 135, reducao: 15.03, reducaoPlano: 15.03, folga: 3.16, folgaSao: 3.16, ladoBom: 1, reserva: 0, espelhar: 0, hasteCurtaMm: 170, hasteDistMm: 11, hasteProxMm: 16, cefalicoMm: 85 },
    foco: { x: 640, y: 300, w: 343, h: 429 }, focoLadoBom: { x: 0, y: 260, w: 983, h: 469 } },
  regua: { pronta: true, mm: ESC_PRE_TTS.cabecaMm, rot: 'Diâmetro da cabeça direita (mm)',
    frase: 'Os pontos azuis estão nas bordas da cabeça femoral direita (a sã). O diâmetro dela vem do pós, calibrado pela haste.',
    nota: `Escala do pré: a cabeça direita mede ${ESC_PRE_TTS.cabecaPosPx} px no pós (${f1(ESC_PRE_TTS.cabecaMm)} mm, pela haste de 11 mm) e ${f1(ESC_PRE_TTS.cabecaPrePx)} px no pré: ${fs(ESC_PRE_TTS.mmPx, 3)} mm/px, ±${fs(ESC_PRE_TTS.incertezaRelativa * 100, 0)}%. Cada radiografia tem a sua escala.` },
  modoPadrao: 'planejar',
  orientacao: [{ p: vec(TTS_PRE.ap.w - 16, TTS_PRE.ap.h - 16), texto: 'AP da bacia', fim: true }, { p: vec(TTS_PRE.qd.x + TTS_PRE.qd.w - 16, TTS_PRE.qd.h - 16), texto: 'quadril esquerdo', fim: true }],
  foco: (e) => (e.lado === 'outro' ? { x: 0, y: 300, w: 400, h: 429 } : e.marcos.some((k) => k === 'calA') || !e.marcos.length ? { x: 0, y: 0, w: TTS_PRE.ap.w, h: TTS_PRE.ap.h }
    : e.marcos.includes('diafA') ? { x: 700, y: 360, w: 283, h: 369 } : { x: 640, y: 300, w: 343, h: 330 }),
  focoConferir: { x: 0, y: 250, w: 983, h: 479 },
  curto: (t) => t.replace('Eixo da diáfise', 'Diáfise').replace('Lado contralateral', 'Lado são').replace('Cabeça femoral', 'Cabeça'),
  posReal: { url: URL_POS_AP, w: TTS_POS.ap.w, h: TTS_POS.ap.h, alinhar: {
    // as duas cabeças femorais ficam no acetábulo (a fratura não as muda de lugar): pré (centros dos círculos) e pós
    pre: [vec(251, 401), vec(735, 400)], pos: [vec(177, 264), vec(551, 290)], nomes: ['cabeça direita', 'cabeça esquerda'] } },
  comparar: { href: '#/transtrocanterica?caso=esquerda', rot: 'Outro caso: fratura à esquerda (sem pós-operatório)' },
  rotulos: CFG.transtrocanterica.rotulos, linhas: CFG.transtrocanterica.linhas,
}

// Nestes casos, todos os marcos usam uma única vista, inclusive na pelve AP
// com imagem complementar do quadril ao lado. Casos mistos declaram a vista por etapa.
const vistaDosMarcos: Record<string, 'AP' | 'PA' | 'perfil' | 'oblíqua'> = {
  tornozelo: 'AP', transtrocanterica: 'AP', 'transtrocanterica:esquerda': 'AP', 'colo-femur:canulados-pos': 'AP',
  diafise: 'AP', 'umero-proximal': 'AP', 'umero-proximal:placa-pos': 'oblíqua', clavicula: 'AP',
  olecrano: 'perfil', 'olecrano:banda-pos': 'perfil', supracondiliana: 'perfil', 'supracondiliana:fios-pos': 'AP',
  calcaneo: 'perfil', escafoide: 'PA', 'escafoide:herbert-pos': 'PA', 'metacarpo:fio-pos': 'PA',
  cora: 'AP', acetabulo: 'AP', 'acetabulo:ramo-pubico': 'AP', ombro: 'AP', coluna: 'perfil',
  pe: 'AP', 'pe:perfil': 'perfil', 'pe:plano': 'perfil', 'pe:cavo': 'perfil',
  'quadril-infantil': 'AP', 'quadril-infantil:perthes': 'AP', 'quadril-infantil:epifisiolise': 'perfil',
  'quadril-adulto': 'AP', carpo: 'perfil', 'carpo:pa': 'PA', blount: 'AP', 'coluna:cervical': 'perfil',
  acromioclavicular: 'AP', 'cotovelo:coronoide': 'perfil', 'pe-trauma': 'AP', 'pe-trauma:quinto': 'oblíqua',
}
for (const [chave, vista] of Object.entries(vistaDosMarcos)) {
  const cfg = CFG[chave]
  CFG[chave] = { ...cfg, etapas: cfg.etapas.map((e) => ({ ...e, vista: e.vista ?? vista })) }
}

const TITULO: Record<string, string> = { 'radio-distal': 'Rádio distal', tornozelo: 'Tornozelo', transtrocanterica: 'Transtrocantérica', 'colo-femur': 'Colo do fêmur',
  'colo-femur:canulados-pos': 'Colo do fêmur · pós-operatório com canulados', 'transtrocanterica:dhs-pos': 'Transtrocantérica · pós-operatório com DHS',
  'transtrocanterica:esquerda': 'Transtrocantérica esquerda · lado são como molde', ...TITULO_R10, ...TITULO_R12B, ...TITULO_MAO, ...TITULO_CORA, ...TITULO_R14, ...TITULO_PE, ...TITULO_QUADRIL_INFANTIL, ...TITULO_R19, ...TITULO_R20 }

/** O caso de exemplo levado à radiografia do usuário: mesma etapa e mesmas medidas, pontos de partida proporcionais. */
export function cfgPropria(c: Config, rx: RxPropria): Config {
  if (c.rota === 'quadril-infantil') c = configurarInfantil(c, rx.incidencia)
  const sx = rx.w / c.largura, sy = rx.h / c.altura
  const impl = c.implante && { ...c.implante, inicial: escalarPontos(c.implante.inicial, sx, sy), foco: c.implante.foco && { x: c.implante.foco.x * sx, y: c.implante.foco.y * sy, w: c.implante.foco.w * sx, h: c.implante.foco.h * sy } }
  return { ...c, imagens: [{ url: rx.url, x: 0, w: rx.w, h: rx.h }], largura: rx.w, altura: rx.h, inicial: escalarPontos(c.inicial, sx, sy), credito: 'Sua radiografia', escalaDicom: rx.dicomCalibradoNoPaciente && Number.isFinite(rx.mmPorPx) && (rx.mmPorPx ?? 0) > 0 ? rx.mmPorPx : undefined, semMarcador: undefined, orientacao: undefined, seloOrientacao: undefined, metades: undefined, semImagem: undefined, regua: undefined, implante: impl,
    foco: (e) => { const r = c.foco?.(e); return r && { x: r.x * sx, y: r.y * sy, w: r.w * sx, h: r.h * sy } } }
}

/** Plano recebido por link feito sobre a radiografia de outra pessoa: marcos em fração da imagem e as escolhas. */
interface LinkPropria { divisao?: number; perfilEsquerda?: boolean; m: Record<string, Vec>; postos?: string[]; incidencia?: Incidencia; o?: Opcoes; e?: Record<string, string>; mm?: number; med?: number }
function lerLinkPropria(chave: string): LinkPropria | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(PREFIXO + chaveLinkPropria(chave)) ?? 'null')
    const ok = (q: unknown): q is Vec => !!q && typeof q === 'object' && Number.isFinite((q as Vec).x) && Number.isFinite((q as Vec).y) && Math.abs((q as Vec).x - 0.5) < 1 && Math.abs((q as Vec).y - 0.5) < 1
    if (!v || typeof v !== 'object' || !v.m || typeof v.m !== 'object') return null
    return { ...v, m: Object.fromEntries(Object.entries(v.m).filter(([, q]) => ok(q))) as Record<string, Vec> }
  } catch { return null }
}

export function Fratura({ rota, caso }: { rota: string; caso?: string }) {
  const [rx, setRx] = useState<RxPunho | null>(null)
  const geracao = useRef(0)
  const [revisao, setRevisao] = useState(0)
  const url = rx?.url
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  useEffect(() => () => { geracao.current++ }, [])
  // plano recebido por link (sem a imagem): aplicado à radiografia que a pessoa abrir, uma vez só
  const [doLink, setDoLink] = useState<LinkPropria | null>(null)
  // caso da rota (?caso=...): o pós-operatório real para comparar; sem ele (ou desconhecido), o caso pré-operatório
  const chave = caso && CFG[`${rota}:${caso}`] ? `${rota}:${caso}` : rota
  const c = useMemo(() => {
    if (!rx) return CFG[chave]
    const cp = cfgPropria(CFG[chave], rx)
    if (!doLink) return cp
    const px = deFracao(doLink.m, rx.w, rx.h), so = (o: Record<string, Vec>) => Object.fromEntries(Object.keys(o).map((k) => [k, px[k] ?? o[k]]))
    return { ...cp, inicial: so(cp.inicial), implante: cp.implante && { ...cp.implante, inicial: so(cp.implante.inicial) } }
  }, [rx, chave, doLink])
  const abrir = async (f: File) => {
    const id = ++geracao.current
    const novo: RxPunho = chave === 'radio-distal' ? await lerPunho(f, segundaDoPunho(f)) : await lerRadiografia(f)
    if (id !== geracao.current) { URL.revokeObjectURL(novo.url); return }
    const l = lerLinkPropria(chave)
    if (l) {
      try { sessionStorage.removeItem(PREFIXO + chaveLinkPropria(chave)) } catch { /* sem sessão */ }
      novo.incidencia = incidenciaAoReabrir(novo.incidencia, l.incidencia)
    }
    // Não restaurar pontos do par numa imagem invertida ou com outra divisão.
    const parIgual = novo.par && novo.par.perfilEsquerda !== null && l?.perfilEsquerda === novo.par.perfilEsquerda
      && typeof l.divisao === 'number' && Math.round(l.divisao * novo.w) === novo.par.corte
    setDoLink(novo.incidencia === 'ap-perfil' && chave === 'radio-distal' && !parIgual ? null : planoCompativel(novo.incidencia, l))
    setRx(novo)
  }
  const mudarIncidencia = (incidencia: Incidencia) => {
    if (!rx || rx.incidencia === incidencia) return
    setDoLink(null)
    setRx({ ...rx, incidencia })
  }
  const trocarPar = (par: ParPunho, reiniciar: boolean) => {
    if (!rx) return
    if (reiniciar) { setDoLink(null); setRevisao(n => n + 1) }
    setRx({ ...rx, par })
  }
  return <FraturaTela key={rx ? rx.url + rx.incidencia + revisao : 'caso'} parPunho={rx?.par} aoTrocarPar={trocarPar} aoMudarIncidencia={mudarIncidencia} rota={rota} chave={chave} caso={chave === rota ? undefined : caso} c={c} propria={!!rx} incidencia={rx?.incidencia} aoAbrir={abrir} doLink={doLink} />
}

export function pontosIniciaisFratura(c: Config, link?: LinkPropria | null): Record<string, Vec> {
  // As chaves do outro lado só nascem aqui, depois da restauração dos marcos da configuração.
  const salvos = link && c.outroLado ? deFracao(link.m, c.largura, c.altura) : {}
  const outro: Record<string, Vec> = {}
  for (const k of c.outroLado?.chaves ?? []) {
    const p = c.inicial[k]
    if (p) outro[k + 'C'] = salvos[k + 'C'] ?? vec(c.largura - p.x, p.y)
  }
  return { ...c.inicial, ...outro, ...c.implante?.inicial }
}

export function FraturaTela({ rota, chave, caso, c: c0, propria, incidencia = 'nao-sei', aoMudarIncidencia, aoAbrir, doLink, parPunho, aoTrocarPar }: { parPunho?: ParPunho; aoTrocarPar?: (par: ParPunho, reiniciar: boolean) => void; rota: string; chave: string; caso?: string; c: Config; propria: boolean; incidencia?: Incidencia; aoMudarIncidencia?: (v: Incidencia) => void; aoAbrir: (f: File) => Promise<void>; doLink?: LinkPropria | null }) {
  const chaveEstado = propria ? undefined : `v2:${chave}:escolhas${c0.versao ? `:${c0.versao}` : ''}`
  const [opc, setOpc] = useEstadoSessao<Opcoes>(chaveEstado && `${chaveEstado}:opc`, { ...(c0.opcoes ?? {}), ...(propria && doLink?.o && c0.implante === IMPL_TT ? { tipo: 0, angulo: 130 } : c0.implante?.opcoes ?? {}), ...(propria ? doLink?.o ?? {} : {}) })
  // a via de entrada da haste (anterógrada/retrógrada) muda os rótulos e as etapas do Marcar: `adaptarVia` devolve a configuração da via
  const c = useMemo(() => (c0.adaptarVia ? c0.adaptarVia(c0, opc.via ?? 0) : c0), [c0, opc.via])
  const chavesC = useMemo(() => (c.outroLado?.chaves ?? []).filter((k) => c.inicial[k]).map((k) => `${k}C`), [c])
  const inicial = useMemo(() => pontosIniciaisFratura(c, doLink), [c, doLink])
  const rd = propria && chave === 'radio-distal'
  const compostaRD = rd && incidencia === 'ap-perfil'
  const par: ParPunho | undefined = compostaRD ? parPunho ?? { corte: Math.round(c.largura / 2), perfilEsquerda: null, origem: 'imagem' } : undefined
  const ordemPendente = par?.perfilEsquerda === null
  const [isolar, setIsolar] = useState(false)
  const [pontoIncorreto, setPontoIncorreto] = useState<string>()
  const vistaDe = (id: string) => par && (id === 'calA' || id === 'calB') ? 'PA' : c.etapas.find(x => x.marcos.includes(id))?.vista
  const permite = (id: string, q: Vec) => {
    const ok = !par || (q.x >= 0 && q.x < c.largura && q.y >= 0 && q.y < c.altura && naVista(par, vistaDe(id), q.x))
    setPontoIncorreto(ok ? undefined : id)
    return ok
  }
  // radiografia própria: os pontos do exemplo são só sugestão; o link distingue os já confirmados
  const a0 = useArraste<string>(inicial, propria ? undefined : `v2:${chave}:marcos${c.versao ? `:${c.versao}` : ''}`, propria && (doLink ? postosDoLink(doLink) : true), par ? permite : undefined)
  // modo prova: só no caso de exemplo com imagem (o gabarito é a marcação do exemplo); fora dele, nada muda
  const chavesProva = useMemo(() => [...new Set(c.etapas.slice(1, -1).flatMap((x) => x.marcos))].filter((k) => k !== 'calA' && k !== 'calB'), [c])
  const prova = useProva(a0.p, chavesProva)
  const podeProva = !propria && !c.semImagem && !c.escalaParafuso && chavesProva.length > 0
  const a = prova.ativa ? prova.b : a0
  const emProva = prova.ativa
  // 25 mm é só o valor de partida para os ângulos e a figura; enquanto a pessoa não digita a medida real,
  // a escala é "de exemplo, não medida" (selo âmbar, sem rótulo de milímetros na imagem)
  // A medida da imagem própria pertence somente a este arquivo, inclusive quando veio de um link.
  const parafuso = !!c.escalaParafuso && !propria
  const [min, max] = parafuso ? [2, 20] : [5, 60]
  const mmLink = doLink?.mm
  const escalaLink = typeof mmLink === 'number' && (propria ? Number.isFinite(mmLink) && mmLink > 0 : mmLink >= min && mmLink <= max)
  const [mm, setMm] = useNumeroSessao(propria ? undefined : `v2:${chave}:marcador`, escalaLink ? mmLink : c.regua?.mm ?? 25)
  const [medidoBruto, setMedido] = useNumeroSessao(propria ? undefined : `v2:${chave}:medido`,
    escalaLink && doLink?.med === 1 && ['calA', 'calB'].every((k) => a0.postos.has(k)) ? 1 : c.regua?.pronta && !propria ? 1 : 0)
  const idsMarcar = useMemo(() => [...new Set(c.etapas.slice(1, -1).flatMap((x) => x.marcos))].filter((k) => k in c.inicial && k !== 'calA' && k !== 'calB'), [c])
  const faltamMarcar = a0.faltam(idsMarcar)
  const etapasTodas = c.etapas.slice(1, -1)
  const multiplas = variasVistas(etapasTodas) || CFG[chave]?.imagens.length > 1
  const epifisePropria = propria && chave === 'quadril-infantil:epifisiolise'
  const opcoesVista = epifisePropria ? VISTAS_EPIFISE : opcoesDasEtapas(etapasTodas)
  const incompativel = propria && !opcoesVista.some(({ v }) => v === incidencia)
  const escolherVista = ordemPendente || incompativel || (propria && multiplas && incidencia === 'nao-sei')
  const incidenciaIncompleta = escolherVista || (propria && faltaIncidencia(etapasTodas, incidencia))
  const filtrarVista = propria && incidencia !== 'nao-sei'
  const etapasVista = filtrarVista ? etapasTodas.filter((x) => !x.vista || incluiVista(incidencia, x.vista)) : []
  const etapasDaVista = etapasVista.length ? etapasVista : etapasTodas
  const idsVisiveis = new Set([...c.etapas[0].marcos, ...etapasDaVista.flatMap((x) => x.marcos)])
  const escalaNaPA = !par || [a0.p.calA, a0.p.calB].every(q => q && naVista(par, 'PA', q.x))
  const [usarDicom, setUsarDicom] = useState(false)
  const ofereceDicom = propria && !!c.escalaDicom && !composta(incidencia)
  const usouDicom = ofereceDicom && usarDicom
  const medido = usouDicom || escalaNaPA && medidoBruto === 1 && a0.faltam(['calA', 'calB']).length === 0 && dist(a0.p.calA, a0.p.calB) > 0
  const semEscala = propria && !medido
  const [entradaMm, setEntradaMm] = useState(medidoBruto === 1 ? String(mm) : '')
  const feitos = useFeitos()
  const PASSOS = ['Calibrar', 'Marcar', ...(c.implante ? [c.rotImplante ?? 'Implante'] : []), 'Conferir']
  const iImpl = c.implante ? 2 : -1, iConf = PASSOS.length - 1
  // modo: "só medir e classificar" (padrão nas fraturas: sem o passo de implante) ou "planejar a cirurgia"
  const [modo, setModo] = useModo(c.modoPadrao ? chave : rota, c.modoPadrao ?? 'medir')
  const temModo = !!c.implante
  const soMedir = !temModo || modo === 'medir'
  const verImpl = !!c.implante && !soMedir && !semEscala
  const ocultosModo = temModo && soMedir ? [iImpl] : []
  // caso pronto abre no resultado (último passo, com as linhas desenhadas); a radiografia da pessoa abre na calibração
  const [passoPedido, setPasso] = useState(propria ? 0 : c.semImagem ? 1 : iConf)
  const [etapa, setEtapa] = useState(0)
  // opções e escolhas entram no planejamento salvo no aparelho (sessão "oq-sp-…"), como os marcos
  const [escolha, setEscolha] = useEstadoSessao<Record<string, string>>(chaveEstado && `${chaveEstado}:esc`, propria ? doLink?.e ?? {} : {})
  // outro lado na imagem (marcos "C"): a etapa "Outro lado" entra no fim do Marcar
  const temOutro = !!c.outroLado && opc.outro === 1
  const obrigatorios = temOutro ? [...idsMarcar, ...chavesC] : idsMarcar
  const faltam = a0.faltam(obrigatorios).length
  const pontosVista = obrigatorios.filter(k => idsVisiveis.has(k) || chavesC.includes(k))
  const faltamVista = a0.faltam(pontosVista)
  const pronto = !faltam && !incidenciaIncompleta
  const podeConferir = pronto || (rd && !escolherVista && !faltamVista.length)
  const bloqueado = (i: number) => propria && i > 0 && (escolherVista || (i === iImpl && (!pronto || semEscala)) || (i === iConf && !podeConferir))
  // Desfazer também pode invalidar o passo atual.
  const passo = bloqueado(passoPedido) ? (escolherVista ? 0 : 1) : passoPedido
  useEffect(() => { if (passo !== passoPedido) { setPasso(passo); setEtapa(0) } }, [passo, passoPedido])
  const etapaOutro: Etapa | null = temOutro ? { titulo: 'Outro lado', acao: c.outroLado!.acao, marcos: chavesC, lado: 'outro' } : null
  const etapasMarcar = etapaOutro ? [...etapasDaVista, etapaOutro] : etapasDaVista
  // link do plano com a radiografia do usuário: só marcos, opções e escala, em fração da imagem (a imagem não vai)
  const linkProprio = propria ? () => ({ [chaveLinkPropria(chave)]: JSON.stringify({ m: emFracao(a0.p, c.largura, c.altura), postos: [...a0.postos], incidencia, divisao: par && par.corte / c.largura, perfilEsquerda: par?.perfilEsquerda, o: opc, e: escolha, mm, med: medido && !usouDicom ? 1 : 0 }) }) : undefined
  // plano recebido por link sem a imagem: avisa e oferece abrir a radiografia
  const [linkPendente] = useState(() => !propria && !!lerLinkPropria(chave))
  const [sist, setSist] = useState(0)
  const [fantasma, setFantasma] = useFantasma()
  const vizinhos = c.implante?.vizinhos?.(opc) ?? []
  const arquivo = useRef<HTMLInputElement>(null)
  const [erroArq, setErroArq] = useState('')
  // sem esfera nem régua na imagem: nenhuma régua desenhada (pareceria calibração de verdade) até a pessoa pedir para calibrar
  const [calibrando, setCalibrando] = useState(false)
  const semRegua = !propria && !!c.semMarcador && !calibrando
  const eCal = (k: string) => (k === 'calA' || k === 'calB')
  const e: Etapa = passo === 0 ? c.etapas[0] : passo === 1 ? (etapasMarcar[etapa] ?? etapasMarcar[0]) : c.etapas[c.etapas.length - 1]
  const metades = par ? metadesPunho(par, c.largura) : c.metades
  const ativa = a0.alvo && passo === 1 ? vistaDe(a0.alvo) : e.vista
  const atual = metades?.find(m => m.id === ativa)
  const faixa = par && isolar && passo === 1 ? atual : undefined
  const destino = destinoDoPonto(ativa, par && atual && !faixa ? (atual.x ? 'direita' : 'esquerda') : undefined)
  useEffect(() => { setPontoIncorreto(undefined) }, [passo, etapa, par?.corte, par?.perfilEsquerda, a0.alvo])
  useEffect(() => {
    if (!a0.alvo || passo !== 1) return
    const i = etapasMarcar.findIndex(x => x.marcos.includes(a0.alvo!))
    if (i >= 0) setEtapa(i)
  }, [a0.alvo, passo]) // eslint-disable-line react-hooks/exhaustive-deps
  const ocultos = c.implante?.ocultos?.(opc) ?? []
  const marcosImpl = new Set((c.implante?.marcos ?? []).filter((k) => !ocultos.includes(k)))
  const visiveis = new Set((passo === 0 ? c.etapas[0].marcos : passo === 1 ? escolherVista ? [] : [...idsVisiveis, ...(temOutro ? chavesC : [])] : passo === iImpl ? [...marcosImpl] : []).filter((k) => !(semRegua && eCal(k))))
  if (propria && passo === 0) for (const k of visiveis) {
    if (escolherVista || usouDicom || !medido || !eCal(k) || !a0.postos.has(k)) visiveis.delete(k)
  }
  if (emProva) for (const k of chavesProva) if (!posto(a.p[k])) visiveis.delete(k)
  const ativos = new Set(passo === iImpl ? [...marcosImpl] : e.marcos)
  // Marcar: uma medida de cada vez (a etapa atual e as já feitas), cada uma na sua cor; na prova, como antes
  const umaDeCada = passo === 1 && !emProva && !escolherVista && !c.semImagem
  // só os marcos desenhados entram no toque (a.pegar): um ponto escondido não pode ser pego no lugar do visível
  if (umaDeCada) { const d = marcosDesenhados(visiveis, etapasMarcar, etapa, a0.postos, propria); for (const k of [...visiveis]) if (!d.has(k)) visiveis.delete(k) }
  // o cartão da medida leva a cor da etapa de mesmo nome ("Cabeça", "Parede lateral"; "Colo-diáfise" fica com "Colo")
  const comCor = (ms: Medida[]): Medida[] => ms.map((m) => { if (typeof m.rot !== 'string') return m; const r = m.ajuda?.id === '2.6-gap-articular' ? 'degrau' : m.rot.toLowerCase()
    const i = etapasMarcar.findIndex((x) => { const t = c.curto(x.titulo).toLowerCase(); return r === t || r.startsWith(`${t}-`) || r.startsWith(`${t} `) })
    return i >= 0 ? { ...m, cor: corEtapa(i) } : m })
  // escala pelo parafuso sem o diâmetro real: 1 / largura do parafuso, e as distâncias saem em diâmetros do parafuso
  const nomeImpl = c.escalaParafuso?.nome ?? 'parafuso'
  const mmPx = semEscala ? NaN : usouDicom ? c.escalaDicom! : parafuso && !medido ? 1 / dist(a.p.calA, a.p.calB) : Number.isFinite(mm) ? mm / dist(a.p.calA, a.p.calB) : NaN
  const ctxPlano: CtxPlano = { escolha, medido, propria, largura: c.largura, altura: c.altura, outro: temOutro }
  const mmPxImpl = mmPx
  const pl = useEstadoPlano()
  const [erroPlano, setErroPlano] = useState('')
  // desfazer depois de aplicar o plano devolve também as opções (ângulo, furos) de antes
  useEffect(() => { a0.registrarAnexo((v) => setOpc(v as Opcoes)); return () => a0.registrarAnexo(null) })
  // a prévia guarda a assinatura dos dados (pontos, escala, opções): mudou qualquer um, ela vence
  const assinAtual = assinaturaPlano({ p: a0.p, mmPx: mmPxImpl, medido, opcoes: opc, extra: [escolha, temOutro] })
  const [assinPrevia, setAssinPrevia] = useState<string | null>(null)
  const previaVencida = pl.estado === 'previa' && !previaVale(assinPrevia, assinAtual)
  const MSG_VENCIDA = 'Os pontos, a escala ou as opções mudaram depois da prévia. Planeje de novo.'
  useEffect(() => { if (previaVencida) { pl.limpar(); setAssinPrevia(null); setErroPlano(MSG_VENCIDA) } }, [previaVencida])
  const faltaLimite = rd && (!a0.postos.has('aguaVolar') || (temOutro && !a0.postos.has('aguaVolarC')))
  const planejarAgora = () => {
    setAssinPrevia(null)
    if (semEscala || !pronto) { setErroPlano('Marque antes todos os pontos na sua radiografia.'); pl.setPlano(null); pl.setEstado('nada'); return }
    if (chave === 'radio-distal' && (faltaLimite || !limiteVolarConfirmado(a0.p, opc))) {
      setErroPlano(LINHA_PENDENTE); pl.setPlano(null); pl.setEstado('nada'); setPasso(iImpl); return
    }
    const r = c.implante?.planejar?.(a0.p, mmPxImpl, opc, ctxPlano) ?? null
    setErroPlano(r ? '' : 'Faltam marcos ou a escala para planejar: confira o passo Marcar.')
    pl.setPlano(r); pl.setEstado(r ? 'previa' : 'nada'); setAssinPrevia(r ? assinAtual : null)
  }
  const aplicarPlano = () => {
    if (!pl.plano) return
    if (pl.estado !== 'previa' || !previaVale(assinPrevia, assinAtual)) { pl.limpar(); setAssinPrevia(null); setErroPlano(MSG_VENCIDA); return }
    setAssinPrevia(null)
    // o planejador calcula o próprio comprimento do cefálico: o tamanho fixo do caso (cefalicoMm) sai, para cartões, tabela e desenho mostrarem o mesmo número
    const { cefalicoMm: _tamCaso, ...depois } = pl.plano.opcoes
    a0.substituir({ ...a0.p, ...pl.plano.pontos }, { antes: opc, depois })
    setOpc(depois); pl.setEstado('aplicado')
  }
  const desfazerPlano = () => { a0.desfazer(); pl.limpar() }
  const previa = pl.estado === 'previa' && !!pl.plano && !previaVencida
  const [verComp, setVerComp] = useState(false)
  const compAuto = c.compararAuto && !propria ? c.compararAuto(a.p, mmPx, medido) : null
  // na prova, enquanto falta marco, as contas usam os pontos de fora da prova (nenhuma delas aparece até tudo estar posto)
  const pCalc = emProva && prova.faltam.length ? a0.p : a.p
  const medidas0 = c.medidas(pCalc, mmPx, medido, opc).map(m =>
    m.ajuda?.id === '2.5-lwt' && escolha['AO/OTA 31A'] === 'A3' ? { ...m, faixa: 'parede-31a3', atencao: false } : m)
  const medImpl0 = c.implante && pronto && !semEscala ? c.implante.medidas(pCalc, mmPxImpl, opc) : []
  const vistaEscala = !medido || !Number.isFinite(mmPx) || mmPx <= 0 ? undefined : incidencia === 'perfil' ? 'perfil' : 'ap'
  // medidas parciais (pé AP): HVA e IMA aparecem quando a pessoa confirma os pontos delas, antes dos outros
  const parcial = !rd && !pronto && propria && !!c.parciais && !incidenciaIncompleta
  const confirmada = (m: Medida) => { const req = m.ajuda && c.parciais?.[m.ajuda.id]; return !!req && req.every((id) => a0.postos.has(id)) && m.val !== '—' }
  const medidasDaVista = rd ? medidasParciaisRD(medidas0, incidencia, a0.postos, vistaEscala, usouDicom) : pronto ? medidas0
    : parcial ? medidas0.map((m) => (confirmada(m) ? m : semMarcos([m])[0])) : semMarcos(medidas0)
  const medidas = semEscala ? medidasDaVista.filter(m => m.un?.startsWith('°') || m.un === '%').map(m => ({
    ...m, nota: /\bmm\b/.test(m.nota ?? '') ? undefined : m.nota, mais: /\bmm\b/.test(m.mais ?? '') ? undefined : m.mais,
  })) : medidasDaVista
  const temMedidas = medidas.some(m => m.val !== '—')
  const nomeVista = incidencia === 'nao-sei' ? 'Vista não informada' : rd && incidencia === 'ap' ? 'PA' : compostaRD ? 'PA + perfil' : ROTULOS[incidencia]
  // Os implantes do exemplo permanecem aproximados até a calibração.
  const escalaExemplo = !medido && !parafuso
  const medImpl = aproximarMm(medImpl0, escalaExemplo)
  const avisoImpl = pronto && !semEscala ? c.implante?.aviso?.(pCalc, mmPxImpl, opc) ?? null : null
  const avisoMarcar = ordemPendente ? <p className="v-aviso">Confirme a ordem das vistas para começar.</p> : escolherVista ? <p className="v-aviso">Informe a incidência em Calibrar para ver as medidas desta imagem.</p>
    : rd ? <p className="v-nota">{nomeVista} · {faltamVista.length ? `${faltamVista.length === 1 ? 'Falta' : 'Faltam'} ${faltamVista.length} ${faltamVista.length === 1 ? 'ponto' : 'pontos'}.` : 'Pontos desta vista confirmados.'} Cada medida aparece ao confirmar os pontos que ela usa. {!medido && 'Calibre para obter distâncias em mm.'} {compostaRD && 'A escala vale só para a PA. Para medir a distância AP, abra e calibre o perfil separado.'}</p>
    : parcial && !incidenciaIncompleta ? <><p className="v-aviso v-falta-marcar"><b>Faltam {faltamMarcar.length} de {idsMarcar.length} pontos seus.</b> O laudo e as outras medidas aparecem quando todos estiverem marcados.</p><p className="v-nota">{medidas0.some(confirmada) ? 'Pontos do hálux confirmados: o HVA e o IMA já valem.' : 'O HVA e o IMA aparecem assim que você confirmar os pontos deles (1º metatarso, falange proximal e 2º metatarso), mesmo sem os outros.'}</p></>
    : incidenciaIncompleta ? <p className="v-aviso">{nomeVista}. Esta ferramenta requer incidências complementares para calcular as medidas completas e planejar. A medição parcial ainda não está disponível aqui.</p> : !pronto && <AvisoMarcar faltam={faltamMarcar.length} total={idsMarcar.length} umDeCada={propria} />
  // ideia 4: no caso de exemplo, qual ponto movido mudou cada medida (só no Conferir; recalcula com as mesmas funções)
  const porMarco = useMemo(() => {
    if (propria || passo !== iConf || c.semImagem) return []
    const escala = (p: Record<string, Vec>) => (parafuso && !medido ? 1 / dist(p.calA, p.calB) : Number.isFinite(mm) ? mm / dist(p.calA, p.calB) : NaN)
    return contribuicoesPorMarco(a.p, inicial, (p) => [...c.medidas(p, escala(p), medido, opc), ...(c.implante ? c.implante.medidas(p, escala(p), opc) : [])])
  }, [a.p, inicial, c, passo, iConf, propria, parafuso, medido, mm, opc])
  const vazio = !!c.semImagem
  // conferir: a região de todos os marcos; nos outros passos, a da etapa
  const caixaMarcos = (): Regiao => {
    const v = Object.entries(a.p).filter(([k]) => !eCal(k) && (temOutro || !chavesC.includes(k)) && k in inicial).map(([, q]) => q), xs = v.map((q) => q.x), ys = v.map((q) => q.y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), f = Math.max(x1 - x0, y1 - y0) * 0.12
    return { x: Math.max(0, x0 - f), y: Math.max(0, y0 - f), w: Math.min(c.largura, x1 + f) - Math.max(0, x0 - f), h: Math.min(c.altura, y1 + f) - Math.max(0, y0 - f) }
  }
  // molde feito no lado são: a vista do implante mostra os dois lados
  const focoImpl = (previa ? pl.plano!.opcoes : opc).ladoBom ? c.implante?.focoLadoBom ?? c.implante?.foco : c.implante?.foco
  const focoOutro = (): Regiao | undefined => { const v = chavesC.map((k) => a.p[k]).filter(Boolean); if (!v.length) return undefined
    const xs = v.map((q) => q.x), ys = v.map((q) => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys), f = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 120) * 0.25
    return { x: x0 - f, y: y0 - f, w: Math.max(...xs) - x0 + 2 * f, h: Math.max(...ys) - y0 + 2 * f } }
  const foco = propria && passo !== iImpl ? undefined : passo === iConf ? (c.focoConferir === 'tudo' ? undefined : c.focoConferir ?? focoImpl ?? caixaMarcos()) : passo === iImpl ? focoImpl : e === etapaOutro ? focoOutro() : c.foco?.(e)
  const seloOr = !!c.seloOrientacao && passo === 1 && e.vista === c.seloOrientacao.vista
  const fase = passo === iImpl ? 'implante' : passo === iConf ? 'conferir' : 'marcar'
  // na lista do Conferir, o marco sem rótulo próprio leva o nome da etapa em que é marcado ("Traço, ponto 2")
  const nomePorMarco = (k: string): string => { if (chavesC.includes(k)) return `outro lado: ${nomePorMarco(k.slice(0, -1))}`; const et = c.etapas.find((x) => x.marcos.includes(k)); return c.rotulos?.[k] ?? LINHA_ROT[k] ?? (et ? `${et.titulo}, ponto ${et.marcos.indexOf(k) + 1}` : c.implante?.marcos.includes(k) ? `implante: ${k}` : k) }

  // "Medir sozinho": o motor por atlas propõe os marcos; aplicados, viram marcos normais do estado (a0)
  const ordemRef = useRef<Map<string, number>>()
  const medir = useMedirSozinho({ chave, parPunho: par, descritores: descritoresFratura(), imagens: c.imagens, largura: c.largura, altura: c.altura, propria, incidencia, multiplas, ids: propria ? [...idsVisiveis].filter((k) => !eCal(k)) : Object.keys(c.inicial).filter((k) => !eCal(k)), motor: c.motorMedir, pares: c.paresMedir,
    numeroDe: (id) => ordemRef.current?.get(id), vistaDe: (id) => (new Set(etapasMarcar.filter((x) => x.vista).map((x) => x.vista)).size > 1 ? etapasMarcar.find((x) => x.marcos.includes(id))?.vista : undefined),
    aoConcluir: () => { feitos.marcar(1); setPasso(proximoVisivel(1, ocultosModo)); setEtapa(0) },
    p: a0.p, postos: a0.postos, nomeDe: nomePorMarco, aplicar: (n) => a0.substituir(n), desfazer: a0.desfazer, ligado: passo === 1 && !emProva && !vazio && !escolherVista,
    irPara: (id) => { const i = etapasMarcar.findIndex((x) => x.marcos.includes(id)); if (i >= 0) setEtapa(i) }, alvos: propria && umaDeCada ? { nestaEtapa: e.marcos, postos: a0.postos } : undefined })
  // alvo na sugestão (Tales, 15/12/2026), na radiografia própria: o ponto sugerido aparece NA sugestão, como o alvo
  // numerado da etapa; o ponto sem sugestão não aparece (a posição do exemplo cai em anatomia errada) e o toque o põe
  const alvoSug = propria && umaDeCada
  const [pulados, setPulados] = useState<string[]>([])
  const [fechada, setFechada] = useState(false)
  const [ajuste, setAjuste] = useState<string | null>(null)
  useEffect(() => { setPulados([]); setFechada(false); setAjuste(null) }, [medir.resultado])
  const sug: Sugestoes = !alvoSug ? new Map() : pulados.length
    ? new Map([...medir.sugestoes].filter(([id]) => !pulados.includes(id))) : medir.sugestoes
  if (alvoSug) { const d = semPosicaoDoExemplo(visiveis, a0.postos, sug); for (const k2 of [...visiveis]) if (!d.has(k2)) visiveis.delete(k2) }
  const pv = alvoSug ? posicoesExibidas(a0.p, a0.postos, sug) : a.p
  const alvos = umaDeCada ? e.marcos.filter((k2) => visiveis.has(k2) && !!pv[k2]) : []
  const marcosMarcar = useMemo(() => new Set(etapasMarcar.flatMap((x) => x.marcos).filter((k2) => !eCal(k2))), [etapasMarcar])
  // põe os pontos (aceitos ou tocados) e segue sozinho ao próximo ponto que falta (nesta etapa ou na seguinte)
  const porEAvancar = (novos: Record<string, Vec>) => {
    const ids = Object.keys(novos)
    if (!ids.length || (par && ids.some(id => !permite(id, novos[id])))) return
    a0.por(novos)
    const postos = new Set([...a0.postos, ...ids])
    const revisar = compostaRD && ids.some(id => sug.has(id))
      ? etapaSugerida(etapasMarcar, postos, sug) : undefined
    setEtapa(revisar ?? etapaSeguinte(etapasMarcar, etapa, postos, eCal))
  }
  const kAceitar = alvoSug ? pontoParaAceitar(e.marcos, a0.postos, sug) : undefined
  const kToque = alvoSug ? pontoDoToque(e.marcos, a0.postos, sug) : undefined
  const aceitarPonto = () => { if (kAceitar) porEAvancar(aceitarSugestoes([kAceitar], a0.postos, sug)) }
  const pontoDuplo = !a0.alvo && compostaRD && passo === 1 && medir.resultado?.vistas && kAceitar
  const pular = () => {
    if (!pontoDuplo) return
    setPulados([...pulados, pontoDuplo])
    const restantes = new Map(sug)
    restantes.delete(pontoDuplo)
    setEtapa(etapaSugerida(etapasMarcar, a0.postos, restantes) ?? etapaSeguinte(etapasMarcar, etapa, a0.postos, eCal))
  }
  useEffect(() => {
    if (!pontoDuplo || fechada) return
    const fechar = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setFechada(true) }
    window.addEventListener('keydown', fechar)
    return () => window.removeEventListener('keydown', fechar)
  }, [pontoDuplo, fechada])
  const aceitarEtapa = () => porEAvancar(aceitarSugestoes(e.marcos, a0.postos, sug))
  const altas = alvoSug && !compostaRD ? idsAltas(a0.postos, sug, marcosMarcar) : []
  const aceitarAltas = () => porEAvancar(aceitarSugestoes(altas, a0.postos, sug))
  useEnterAceita(kAceitar && passo === 1 ? aceitarPonto : null)
  // o toque num alvo (pegar) não conta como toque na imagem
  const pegouMarco = useRef(false)
  const [referencia, setReferencia] = useState<ReferenciaImagem>()
  const calibrar = useCalibrarImagem(r => {
    a0.por({ calA: r.a, calB: r.b })
    setReferencia(r); setMm(r.mm); setMedido(1); feitos.marcar(0)
    setPasso(1); setEtapa(0)
  }, () => { setReferencia(undefined); setMedido(0); setPasso(1); setEtapa(0) })
  const usandoReferencia = referencia && referencia.a === a0.p.calA && referencia.b === a0.p.calB
  const erroEscala = usandoReferencia ? Number(referencia.escala.origem.incertezaRelativa) : incertezaDuasPontas(a.p.calA, a.p.calB, mm)
  const calToque = propria && passo === 0 && !escolherVista && !medido ? calibrar.proximo : undefined
  const tocarMarcar = (q: Vec) => {
    if (pegouMarco.current) { pegouMarco.current = false; return }
    if (q.x < 0 || q.y < 0 || q.x > c.largura || q.y > c.altura) return
    if (calToque) { if (permite('calA', q)) calibrar.tocar(q); return }
    const alvo = pontoDuplo && !fechada && ajuste === pontoDuplo ? pontoDuplo : kToque
    if (alvo) porEAvancar({ [alvo]: vec(q.x, q.y) })
  }
  const mira = useMiraManual(calToque ?? kToque, c.largura, c.altura, tocarMarcar)
  const nomeNaEtapa = (k2: string) => cap(e.lado === 'outro' ? nomePorMarco(k2).replace(/^outro lado: /i, '') : nomePorMarco(k2))
  const marqueNaEtapa = alvoSug ? e.marcos.filter((k2) => !a0.postos.has(k2) && !sug.has(k2)) : []
  // "Rede no aparelho" (experimental, só em desenvolvimento local: motor/rede.ts); sugere, a pessoa confirma ponto a ponto
  // só na vista AP: a AP isolada declarada na radiografia da pessoa ou o recorte AP explícito do caso
  const vistaRede = vistaDaRede(propria, incidencia, chave, descritoresFratura(), c.largura, c.altura)
  const rede = useRede({ imagens: c.imagens, largura: c.largura, altura: c.altura, ids: 'recorte' in vistaRede && vistaRede.ids ? vistaRede.ids : Object.keys(c.inicial), p: a0.p, nomeDe: nomePorMarco,
    recorte: 'recorte' in vistaRede ? vistaRede.recorte : undefined, motivo: 'motivo' in vistaRede ? vistaRede.motivo : undefined,
    aplicar: (n) => a0.substituir(n), ligado: passo === 1 && !emProva && !vazio && !escolherVista,
    irPara: (id) => { const i = etapasMarcar.findIndex((x) => x.marcos.includes(id)); if (i >= 0) setEtapa(i) } })
  // tutorial "Como marcar" (P3): a radiografia e os marcos do caso pronto; na radiografia própria, o guia ao lado
  const semExemploAP = epifisePropria && incidencia !== 'perfil'
  const fonteTut = useMemo(() => semExemploAP ? null : fonteDeConfig(chave, CFG[chave], TITULO[chave] ?? TITULO[rota] ?? rota), [chave, rota, semExemploAP])
  // número de ordem de cada ponto do passo Marcar: o mesmo do "Como marcar" (1 a N, na sequência das etapas); um
  // ponto que o tutorial não tem segue depois, na ordem das etapas
  const ordemMarco = useMemo(() => {
    const m = new Map<string, number>((fonteTut?.pontos ?? []).map((q, i) => [q.id, i + 1]))
    for (const x of etapasMarcar) for (const k2 of x.marcos) if (!eCal(k2) && !m.has(k2)) m.set(k2, m.size + 1)
    return m
  }, [fonteTut, etapasMarcar])
  ordemRef.current = ordemMarco
  const idsLista = useMemo(() => [...new Set(etapasMarcar.flatMap((x) => x.marcos))].filter((k2) => !eCal(k2) && k2 in a0.p).sort((x, y) => (ordemMarco.get(x) ?? 99) - (ordemMarco.get(y) ?? 99)), [etapasMarcar, ordemMarco]) // eslint-disable-line react-hooks/exhaustive-deps
  const pontosVoltar = usePontosVoltar(a0, idsLista, (k2) => {
    const vista = vistaDe(k2)
    return multiplas && vista ? `${vista === 'perfil' ? 'Perfil' : vista} · ${cap(nomePorMarco(k2))}` : cap(nomePorMarco(k2))
  }, (k2) => ordemMarco.get(k2))
  const pontoFeito = (k2: string) => (propria ? a0.postos.has(k2) : etapaDoMarco(etapasMarcar, k2) < etapa)
  const tut = useTutorial(fonteTut, { passo, propria, ids: passo === 1 ? kToque ? [kToque] : e.marcos : undefined, corDe: (id) => { const i = etapaDoMarco(etapasMarcar, id); return i >= 0 ? corEtapa(i) : undefined }, rotMedir: propria ? 'Marcar a minha' : podeProva ? 'Fazer a prova' : 'Ir ao Marcar',
    aoMedir: () => { if (!escolherVista) setPasso(1); if (!propria) setEtapa(0); if (!propria && podeProva) prova.comecar() } })

  useEffect(() => { if (propria && passo === 1) tut.ligarGuia() }, [propria, passo])

  // orientação de um rótulo só (ex.: "Perfil · pé direito"): na tela vira selo fixo do visor (sempre inteiro, em
  // qualquer zoom); no PNG exportado continua escrita na imagem
  const oriUnica = c.orientacao?.length === 1 ? c.orientacao[0].texto : null
  const imagens = <>{c.imagens.map((im) => <image key={im.url} href={im.url} x={im.x} y={0} width={im.w} height={im.h} />)}</>
  // `antes`: só a radiografia e as linhas dos marcos, sem implante nem correção (lado A da cortina)
  const cena = (k: number, exp = false, antes = false, soAp = false) => { const rotLinhas: { i: number; a: Vec; b: Vec }[] = []; return <>
    {soAp ? <image href={c.imagens[0].url} x={0} y={0} width={c.imagens[0].w} height={c.imagens[0].h} /> : imagens}
    {!exp && propria && passo === 0 && !escolherVista && !medido && calibrar.desenho(k)}
    {par && !exp && !faixa && <line x1={par.corte} x2={par.corte} y1={0} y2={c.altura} stroke="#44dfcb" strokeWidth={2 * k} strokeDasharray={`${7 * k} ${5 * k}`} pointerEvents="none" />}
    {!vazio && metades?.map((m) => { const ativa = passo === 1 && !exp && !antes && atual?.id === m.id, cor = corEtapa(etapa)
      return <g key={m.id} className="v-metade" style={{ pointerEvents: 'none' }} aria-hidden="true">
        {ativa && <rect x={m.x + 2 * k} y={2 * k} width={Math.max(0, m.w - 4 * k)} height={Math.max(0, c.altura - 4 * k)} fill="none" stroke={cor} strokeOpacity={0.9} strokeWidth={3 * k} />}
        <text x={m.x + m.w - 14 * k} y={32 * k} textAnchor="end" fontSize={17 * k} fontWeight={800} letterSpacing=".06em" fill={ativa ? cor : '#e8ecea'} stroke="#0b0c0d" strokeWidth={4.4 * k} paintOrder="stroke" fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif">{m.rotulo}</text>
      </g> })}
    {!vazio && !antes && pronto && verImpl && !semEscala && c.implante?.fundo && passo >= iImpl && passo > 0 && !(emProva && prova.faltam.length) && c.implante.fundo(a.p, opc, imagens, c.largura, c.altura)}
    {!vazio && <>
      {[...c.linhas.filter(([q, r]) => !propria || ((!escolherVista || eCal(q)) && (!filtrarVista || (idsVisiveis.has(q) && idsVisiveis.has(r))))),
        ...(temOutro ? c.linhas.filter(([q, r]) => chavesC.includes(`${q}C`) && chavesC.includes(`${r}C`)).map(([q, r, cor]) => [`${q}C`, `${r}C`, cor] as [string, string, string]) : [])]
        .filter(([q, r]) => !propria || (passo === 0 ? visiveis.has(q) && visiveis.has(r) : !eCal(q) && !eCal(r)))
        .filter(([q, r]) => (!propria || !(exp || passo === iConf) || (a0.postos.has(q) && a0.postos.has(r))) && !(semRegua && eCal(q)) && (!emProva || (posto(a.p[q]) && posto(a.p[r])))).filter(([q, r]) => !umaDeCada || (!eCal(q) && (etapaDaLinha(etapasMarcar, q, r) === etapa || (etapaDaLinha(etapasMarcar, q, r) < etapa && (!propria || (a0.postos.has(q) && a0.postos.has(r)))))))
        .filter(([q, r]) => !alvoSug || ((a0.postos.has(q) || sug.has(q)) && (a0.postos.has(r) || sug.has(r))))
        .map(([q, r, cor]) => { const i = passo > 0 ? etapaDaLinha(etapasMarcar, q, r) : -1, atual = passo === 1 && (umaDeCada ? i === etapa : ativos.has(q))
          if (i >= 0 && (passo === 1 || passo === iConf || exp)) rotLinhas.push({ i, a: pv[q], b: pv[r] })
          return <g key={q + r} opacity={passo === iImpl ? 0.45 : passo === 1 && !atual ? (umaDeCada ? 0.9 : 0.45) : 1}><Traco a={pv[q]} b={pv[r]} k={k} cor={i >= 0 ? corEtapa(i) : cor} larg={atual ? 2.6 : 1.5} tracejado={!a0.postos.has(q) || !a0.postos.has(r)} /></g> })}
      {!semEscala && !antes && pronto && passo > 0 && !(emProva && prova.faltam.length) && c.extras?.(a.p, mmPx, k, fase, e.titulo, medido, opc)}
      {!antes && !exp && verImpl && fantasma && passo === iImpl && passo > 0 && vizinhos.map((o, i) => <Fantasma key={`viz${i}`}>{c.implante!.desenho(a.p, mmPxImpl, k, o)}</Fantasma>)}
      {!antes && compAuto && verComp && passo === iConf && compAuto.desenho(k)}
      {!antes && pronto && verImpl && !semEscala && c.implante && passo >= iImpl && passo > 0 && (previa && passo === iImpl
        ? <EscalaExemploCtx.Provider value={escalaExemplo}><Fantasma>{c.implante.desenho(a.p, mmPxImpl, k, opc)}</Fantasma><g className="c-impl c-previa">{c.implante.desenho({ ...a.p, ...pl.plano!.pontos }, mmPxImpl, k, pl.plano!.opcoes)}</g></EscalaExemploCtx.Provider>
        : <EscalaExemploCtx.Provider value={escalaExemplo}><g className="c-impl">{c.implante.desenho(a.p, mmPxImpl, k, opc)}</g></EscalaExemploCtx.Provider>)}
      {c.orientacao && (exp || (!seloOr && !oriUnica)) && (c.orientacao.length < 2 || Math.abs(c.orientacao[1].p.x - c.orientacao[0].p.x) / k > 150) && c.orientacao.map((o) => <text key={o.texto} x={o.p.x} y={o.p.y} textAnchor={o.fim ? 'end' : 'start'} fontSize={12 * k} fill="#e8ecea" stroke="#0b0c0d" strokeWidth={3 * k} paintOrder="stroke" fontWeight={700} letterSpacing=".06em" fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" style={{ pointerEvents: 'none', textTransform: 'uppercase' }}>{o.texto}</text>)}
      {/* rótulo da medida do lado com mais espaço (perto da borda direita, vai para a esquerda do segmento) */}
      {passo === 0 && !semRegua && medido && !usouDicom && (() => { const dir = Math.max(a.p.calA.x, a.p.calB.x), esq = Math.min(a.p.calA.x, a.p.calB.x), fim = dir + 70 * k > c.largura
        return <Etiqueta referencia="sem" p={vec(fim ? esq - 12 * k : dir + 12 * k, (a.p.calA.y + a.p.calB.y) / 2 + 4 * k)} k={k} cor={COR.calib} fim={fim}>{f1(mm)} mm</Etiqueta> })()}
      {Object.keys(a.p).filter((k2) => visiveis.has(k2) && (!exp || !propria || a0.postos.has(k2))).map((k2) => (
        <g key={k2} opacity={emProva || a0.postos.has(k2) || (umaDeCada && ativos.has(k2)) ? undefined : OPACIDADE_SUGESTAO}><Marco p={pv[k2]} k={k} nome={a0.postos.has(k2) ? nomePorMarco(k2) : `${nomePorMarco(k2)} (sugestão, a confirmar)`}
          onDown={alvoSug || (propria && passo === 0) ? (ev) => { pegouMarco.current = true; a0.pegar(k2, visiveis, pv)(ev) } : a.pegar(k2, visiveis)} aoTeclado={alvoSug ? a0.teclar(k2, pv) : a.teclar(k2)}
          cor={passo === 1 && etapaDoMarco(etapasMarcar, k2) >= 0 ? corEtapa(etapaDoMarco(etapasMarcar, k2)) : eCal(k2) ? COR.calib : c.implante?.marcos.includes(k2) ? MOLDE.ciano : k2.startsWith('traco') ? COR.traco : k2.endsWith('CA') || k2.endsWith('CB') || chavesC.includes(k2) ? CINZA : COR.marco}
          apagado={(passo === 1 || passo === iImpl) && !ativos.has(k2)} ativo={((passo === 1 || passo === iImpl) && ativos.has(k2)) || (!emProva && a0.alvo === k2)}
          n={passo === 1 && !emProva && !exp && etapaDoMarco(etapasMarcar, k2) >= 0 ? ordemMarco.get(k2) : undefined} feito={pontoFeito(k2)} /></g>
      ))}
      {!exp && !antes && mira.desenhar(k)}
      {umaDeCada && !exp && alvos.map((k2) => <AnelAlvo key={`alvo-${k2}`} p={pv[k2]} k={k} cor={corEtapa(etapa)} falta={propria && !a0.postos.has(k2)}
        selo={alvoSug && !a0.postos.has(k2) && sug.get(k2) ? seloDoNivel(sug.get(k2)!.nivel) : undefined} />)}
      {(umaDeCada || passo === iConf || exp) && <RotulosMarcar k={k} vista={{ x: 0, y: 0, w: c.largura, h: c.altura }}
        pontos={umaDeCada && !exp ? alvos.map((k2) => ({ p: pv[k2], cor: corEtapa(etapa), nome: nomeNaEtapa(k2), selo: alvoSug && !a0.postos.has(k2) && sug.has(k2) })) : []}
        linhas={[...new Map(rotLinhas.map((x) => [x.i, x])).values()].sort((x, y) => (x.i === etapa ? -1 : y.i === etapa ? 1 : x.i - y.i))
          .map((x) => { const tit = etapasMarcar[x.i].titulo, rl = c.rotuloLinha?.(tit, a.p, mmPx)
          // o número medido só com a etapa feita: na radiografia própria, com os pontos postos; no caso pronto, da etapa atual para trás
          const feita = propria ? etapasMarcar[x.i].marcos.every((q) => a0.postos.has(q)) : passo !== 1 || x.i <= etapa
          return { a: x.a, b: x.b, cor: corEtapa(x.i), texto: rl?.texto ?? c.curto(tit), sub: feita ? rl?.sub : undefined, ancora: rl?.ancora && (() => { const an = rl.ancora!(k); return passo === 1 && x.i !== etapa ? { ...an, alvo: undefined } : an })() } })} />}
      {prova.fase === 'gabarito' && chavesProva.map((q) => <PontoGabarito key={`g-${q}`} g={inicial[q]} sua={a.p[q]} k={k} />)}
      {!antes && !exp && <>{medir.defs}{medir.previa(k)}{rede.previa(k)}</>}
    </>}
  </> }

  const dock: (Ferramenta | '|')[] = passo === 1 && !vazio && !escolherVista ? [...(medir.dock ? [medir.dock] : []), ...etapasMarcar.map((x, i) => ({ id: String(i), rot: c.curto(x.titulo), icone: x.marcos.length === 1 ? 'ponto' : 'linha', nome: x.titulo, frase: x.acao, figuraNode: c.figuraDica?.(x.titulo, (q) => ordemMarco.get(q)), pontos: propria ? [x.marcos.filter((q) => a0.postos.has(q)).length, x.marcos.length] as [number, number] : undefined, feito: propria ? x.marcos.every((q) => a0.postos.has(q)) : i < etapa, cor: corEtapa(i) }))] : []
  // prova: um toque põe o próximo marco que falta (o da etapa primeiro) e a etapa segue o próximo que falta
  const proximoProva = emProva ? [...e.marcos, ...chavesProva].find((k) => chavesProva.includes(k) && !posto(a.p[k])) : undefined
  const tocarProva = (p: Vec) => {
    if (passo !== 1 || prova.fase !== 'marcando') return
    const k = prova.tocar(p, [...e.marcos, ...chavesProva])
    if (!k) return
    const seguinte = [...e.marcos, ...chavesProva].find((x) => chavesProva.includes(x) && x !== k && !posto(a.p[x]))
    const i = seguinte ? etapasMarcar.findIndex((x) => x.marcos.includes(seguinte)) : -1
    if (i >= 0 && i !== etapa) setEtapa(i)
  }
  // cortina do Conferir: plano × pós-operatório real do mesmo paciente; sem ele, antes × plano (ou antes × depois)
  const [cortinaBruta, setCortina] = useState(false)
  // caso do autor com pós real: os quatro modos (Plano, Cortina, Pós real, Lado a lado) no lugar do botão da cortina
  // o pós real e o planejado × realizado são do caso do autor: nunca numa radiografia própria
  const tts = chave === CHAVE_TTS && !propria
  const [posModo, setPosModo] = useState<ModoPos>('nao')
  const cortina = tts ? posModo === 'cortina' : cortinaBruta
  const posReal = !propria ? c.posReal : undefined
  const temCortina = !vazio && pronto && !semEscala && passo === iConf && passo > 0 && (!!posReal || verImpl)
  // alinhar: o pós vai às coordenadas do pré por dois pares anatômicos (só a tela; nenhuma medida usa)
  const alin = useAlinhamento(`fratura:${chave}`, posReal?.alinhar)
  const [alinhando, setAlinhando] = useState(false)
  const modoAlinhar = alinhando && cortina && temCortina && !!posReal && !!alin
  const cortinaVisor = temCortina && cortina && !modoAlinhar ? (posReal
    ? { a: (k: number) => cena(k), b: () => <PosAlinhado img={posReal} pares={alin?.pares} />, rotA: 'Plano', rotB: 'Pós real', fechar: () => (tts ? setPosModo('nao') : setCortina(false)) }
    : { a: (k: number) => cena(k, false, true), rotA: 'Antes', rotB: c.rotImplante === 'Osteotomia' ? 'Depois' : 'Plano', fechar: () => setCortina(false) }) : undefined
  const botaoCortina = temCortina && <>
    <button type="button" className={`v-btn ${cortina ? 'primario' : 'borda'} largo`} aria-pressed={cortina} onClick={() => { setCortina((v) => !v); setAlinhando(false) }}>
      <Icone nome="cortina" tam={18} />{posReal ? 'Plano × pós-operatório real' : c.rotImplante === 'Osteotomia' ? 'Antes × depois' : 'Antes × plano'}</button>
    {cortina && posReal && alin && <PainelAlinhar ativo={modoAlinhar} pares={alin.pares} mudou={alin.mudou} alternar={() => setAlinhando((v) => !v)} restaurar={alin.restaurar} />}
  </>
  // ---- caso do autor (pré e pós): escalas, quadro planejado × realizado e os quatro modos do visor ----
  const medPos = useMemo(() => medirPos(), [])
  const escPos = useMemo(() => estimativasEscalaPos(), [])
  const ttPlano = tts && passo === iConf && pronto ? tamanhosSaoTT(a.p, mmPx, opc) : null
  const planoNum: PlanoNumeros | null = ttPlano ? { hasteDiamMm: hasteDe(opc).distMm, hasteCompMm: hasteDe(opc).curtaMm, anguloGraus: opc.angulo, cefMedidoMm: ttPlano.cefMedido, cefPlanoMm: opc.cefalicoMm ?? ttPlano.cefMm,
    pontaApiceApMm: ttPlano.pontaApice, tadPlanoMm: 2 * ttPlano.pontaApice, ccdSaoGraus: ttPlano.ccd,
    ccdFraturaGraus: (() => { const f = geoFemur(a.p); return anguloColoDiafise(f.centro, f.meioColo, a.p.diafA, a.p.diafB) })() } : null
  const linhasTTS = planoNum ? compararTT(planoNum, medPos).map(comReferenciaTT) : []
  const lwtTTS = tts && pronto && medido && !(emProva && prova.faltam.length) ? paredeLateral(a.p, mmPx).espessuraMm : null
  const aoTTS = sugestaoAO(lwtTTS)
  const rPre = mmPx / medPos.mmPx // um pixel do pré em pixels do pós (cada radiografia na sua escala; lado a lado usa a escala do pós)
  const larguraLado = TTS_PRE.ap.w * rPre + 24 + TTS_POS.ap.w
  const posVisor = tts && passo === iConf && (posModo === 'pos' || posModo === 'lado')
  const cenaPosTT = (k: number) => <CenaPosTT k={k} med={medPos} />
  const cenaLadoTT = (k: number) => <>
    <defs><clipPath id="tts-clip-pre"><rect x={0} y={0} width={TTS_PRE.ap.w} height={TTS_PRE.ap.h} /></clipPath></defs>
    <g transform={`scale(${rPre})`}><g clipPath="url(#tts-clip-pre)">{cena(k / rPre, false, false, true)}</g></g>
    <g transform={`translate(${TTS_PRE.ap.w * rPre + 24} 0)`}><CenaPosTT k={k} med={medPos} soAp /></g>
  </>
  const blocoTTS = tts && <div className="v-bloco">
    <h3>Pós-operatório real</h3>
    <Seg rotulo="Pós-operatório real" cheio opcoes={[{ v: 'nao' as const, r: 'Plano' }, { v: 'cortina' as const, r: 'Cortina' }, { v: 'pos' as const, r: 'Pós real' }, { v: 'lado' as const, r: 'Lado a lado' }]} valor={posModo}
      aoMudar={(m) => { setPosModo(m); setAlinhando(false) }} />
    {posModo === 'cortina' && alin && <PainelAlinhar ativo={modoAlinhar} pares={alin.pares} mudou={alin.mudou} alternar={() => setAlinhando((v) => !v)} restaurar={alin.restaurar} />}
    <p className="v-nota"><b>{aoTTS.codigo ? `AO/OTA ${aoTTS.codigo} sugerida` : 'AO/OTA sem sugestão'}</b> <span className="v-selo-conferir">{aoTTS.selo}</span>. {aoTTS.porque} Fonte: {aoTTS.fonte}. A decisão é sua.</p>
    {planoNum && <table className="v-tabela v-pxr">
      <thead><tr><th /><th>Planejado (pré)</th><th>Realizado (pós)</th></tr></thead>
      <tbody>{linhasTTS.map((l) => <tr key={l.rot}><td>{l.rot}{l.conferir && <span className="v-selo-conferir">conferir</span>}{l.nota && <small>{l.nota}</small>}<small>{l.referencia}</small></td><td>{l.plano}</td><td>{l.pos}</td></tr>)}</tbody>
    </table>}
    <p className="v-nota"><b>Escala do pós</b> (cada radiografia tem a sua): pela haste, três estimativas. Diâmetro distal {fs(escPos.diametro.nominalMm, 0)} mm em {fs(escPos.diametro.px, 1)} px = <b>{fs(escPos.diametro.mmPx, 3)} mm/px</b> (adotada); comprimento 170 mm em {fs(escPos.comprimento.px, 0)} px = {fs(escPos.comprimento.mmPx, 3)} mm/px ({fs(escPos.divergenciasPct.comprimento, 1)}%); parafuso de 85 mm em {fs(escPos.parafuso.px, 0)} px = {fs(escPos.parafuso.mmPx, 3)} mm/px (+{fs(escPos.divergenciasPct.parafuso, 1)}%, só pode sair maior porque a AP encurta o parafuso). Incerteza ±{fs(escPos.incertezaRelativa * 100, 0)}%. · {SEM_REFERENCIA}</p>
    <p className="v-nota"><b>Escala do pré</b>: a cabeça femoral direita (sã) mede {fs(ESC_PRE_TTS.cabecaPosPx, 0)} px no pós ({fs(ESC_PRE_TTS.cabecaMm, 1)} mm) e {fs(ESC_PRE_TTS.cabecaPrePx, 0)} px no pré, então o pré tem <b>{fs(ESC_PRE_TTS.mmPx, 3)} mm/px</b>, ±{fs(ESC_PRE_TTS.incertezaRelativa * 100, 0)}%. Conferências: {ESC_PRE_TTS.conferencias.map((x) => `${x.rot.toLowerCase()} ${fs(x.mmPx, 3)} mm/px (${x.divergenciaPct > 0 ? '+' : ''}${fs(x.divergenciaPct, 1)}%)`).join('; ')}. A incerteza cobre a maior divergência. · {SEM_REFERENCIA}</p>
  </div>
  const cenaAlinhar = (k: number) => <CenaAlinhar pre={imagens} img={posReal!} pares={alin!.pares} k={k} mover={alin!.mover} />
  // o painel do ponto atual fica logo abaixo da instrução (antes do guia e do Medir sozinho)
  const alvoManual = a0.alvo ?? kToque
  const painelAlvo = alvoSug && passo === 1 && (!tut.guiaLigado || kAceitar || altas.length > 0 || !fonteTut?.pontos.some(p => p.id === kToque)) && <PainelAlvo cor={corEtapa(etapa)} sugerido={!a0.alvo && kAceitar ? { n: ordemMarco.get(kAceitar), nome: (multiplas && ativa ? cap(ativa) + ' · ' : '') + nomeNaEtapa(kAceitar), nivel: sug.get(kAceitar)!.nivel } : undefined}
    toque={alvoManual ? { n: ordemMarco.get(alvoManual), nome: nomeNaEtapa(alvoManual) } : undefined} aceitarPonto={aceitarPonto} aceitarEtapa={aceitarEtapa}
    dicaToque={ativa ? `Toque ${destino}. Depois, arraste para ajustar.` : medir.resultado ? 'Sem sugestão para este ponto: toque no lugar certo da radiografia. Depois, arraste para ajustar.' : 'Toque no lugar certo da radiografia, ou use Medir sozinho para sugerir os pontos.'}
    nEtapa={Object.keys(aceitarSugestoes(e.marcos, a0.postos, sug)).length} aceitarAltas={aceitarAltas} nAltas={altas.length} />
  const panoramica = passo > 0 && pronto && !emProva ? c.panoramica?.(a.p, e) : undefined
  const visorBase = <VisorSvg faixa={faixa} variasImagens={c.imagens.length > 1} largura={c.largura} altura={c.altura} enquadrarPasso={panoramica && `${passo}-${e.titulo}`}
    lupa={panoramica && { regiao: panoramica.joelho, titulo: 'Joelho ampliado' }}
    foco={vazio ? undefined : medir.foco ?? (passo === 1 && panoramica ? panoramica.medida : foco)} cena={modoAlinhar ? cenaAlinhar : cena} cortina={cortinaVisor} vizinhos={vizinhos.length > 0 && passo === iImpl && passo > 0} aoMover={a.mover} aoCancelar={a.cancelar}
    aoTocar={prova.fase === 'marcando' && passo === 1 ? tocarProva : !emProva && a0.alvo && passo === 1 ? (q) => { if (a0.alvo && permite(a0.alvo, q)) a0.colocarAlvo(q, c) } : calToque || (alvoSug && passo === 1) ? tocarMarcar : undefined} aoSoltar={() => { pegouMarco.current = false; a.soltar() }}
    sobre={vazio
      ? <div className="v-vazio-rx"><div><Icone nome="imagem" tam={34} /><h2>{c.semImagem!.titulo}</h2><p>{c.semImagem!.texto}</p>
        <button type="button" className="v-btn primario" onClick={() => arquivo.current?.click()}><Icone nome="arquivo" tam={18} />Abrir minha radiografia</button></div></div>
      : <>{!medido
        ? <button type="button" className={propria ? "v-selo erro" : "v-selo alerta"} onClick={() => { setPasso(0); setEtapa(0) }} title={parafuso ? `Digitar o diâmetro real do ${nomeImpl}` : 'Calibrar numa medida real'}><i />{propria ? 'Sem calibração' : parafuso ? `Em diâmetros do ${nomeImpl}, não em mm` : 'Escala de exemplo, não medida'}</button>
        : <span className="v-selo v-selo-escala"><i />{fs(mmPx, 3)} mm/px · {usouDicom ? 'DICOM' : parafuso ? `diâmetro do ${nomeImpl}` : c.regua?.pronta ? 'cabeça direita, escala do pós' : c.regua ? 'régua da imagem' : c.semMarcador || propria ? 'sua medida' : 'esfera medida'}</span>}
        {seloOr && prova.fase !== 'gabarito' && <span className="v-orient">{c.seloOrientacao!.texto}</span>}
        {!seloOr && oriUnica && prova.fase !== 'gabarito' && <span className="v-orient">{oriUnica}</span>}
        {prova.fase === 'gabarito' && passo === 1 && <LegendaGabarito />}
        {pontoDuplo && !fechada && <div className="v-pop v-pop-punho" role="dialog" aria-label="Conferir o ponto sugerido"
          style={{ position: 'absolute', ...(pv[pontoDuplo].x < c.largura / 2 ? { right: 'var(--reserva-zoom, 12px)' } : { left: 12 }), width: 'min(274px, calc(100% - 12px - var(--reserva-zoom, 12px)))', zIndex: 3, pointerEvents: 'auto' }}
          onPointerDown={ev => ev.stopPropagation()} onClick={ev => ev.stopPropagation()}>
          <div className="v-pop-topo"><b className="v-pop-n">{ordemMarco.get(pontoDuplo)}</b>
            <span className="v-pop-nome">{nomeNaEtapa(pontoDuplo)}</span><i className={'c-' + sug.get(pontoDuplo)!.nivel}>{sug.get(pontoDuplo)!.nivel}</i></div>
          <div className="v-pop-cont">{medir.resultado?.vistas?.[0].ids.includes(pontoDuplo) ? 'PA' : 'Perfil'} · {ajuste === pontoDuplo ? 'Arraste o alvo ou toque na posição correta.' : 'Confira a sugestão.'}</div>
          <div className="v-pop-bt">
            <button type="button" className="v-btn verde" onClick={aceitarPonto}>Aceitar <kbd>Enter</kbd></button>
            <button type="button" className="v-btn borda" onClick={() => setAjuste(ajuste === pontoDuplo ? null : pontoDuplo)}>{ajuste === pontoDuplo ? 'Cancelar ajuste' : 'Ajustar'}</button>
          </div>
          <div className="v-pop-links"><button type="button" onClick={pular}>Pular / marcar depois</button>
            <button type="button" onClick={() => setFechada(true)}>Fechar e usar o painel (Esc)</button></div>
        </div>}
        {alvoSug && passo === 1 && !pontoDuplo && !medir.lendo && <AvisoToque destino={destino} erro={!!pontoIncorreto && pontoIncorreto === alvoManual} cor={corEtapa(etapa)} ponto={alvoManual ? { n: ordemMarco.get(alvoManual), nome: nomeNaEtapa(alvoManual) } : undefined} />}
        <Dock itens={dock} ativa={String(etapa)} aoEscolher={(id) => (id === 'medir-sozinho' ? medir.acionar() : setEtapa(Number(id)))} /><span className="v-credito">{c.credito}</span></>} />
  // pós real e lado a lado: outra cena (o pós na própria escala), só leitura
  const visor = posVisor
    ? <VisorSvg key={posModo} largura={posModo === 'pos' ? TTS_POS.qd.x + TTS_POS.qd.w + 30 : larguraLado + 30} altura={posModo === 'pos' ? TTS_POS.ap.h : Math.max(TTS_PRE.ap.h * rPre, TTS_POS.ap.h)} cena={posModo === 'pos' ? cenaPosTT : cenaLadoTT}
      aoMover={() => undefined} aoSoltar={() => undefined}
      sobre={<><span className="v-selo v-selo-escala"><i />{posModo === 'pos' ? `Pós real · ${fs(medPos.mmPx, 3)} mm/px · pela haste (11 mm)` : `Lado a lado, mesma escala em mm · pré ${fs(mmPx, 3)} · pós ${fs(medPos.mmPx, 3)} mm/px`} · {SEM_REFERENCIA}</span><span className="v-credito">{c.credito}</span></>} />
    : visorBase

  // laudo (P2): síntese, régua, classificação sugerida e o que os livros descrevem, no lugar dos cartões do Conferir
  const aguardaMedida = c.laudoPendente?.(medidas)
  const laudo = !aguardaMedida && !semEscala && temLaudo(chave) && (!rd || medidas.length === medidas0.length)
  const cartoesConf = [...medidas, ...(verImpl ? medImpl : []).filter((m) => !medidas.some((x) => x.rot === m.rot))]
  const ori = `${c.seloOrientacao?.texto ?? ''} ${c.orientacao?.map((o) => o.texto).join(' ') ?? ''}`
  const ladoPadrao = /direit/i.test(ori) ? 'D' as const : /esquerd/i.test(ori) ? 'E' as const : '' as const
  // orientação pelos critérios: só onde há critério com fonte cadastrada (laudo/criterios.ts); sem ele, a caixa não aparece
  const conjuntoCrit = criteriosDe(chave === CHAVE_TTS && propria ? rota : chave)
  const critRes = (() => {
    if (conjuntoCrit && (chave === 'diafise' || chave === 'diafise:tibia')) {
      return avaliarCriterios(conjuntoCrit, valoresDiafise(a0.p, a0.postos, !propria || incidencia === 'ap' || incidencia === 'ap-perfil'))
    }
    if (chave === 'pe' && pronto) return criteriosDoHalux(medidas)
    if (!conjuntoCrit) return null
    if (tts) return avaliarCriterios(conjuntoCrit, {}) // sem perfil nem ápice no eixo do colo
    if (rota === 'transtrocanterica') {
      const valida = pronto && medido && Number.isFinite(mmPx) && mmPx > 0 && !(emProva && prova.faltam.length)
      if (chave === 'transtrocanterica:dhs-pos') {
        return avaliarCriterios(conjuntoCrit, { tad: valida ? tadDhs(pCalc, mmPx, true).tadMm : undefined })
      }
      if (escolha['AO/OTA 31A'] === 'A3') return null
      return avaliarCriterios(conjuntoCrit, { 'parede-lateral': valida ? paredeLateral(pCalc, mmPx).espessuraMm ?? undefined : undefined })
    }
    if (chave !== 'radio-distal') return null
    const d = dadosDiscussaoRD(a0.p, incidencia, a0.postos, mmPx, vistaEscala, !propria, usouDicom).medidas
    return avaliarCriterios(conjuntoCrit, { 'tilt-dorsal': d.tiltDorsalGraus, 'degrau-articular': d.degrauArticularMm, 'gap-articular': d.deslocamentoArticularMm })
  })()
  const incTxt = propria && incidencia !== 'nao-sei' ? nomeVista : undefined
  const implantesTxt = [...(verImpl && pronto ? medidasEmTexto(chave, medImpl, !medido) : []),
    ...(tts && pronto ? [aoTTS.codigo ? `Classificação sugerida AO/OTA ${aoTTS.codigo} (conferir; escolha sua)` : 'AO/OTA sem sugestão. Confira o traço e a parede lateral.', ...linhasTTS.map((l) => `${l.rot}: planejado ${l.plano}; realizado ${l.pos} · ${l.referencia}`),
      `Escala do pós pela haste: ${fs(escPos.adotada.mmPx, 3)} mm/px (diâmetro 11 mm; comprimento ${fs(escPos.comprimento.mmPx, 3)}; parafuso ${fs(escPos.parafuso.mmPx, 3)}), ±${fs(escPos.incertezaRelativa * 100, 0)}% · ${SEM_REFERENCIA}`,
      `Escala do pré pela cabeça direita: ${fs(ESC_PRE_TTS.mmPx, 3)} mm/px, ±${fs(ESC_PRE_TTS.incertezaRelativa * 100, 0)}% · ${SEM_REFERENCIA}`] : [])]
  // texto do prontuário (botão do Conferir e item do menu Salvar e exportar): o mesmo do laudo, ou o genérico quando não há laudo
  const textoPront = () => laudo && pronto
    ? textoDoLaudo(chave, cartoesConf, !medido, { ladoPadrao, incidencia: incTxt, implantes: implantesTxt, criterios: critRes })
    : textoProntuarioGenerico({ data: new Date(), titulo: TITULO[chave] ?? TITULO[rota] ?? rota, lado: ladoPadrao, incidencia: incTxt, medidas: temMedidas ? medidasEmTexto(chave, medidas, !medido) : [],
      classificacoes: linhaClassif ? [linhaClassif] : [], implantes: implantesTxt, escala: usouDicom ? 'escala DICOM calibrada no paciente' : medido ? 'escala calibrada pelo usuário' : semEscala || rd ? 'sem calibração, só ângulos' : 'escala de exemplo, milímetros aproximados', criterios: linhaProntuarioCriterios(critRes) })
  const classifs = c.classificacoes ?? []
  const cl = classifs[Math.min(sist, classifs.length - 1)]
  const linhaClassif = classifs.filter((x) => escolha[x.nome]).map((x) => `${x.nome} ${escolha[x.nome]} (marcado pelo usuário)`).join(' · ')
  const blocoClassif = cl && <div className="v-classif">
    <h3>{cl.ajuda ? <RotAjuda item={cl.ajuda}>Classificação: ajuda</RotAjuda> : 'Classificação: ajuda'}</h3>
    {classifs.length > 1 && <SegP cheio pergunta="Qual classificação?" opcoes={classifs.map((x, i) => ({ v: i, r: x.nome }))} valor={sist} aoMudar={setSist} />}
    <p className="v-nota">{cl.pergunta} Você escolhe; o app não classifica.</p>
    {cl.opcoes.map((o) => <button key={o.v} type="button" className={`v-crit${escolha[cl.nome] === o.v ? ' on' : ''}`} aria-pressed={escolha[cl.nome] === o.v}
      onClick={() => setEscolha({ ...escolha, [cl.nome]: escolha[cl.nome] === o.v ? '' : o.v })}><b>{o.v}</b><span>{o.criterio}</span></button>)}
    {linhaClassif && <p className="v-nota">Você marcou: <b>{linhaClassif.replace(/ \(marcado pelo usuário\)/g, '')}</b></p>}
  </div>

  const linkComparar = c.comparar && !propria && <a className="v-btn borda largo" style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44, padding: '8px 12px', textAlign: 'center', lineHeight: 1.3 }} href={c.comparar.href}><Icone nome="imagem" tam={18} />{c.comparar.rot}</a>
  // molde em escala (PDF com régua de 100 mm): a região do implante no tamanho real × a ampliação escolhida
  const [amp, setAmp] = useAmpliacao()
  const bloqueioEscala = bloqueioMoldeFratura(pronto, mmPx, propria || parafuso, medido)
  const imprimirEscala = async () => {
    if (bloqueioEscala) return
    const img = await montarImagem({ largura: c.largura, altura: c.altura, cena: (k) => cena(k, true) })
    baixarPdfEmEscala({ fonte: img, w: c.largura, h: c.altura, mmPx, regiao: c.implante?.foco ?? caixaMarcos(), amp, escalaMedida: medido,
      titulo: `${TITULO[chave] ?? TITULO[rota] ?? rota} · ${c.rotImplante ?? 'molde'}`, credito: creditoExp, nome: nomeArq })
  }
  const seletorVista = !ordemPendente && par?.origem !== 'arquivos' && propria && aoMudarIncidencia && passo === 0 && <div className={`v-bloco${escolherVista ? ' v-pergunta' : ''}`}>
    <h3>{escolherVista ? 'Qual é a incidência desta radiografia?' : 'Incidência da imagem'}</h3>
    <Seg<Incidencia> grade rotulo="Incidência da imagem" opcoes={rd ? opcoesVista.map(o => ({ ...o, r: o.v === 'ap' ? 'PA' : o.v === 'ap-perfil' ? 'PA + perfil' : o.r })) : opcoesVista} valor={incidencia} aoMudar={(v) => {
      if (v !== incidencia && ((!a0.postos.size && !medidoBruto) || window.confirm('Mudar a incidência limpa os pontos, ajustes e calibração desta imagem. Continuar?'))) aoMudarIncidencia(v)
    }} />
    {escolherVista && <p className="v-aviso">{incompativel ? `${nomeVista} é incompatível com esta ferramenta.` : 'Informe a vista para iniciar a marcação.'} Escolha um par apenas se as duas vistas estiverem na mesma imagem.</p>}
  </div>
  let painel: ReactNode
  if (vazio) painel = <>
    <Instrucao n={1} titulo="Sua radiografia" frase={c.semImagem!.frase ?? 'Abra uma AP da bacia ou do quadril para começar.'} />
    <p className="v-nota">A imagem fica só neste aparelho. Use radiografia sem nome nem dados do paciente.</p>
    {erroArq && <p className="v-aviso">{erroArq}</p>}
  </>
  else if (passo === 0 && propria) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase={RADIOGRAFIA[chave] || [...new Set(etapasTodas.map(x => x.vista).filter(Boolean))].join(' e ') || RADIOGRAFIA[rota]} />
    {seletorVista}
    {!escolherVista && <>
      {ofereceDicom && <button type="button" className="v-btn borda largo" aria-pressed={usouDicom} onClick={() => setUsarDicom(!usouDicom)}>
        {usouDicom ? 'Trocar por régua ou esfera' : 'Usar escala DICOM calibrada no paciente'}</button>}
      {usouDicom ? <p className="v-nota">Escala DICOM de {fs(mmPx, 3)} mm/px. Confira a calibração antes de usar.</p> : <>
        {calToque && mira.botao}
        {compostaRD && <p className="v-aviso"> {par ? `Toque na PA, à ${par.perfilEsquerda ? 'direita' : 'esquerda'}.` : 'Calibre apenas a vista PA.'} A escala não será usada no perfil.</p>}
        {par && pontoIncorreto && <p role="alert" className="v-aviso">Ponto fora da PA. Tente novamente na vista indicada.</p>}
        {!medido ? calibrar.painel() : <>
          <p className="v-nota">Confira as pontas da referência e arraste para ajustar.</p>
          {avisoErro(erroEscala) && <p className="v-aviso">{avisoErro(erroEscala)}</p>}
          <Cartoes itens={[{ rot: 'Escala', val: fs(mmPx, 3), un: 'mm/px' }, cartaoErro(erroEscala,
            usandoReferencia && referencia.escala.metodo === 'esfera' ? 'ajuste da borda + meio pixel' : undefined)]} />
          <button type="button" className="v-btn borda largo" onClick={() => { setReferencia(undefined); setMedido(0) }}>Calibrar de novo</button>
        </>}
      </>}
    </>}
  </>
  else if (passo === 0 && semRegua) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase="Sem esfera nem régua nesta imagem." />
    <p className="v-aviso">{c.semMarcador}</p>
    <Cartoes chave={chave} itens={[{ rot: 'Escala', val: fs(mmPx, 3), un: 'mm/px', nota: 'de exemplo, não medida' }]} />
    <button type="button" className="v-btn borda largo" onClick={() => setCalibrando(true)}><Icone nome="regua" tam={18} />Calibrar numa medida conhecida</button>
  </>
  else if (passo === 0) {
    painel = <>
      <Instrucao n={1} titulo="Calibrar" frase={parafuso ? c.escalaParafuso!.frase : c.regua ? c.regua.frase : c.semMarcador || propria ? 'Leve os pontos azuis às pontas de algo de tamanho conhecido e digite a medida real.' : 'Leve os pontos azuis às bordas opostas da esfera e digite o diâmetro real.'} />
      {compostaRD && <p className="v-aviso">{ordemPendente ? 'Confirme a ordem das vistas antes de calibrar.' : `Coloque as duas pontas na PA, à ${par?.perfilEsquerda ? 'direita' : 'esquerda'}. A escala não será usada no perfil.`}</p>}
      <label className="v-campo"><span style={{ flex: 1, fontWeight: 600 }}>{parafuso ? `Diâmetro real do ${nomeImpl}` : c.regua ? c.regua.rot : c.semMarcador || propria ? 'Medida real' : 'Diâmetro real da esfera'}</span>
        <input type="number" inputMode="decimal" step={0.5} min={min} max={max} placeholder="mm" value={entradaMm}
          onChange={(ev) => { setEntradaMm(ev.target.value); const v = ev.target.value === '' ? NaN : +ev.target.value; if (v >= min && v <= max) { setMm(v); setMedido(1); feitos.marcar(0) } else setMedido(0) }} /> mm</label>
      {!!medido && <Cartoes itens={[{ rot: 'Escala', val: fs(mmPx, 3), un: 'mm/px' }, cartaoErro(incertezaDuasPontas(a.p.calA, a.p.calB, mm))]} />}
      {!!medido && avisoErro(incertezaDuasPontas(a.p.calA, a.p.calB, mm)) && <p className="v-aviso">{avisoErro(incertezaDuasPontas(a.p.calA, a.p.calB, mm))}</p>}
      {!medido && <p className="v-nota">{parafuso ? c.escalaParafuso!.nota : c.regua ? c.regua.nota : `${!propria && !c.semMarcador ? 'A fonte não informa o diâmetro da esfera. ' : ''}Até você digitar a medida real, os milímetros são de exemplo, não medidos.`}</p>}
    </>
  }
  else if (passo === 1 && emProva) {
    const gab = { ...inicial, calA: a.p.calA, calB: a.p.calB }
    const pontosGab = Object.fromEntries(chavesProva.map((k) => [k, inicial[k]]))
    painel = <>
      <Instrucao n={2} titulo="Modo prova" frase={fraseProva(prova.fase, proximoProva && nomePorMarco(proximoProva))} />
      {prova.fase === 'gabarito' && <ResultadoProva chave={chave} distancias={distanciasAoGabarito(a.p, pontosGab, mmPx)} nomeDe={nomePorMarco} escalaExemplo={!medido}
        difs={diferencasMedidas(medidas, c.medidas(gab, mmPx, medido, opc))} />}
      <button type="button" className="v-btn borda largo" onClick={prova.sair}>Sair da prova</button>
    </>
  }
  else if (passo === 1) painel = <>
    {chave === 'tornozelo' && !escolherVista && <EvidenciaTornozelo marcar />}
    {!escolherVista && <Instrucao n={2} titulo={e.titulo} cor={corEtapa(etapa)} frase={<>{e.acao}{e.explica?.map((t) => <small key={t} className="v-explica">{t}</small>)}<OrdemPontos cor={corEtapa(etapa)}
      itens={e.marcos.filter((k2) => ordemMarco.has(k2) && (!alvoSug || k2 === (kAceitar ?? kToque))).map((k2) => ({ n: ordemMarco.get(k2)!, feito: pontoFeito(k2), nome: cap(e.lado === 'outro' ? nomePorMarco(k2).replace(/^outro lado: /i, '') : nomePorMarco(k2)), frase: fraseEspecifica(c.rota, k2) || undefined }))} /></>} />}
    {rede.bloco}
    {!escolherVista && <>
    <div style={{ display: 'flex', gap: 8 }}>
      <button type="button" className="v-btn borda" style={{ flex: 1 }} disabled={etapa === 0} onClick={() => setEtapa(etapa - 1)}><Icone nome="voltar" tam={18} />Anterior</button>
      <button type="button" className="v-btn borda" style={{ flex: 1 }} disabled={etapa === etapasMarcar.length - 1} onClick={() => setEtapa(etapa + 1)}>Próximo<Icone nome="seta" tam={18} /></button>
    </div>
    {c.controlesMarcar?.(opc, setOpc, propria)}
    {c.outroLado && !(rd && incidencia === 'ap') && <SegP cheio pergunta="Planejar no lado contralateral?" opcoes={[{ v: 0, r: 'Não' }, { v: 1, r: 'Sim: planejar nele' }]} valor={opc.outro ?? 0} aoMudar={(v) => { setOpc({ ...opc, outro: v }); if (v) setEtapa(etapasMarcar.length) }} />}
    {avisoMarcar}
    {semEscala && <p className="v-aviso">Sem calibração, apenas ângulos e proporções. Volte a Calibrar para medir distâncias.</p>}
    <Cartoes chave={chave} escalaExemplo={!medido} itens={comCor(medidas)} />
    {c.implante?.planejar && verImpl && !semEscala && (pronto
      ? <button type="button" className="v-btn borda largo" onClick={() => { feitos.marcar(1); setPasso(iImpl); setEtapa(0); planejarAgora() }}>
        <Icone nome="varinha" tam={18} />Marcos prontos: planejar o implante sozinho</button>
      : <button type="button" className="v-btn borda largo" disabled title="Marque antes todos os pontos na sua radiografia" style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44, lineHeight: 1.3 }}><Icone nome="varinha" tam={18} />Planejar sozinho: marque antes os pontos</button>)}
    {podeProva && <BotaoProva aoComecar={() => { prova.comecar(); setEtapa(0) }} />}
    </>}
  </>
  else if (passo === iImpl && semEscala) painel = <p className="v-aviso">Calibre a imagem antes de dimensionar o implante.</p>
  else if (passo === iImpl) painel = <>
    <Instrucao n={3} titulo={PASSOS[iImpl]} frase={typeof c.implante!.frase === 'function' ? c.implante!.frase(opc) : c.implante!.frase} />
    {avisoMarcar}
    {!emProva && c.implante!.planejar && <SugestoesTamanho key={chave} rota={rota} opcoes={opc} medido={medido}
      escalaIncompativel={medido && rd && vistaEscala !== 'perfil'}
      pronto={pronto && !faltaLimite && !(propria && temOutro && a0.faltam(chavesC).length)} mmPx={mmPx} calcular={() => c.implante!.planejar!(a0.p, mmPx, opc, ctxPlano)} />}
    {c.implante!.planejar && !emProva && pronto && <PainelPlanejar secundario plano={previaVencida ? null : pl.plano} estado={previaVencida ? 'nada' : pl.estado} planejar={planejarAgora} aplicar={aplicarPlano} descartar={() => { pl.limpar(); setAssinPrevia(null) }} desfazer={desfazerPlano}
      controles={c.implante!.planejarControles?.(opc, setOpc)} />}
    {erroPlano && <p className="v-aviso">{erroPlano}</p>}
    {c.implante!.controles(faltaLimite ? { ...opc, faltaLimite: 1 } : opc, setOpc, a.p, mmPxImpl)}
    {vizinhos.length > 0 && <label className="v-linha" style={{ cursor: 'pointer' }}><span><Icone nome="vizinhos" tam={16} /> Tamanho anterior e próximo</span>
      <input type="checkbox" checked={fantasma} onChange={(ev) => setFantasma(ev.target.checked)} /></label>}
    {avisoImpl && <p className="v-aviso">{avisoImpl}</p>}
    <Cartoes chave={chave} escalaExemplo={!medido} itens={medImpl} />
    {/* o que o desenho ainda mostra do passo de medir (ex.: inclinação, folga): continua com cartão aqui, depois dos tamanhos do implante */}
    {medidas.length > 0 && <Cartoes chave={chave} escalaExemplo={!medido} itens={medidas.filter((m) => !medImpl.some((x) => x.rot === m.rot))} />}
    {escalaExemplo && <p className="v-aviso">{AVISO_ESCALA_EXEMPLO}</p>}
    <p className="v-nota">{avisoTT(opc) ?? c.avisoImplante ?? AVISO_MOLDE}</p>
    <ImprimirEscala amp={amp} setAmp={setAmp} imprimir={() => void imprimirEscala()} bloqueio={bloqueioEscala} />
    {rota === 'transtrocanterica' && opc.tipo === 0 && <ConsultaSuprimed tipo="haste" />}
    {linkComparar}
  </>
  else painel = <>
    <Instrucao n={PASSOS.length} titulo="Conferir" frase={laudo ? 'Leia o laudo. A classificação sugerida mostra o critério; a decisão é sua.' : 'Leia as medidas. A classificação e a conduta são suas.'} />
    {tts ? blocoTTS : botaoCortina}
    {!vazio && <LegendaCores itens={etapasMarcar.map((x, i) => ({ x, i })).filter(({ x, i }) => c.linhas.some(([q, r]) => etapaDaLinha(etapasMarcar, q, r) === i && (!propria || (a0.postos.has(q) && a0.postos.has(r)))) && x.marcos.length > 0)
      .map(({ x, i }) => ({ texto: c.curto(x.titulo), cor: corEtapa(i) }))} />}
    {c.compararAuto && !propria && <button type="button" className={`v-btn ${verComp ? 'primario' : 'borda'} largo`} aria-pressed={verComp} disabled={!compAuto} onClick={() => setVerComp((v) => !v)}>
      <Icone nome="varinha" tam={18} />Plano automático × implante real</button>}
    {c.compararAuto && !propria && !compAuto && <p className="v-nota">Digite o diâmetro real do parafuso no passo Calibrar para comparar em mm.</p>}
    {compAuto && verComp && <><p className="v-aviso"><b>{AVISO_AUTO}</b> O plano é a regra com fonte; o real é o desta radiografia.</p><Cartoes chave={chave} escalaExemplo={!medido} itens={compAuto.itens} /><PorQue escolhas={compAuto.escolhas} titulo="Por que este plano" /></>}
    {avisoMarcar}
    {chave === 'colo-femur' && c.controlesMarcar?.(opc, setOpc, propria)}
    {chave === 'tornozelo' && pronto && <EvidenciaTornozelo />}
    {chave === 'colo-femur' && <EvidenciaColo />}
    {laudo && pronto ? <Laudo chave={chave} cartoes={cartoesConf} escalaExemplo={!medido} ladoPadrao={ladoPadrao} incidencia={incTxt} implantes={implantesTxt} criterios={critRes} exibirReferencias={soMedir} /> : <Cartoes chave={chave} escalaExemplo={!medido} itens={comCor(cartoesConf)} />}
    {critRes && !(laudo && pronto) && <div className="l-laudo"><CaixaCriterios r={critRes} /></div>}
    {chave === 'radio-distal' && <section className="v-criterios" aria-label="Critérios de tratamento">
      {soMedir && <h3>Critérios de tratamento</h3>}
      <CondutaRadioDistal {...dadosDiscussaoRD(a0.p, incidencia, a0.postos, mmPx, vistaEscala, !propria, usouDicom)} />
    </section>}
    {porMarco.length > 0 && <details className="v-mais"><summary>Seu traçado × pontos do exemplo</summary><div>
      <p className="v-nota">Quanto cada ponto que você moveu, sozinho, mudou as medidas. Os pontos do exemplo são os de partida do autor, não um gabarito validado.</p>
      <ul className="v-pormarco">{porMarco.slice(0, 6).map((x) => <li key={x.marco}><b>{nomePorMarco(x.marco)}</b>: {x.mudancas.slice(0, 3).map((m) => `${m.rot} ${m.delta > 0 ? '+' : ''}${f1(m.delta)}${m.un === '°' ? '°' : m.un ? ` ${m.un}` : ''}`).join(' · ')} · {SEM_REFERENCIA}</li>)}</ul>
    </div></details>}
    {chave !== 'colo-femur' && c.controlesMarcar?.(opc, setOpc, propria)}
    {!laudo && blocoClassif}
    {!c.implante && <p className="v-nota">{parafuso ? 'Medidas sobre o implante real (pós-operatório de outro paciente), para comparar com o planejamento.' : 'Só a geometria dos pontos: sem implante.'}</p>}
    {linkComparar}
  </>

  const avisoLinkPropria = linkPendente && !propria && <div className="v-aviso v-link-propria">
    <b>Plano recebido sem a radiografia.</b> Abra a mesma imagem neste aparelho para ver os marcos nela.
    <button type="button" className="v-btn borda largo" onClick={() => arquivo.current?.click()}><Icone nome="arquivo" tam={18} />Abrir a radiografia</button>
  </div>
  const seguinte = passo === 1 && iImpl > 0 && bloqueado(iImpl) ? iConf : proximoVisivel(passo, ocultosModo)
  const rodape = vazio || (propria && passo === 0 && !medido && !escolherVista) ? undefined : medir.rodape ? medir.rodape : emProva && passo === 1
    ? (prova.fase === 'marcando'
      ? <button type="button" className="v-btn primario" disabled={prova.faltam.length > 0} onClick={prova.gabarito}>Ver gabarito</button>
      : <button type="button" className="v-btn primario" onClick={() => { prova.comecar(); setEtapa(0) }}>Tentar de novo</button>)
    : passo < iConf
    ? bloqueado(seguinte)
      ? <button type="button" className="v-btn borda v-continuar" disabled>{escolherVista ? 'Escolha a incidência' : incidenciaIncompleta && !faltamVista.length ? 'Falta a outra incidência' : `Marque os pontos para continuar (${pontosVista.length - faltamVista.length}/${pontosVista.length})`}</button>
      : <button type="button" className="v-btn primario" onClick={() => { if (!semEscala || passo !== 0) feitos.marcar(passo); setPasso(seguinte); setEtapa(0) }}>{semEscala && passo === 0 ? 'Seguir só com ângulos' : PASSOS[seguinte]}<Icone nome="seta" tam={18} /></button>
    : rota === 'radio-distal' && !soMedir ? <a className="v-btn borda" href="#/placa">Placa e parafusos<Icone nome="seta" tam={18} /></a> : undefined
  const painelVistas = par && aoTrocarPar && (passo === 1 || passo === 0) && <VistasPunho par={par} largura={c.largura}
    ativa={passo === 1 ? ativa : undefined} isolada={!!faixa} aoIsolar={setIsolar} aoMudar={aoTrocarPar}
    travada={!!a0.postos.size || !!medir.resultado || !!medidoBruto || a0.podeRefazer} lendo={medir.lendo} />
  const linhaEscala = usouDicom ? `Escala DICOM calibrada no paciente · ${fs(mmPx, 3)} mm/px` : semEscala ? 'Sem calibração. Apenas ângulos e proporções.' : medido ? `Escala ${fs(mmPx, 3)} mm/px (calibrada pelo usuário: ${f1(mm)} mm${parafuso ? `, diâmetro do ${nomeImpl}` : ''})`
    : parafuso ? `Sem o diâmetro real do ${nomeImpl}: distâncias em diâmetros do ${nomeImpl} (razão corrigida pela largura do ${nomeImpl} em cada incidência), não em mm; os ângulos valem`
    : 'Escala de exemplo, não medida: os milímetros são ilustrativos; os ângulos valem'
  const creditoExp = c.creditoLongo && !propria ? c.creditoLongo : `Imagem: ${c.credito}`
  const nomeArq = `planejamento-${chave.replace(':', '-')}`
  const comparacaoExp = tts && pronto ? exportarComparacao(linhasTTS) : []
  const todas = [...medidas, ...(verImpl && passo >= iImpl && iImpl > 0 ? medImpl : [])]
  const exportar = (f?: FormatoLaudo) => exportarPng({ largura: c.largura, altura: c.altura, cena: (k) => cena(k, true), nome: nomeArq, credito: creditoExp,
    cores: { ...Object.fromEntries(comCor(todas).flatMap(m => m.cor ? [[textoDe(m.rot), m.cor]] : [])),
      Placa: MOLDE.ciano, Haste: MOLDE.ciano, 'Parafuso cefálico': MOLDE.ambar, 'Bloqueio distal': MOLDE.ambar, Escala: COR.calib },
    linhas: [`OrtoQuestões Planejador · ${TITULO[chave] ?? TITULO[rota] ?? rota} · ${PASSOS[passo].toLowerCase()} · uso educacional`, ...(temMedidas ? linhasReferencia(chave, todas, !medido) : [RESUMO_MARCAR]), linhaEscala, ...(rd ? [nomeVista + (compostaRD ? ' · escala restrita à PA' : '')] : []), ...(passo === iConf ? comparacaoExp : []), ...(laudo && pronto && passo === iConf ? linhasDoLaudo(chave, cartoesConf, !medido, false) : [])] }, f)
  const relatorio = () => exportarRelatorio({ nome: nomeArq, titulo: `OrtoQuestões Planejador · ${TITULO[chave] ?? TITULO[rota] ?? rota}`, credito: creditoExp,
    linhas: [...(rd ? [nomeVista + (compostaRD ? ' · escala restrita à PA' : '')] : []), ...(temMedidas ? todas : []).flatMap(m =>
      linhasReferencia(chave, [m], !medido).map(linha => linha + (m.nota || m.mais ? ` (${[m.nota, m.mais].filter(Boolean).join(' · ')})` : ''))), '', linhaEscala, ...(linhaClassif ? [linhaClassif] : []),
      c.implante ? (avisoTT(opc) ?? c.avisoImplante ?? AVISO_MOLDE) : parafuso ? 'Medidas sobre o implante real de um pós-operatório (outro paciente), para comparar.' : 'Só a geometria dos pontos: sem implante.', 'Valores de referência com fonte, todos a conferir; nenhum é meta nem conduta.',
      ...comparacaoExp, ...(laudo && pronto ? linhasDoLaudo(chave, cartoesConf, !medido) : [])] })
  const resumo = vazio ? undefined : semEscala && passo === 0 ? 'Sem calibração' : emProva && passo === 1 ? resumoProva(prova.fase, prova.faltam.length, chavesProva.length, prova.fase === 'gabarito' ? distanciasAoGabarito(a.p, Object.fromEntries(chavesProva.map((k) => [k, inicial[k]])), mmPx) : undefined) : passo === 0 ? (medido ? `${parafuso ? (nomeImpl === 'fio' ? 'Fio' : 'Parafuso') : c.regua ? 'Régua' : c.semMarcador ? 'Medida' : 'Esfera'} ${f1(mm)} mm · ${SEM_REFERENCIA}` : parafuso ? `Em diâmetros do ${nomeImpl}` : 'Escala de exemplo, não medida') : !temMedidas ? RESUMO_MARCAR : linhasReferencia(chave, passo === iImpl ? medImpl : medidas, !medido).slice(0, 2).join('\n')
  // a frase sob cada tamanho calculado diz o quanto confiar pela escala desta radiografia (v2/ExplicaTamanho.tsx)
  const escalaTam = semEscala ? { estado: 'desconhecida' as const } : escalaTamanhoFratura(medido, parafuso, medido && !usouDicom ? erroEscala : undefined)
  return <EscalaTamanhoCtx.Provider value={escalaTam}>
    <Tela
    qualidade={propria ? { ferramenta: chave, incidencia, largura: c.largura, altura: c.altura, escala: medido ? 'medida' : 'sem',
      pontos: Array.from(a0.postos, k => a0.p[k]) } : undefined}
    checklist={verImpl && pronto && !vazio && !emProva && !previa && passo >= iImpl ? () => checklistFratura(chave, medido && !c.regua?.pronta && !parafuso && !bloqueioEscala, propria ? '' : ladoPadrao, medImpl, opc) : undefined}
      exemplo={!emProva && !propria && !vazio && passo > 0 && !feitos.feito(0) && !medido} rota={rota} casoAtual={caso} resumo={medir.rodape ? undefined : resumo} tituloProprio={propria ? 'Sua radiografia' : undefined} linkProprio={linkProprio}
      prontuario={vazio || aguardaMedida || (emProva && prova.faltam.length > 0) ? undefined : { texto: textoPront, botao: !(laudo && pronto) }}
      exportar={vazio || (emProva && prova.faltam.length > 0) ? undefined : [{ rot: 'Imagem com laudo (PNG)', acao: () => void exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => void exportar() }, { rot: 'Relatório (PDF)', acao: () => void exportar('pdf') }, { rot: 'Relatório (texto)', acao: relatorio }, ...(c.implante && !bloqueioEscala ? [{ rot: `Molde em escala, com régua (PDF, ${amp}%)`, acao: () => void imprimirEscala() }] : [])]} abrirArquivo={aoAbrir}
      passos={PASSOS.map((r, i) => ({ rot: r, pendente: i === 0 && !medido, bloqueado: bloqueado(i), feito: i === 0 && propria ? medido : feitos.feito(i) || (i === 0 && medido) }))} passo={passo} aoPasso={(i) => { if (bloqueado(i)) return; if (i !== passo) prova.sair(); setPasso(i); setEtapa(0) }} visor={visor} painel={<>{painelVistas}{passo === 1 && !emProva && medir.bloco}{avisoLinkPropria}{painelAlvo}{!escolherVista && passo === 1 && !emProva && (!alvoSug || kToque) && (alvoSug
        // alvo na sugestão: o guia mostra só os pontos sem sugestão desta etapa (os sugeridos já estão na imagem)
        ? (medir.guiaAberto && marqueNaEtapa.length > 0 && fonteTut ? <GuiaMarcar f={fonteTut} ids={kToque ? [kToque] : marqueNaEtapa} intro="Sem sugestão: toque na radiografia onde a bolinha mostra." corDe={(id) => { const i = etapaDoMarco(etapasMarcar, id); return i >= 0 ? corEtapa(i) : undefined }} fechar={medir.fecharGuia} abrir={(i) => tut.abrir(i)} /> : tut.guia)
        : medir.guiaAberto && medir.faltamIds.length > 0 && fonteTut ? <GuiaMarcar f={fonteTut} ids={medir.faltamIds.some((x) => e.marcos.includes(x)) ? medir.faltamIds.filter((x) => e.marcos.includes(x)) : e.marcos} intro="Estes pontos são seus: toque onde a bolinha mostra." corDe={(id) => { const i = etapaDoMarco(etapasMarcar, id); return i >= 0 ? corEtapa(i) : undefined }} fechar={medir.fecharGuia} abrir={(i) => tut.abrir(i)} /> : tut.guia)}{passo === 1 && mira.botao}{!escolherVista && !emProva && tut.cartao}{rota === 'radio-distal' && !emProva && <EntradaReducao />}{painel}</>} rodape={rodape}
      desfazer={a.desfazer} refazer={a.refazer} podeDesfazer={a.podeDesfazer} podeRefazer={a.podeRefazer} pontos={emProva ? undefined : pontosVoltar} recomecar={{ aplicar: a0.restaurar, desfazer: a0.desfazer }} modo={temModo ? { valor: modo, aoMudar: setModo, ocultar: [iImpl] } : undefined} recolher={medir.recolher}
      atalhos={medir.dock ? [{ tecla: 'M', acao: 'Medir sozinho' }] : undefined} acoesExtras={propria && passo !== 1 ? undefined : tut.botao} aoTeclaT={propria && passo !== 1 ? undefined : tut.alternar} />
    {tut.dialogo}
    <input ref={arquivo} type="file" multiple={chave === 'radio-distal'} hidden accept=".dcm,.dicom,.ima,application/dicom,image/png,image/jpeg,image/webp" onChange={(ev) => {
      try {
        const f = prepararEnvioRx(ev.target.files, chave === 'radio-distal')
        if (f) void aoAbrir(f).catch((x: Error) => setErroArq(x.message))
      } catch (x) { setErroArq((x as Error).message) } finally { ev.target.value = '' }
     }} />
  </EscalaTamanhoCtx.Provider>
}

let descritores: AtlasDescritor[] | null = null
const descritoresFratura = () => (descritores ??= descritoresDeConfigs(CFG))

/** Os casos de todas as ferramentas guiadas por marcos: viram os atlas do "Medir sozinho" (v2/motor/atlasCasos). */
export const CONFIGS_FRATURA: Readonly<Record<string, Config>> = CFG
export const TITULOS_FRATURA: Readonly<Record<string, string>> = TITULO

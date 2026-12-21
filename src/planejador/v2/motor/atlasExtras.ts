/**
 * Atlas extras do "Medir sozinho": radiografias abertas (origem em docs/planejador/ORIGEM-IMAGENS.md)
 * marcadas à mão só para servir de modelo ao motor. Não aparecem como casos no app.
 * `ferramenta` = a ferramenta do motor (ver atlasCasos.ts) cujos marcos estes pontos seguem; pode ter só parte deles.
 */
import { ativo } from '../../ativos'
import type { Vec } from '../../nucleo/geometria'

export interface AtlasExtra { id: string; ferramenta: string; url: string; w: number; h: number; marcos: Record<string, Vec>; mmPx?: number }

const v = (x: number, y: number): Vec => ({ x, y })
const a = (arquivo: string) => ativo(`atlas/${arquivo}`)
const c = (arquivo: string) => ativo(`casos/${arquivo}`)
/** escala suposta pelo diâmetro da cabeça femoral (45 mm na imagem), só para dar o erro da avaliação em mm */
const pelaCabeca = (m: Record<string, Vec>) => 45 / Math.hypot(m.cabecaA.x - m.cabecaB.x, m.cabecaA.y - m.cabecaB.y)
const tt = (id: string, arquivo: string, w: number, h: number, marcos: Record<string, Vec>): AtlasExtra => ({ id, ferramenta: 'transtrocanterica', url: c(arquivo), w, h, marcos, mmPx: pelaCabeca(marcos) })

/**
 * Transtrocantérica (pelve AP): três pelves reais do app (as da ATQ), marcadas olhando a imagem ampliada em
 * 14/12/2026 com as mesmas convenções do caso da transtrocantérica: o quadril "fraturado" é o da esquerda da
 * imagem; cabeça por duas bordas opostas (superolateral e inferomedial), colo na parte mais estreita, corticais
 * medial acima e abaixo do trocânter menor, tubérculo e cortical lateral, eixo da diáfise pelo meio.
 */
const TT_EXTRAS: AtlasExtra[] = [
  tt('pelve-ap-normal-1', 'pelve-ap-normal-1.jpg', 630, 510, {
    cabecaA: v(153, 267), cabecaB: v(191, 313), coloA: v(140, 300), coloB: v(158, 338), pontaTroc: v(85, 305), calcarA: v(145, 366), calcarB: v(150, 386),
    tuber: v(72, 368), cortLat: v(96, 420), diafA: v(122, 440), diafB: v(131, 500),
    cabecaCA: v(486, 267), cabecaCB: v(450, 309), coloCA: v(505, 308), coloCB: v(486, 336), diafCA: v(520, 440), diafCB: v(515, 500) }),
  tt('pelve-ap-normal-2', 'pelve-ap-normal-2.jpg', 630, 630, {
    cabecaA: v(155, 161), cabecaB: v(197, 209), coloA: v(132, 197), coloB: v(163, 236), pontaTroc: v(76, 195), calcarA: v(143, 269), calcarB: v(142, 296),
    tuber: v(66, 281), cortLat: v(82, 326), diafA: v(108, 350), diafB: v(120, 500),
    cabecaCA: v(477, 170), cabecaCB: v(433, 222), coloCA: v(504, 207), coloCB: v(474, 250), diafCA: v(520, 350), diafCB: v(508, 500) }),
  tt('quadril-real-necrose-pre', 'quadril-real-necrose-pre.jpg', 1283, 1051, {
    cabecaA: v(263, 390), cabecaB: v(357, 500), coloA: v(216, 455), coloB: v(278, 544), pontaTroc: v(120, 421), calcarA: v(256, 635), calcarB: v(264, 693),
    tuber: v(91, 667), cortLat: v(96, 747), diafA: v(147, 780), diafB: v(116, 1000),
    cabecaCA: v(1014, 375), cabecaCB: v(916, 489), coloCA: v(1062, 445), coloCB: v(992, 556), diafCA: v(1122, 780), diafCB: v(1142, 1000) }),
]

/**
 * Mais casos modelo da transtrocantérica (14/12/2026, "Medir sozinho 2"), só radiografias de licença aberta
 * (origem em docs/planejador/ORIGEM-IMAGENS.md, seção "Casos modelo do Medir sozinho"). Mesmas convenções acima;
 * o quadril marcado é sempre o da esquerda da imagem (o direito do paciente). Onde o outro lado tem fratura
 * deslocada, só a diáfise dele (e a cabeça, se inteira) entra. Atlas de um quadril só (sem o outro lado) ficou de
 * fora: a região menor encaixa com escore maior em qualquer pelve e passa a decidir sozinho (visto na avaliação). Marcados com grade e zoom e conferidos no desenho.
 */
const TT_EXTRAS_2: AtlasExtra[] = [
  // Hellerhoff, CC BY-SA 4.0: fratura do colo à esquerda (a direita da imagem); o quadril direito está íntegro
  tt('colo-femur-esq-ap-hellerhoff', 'colo-femur-esquerdo-ap.jpg', 1397, 1117, {
    cabecaA: v(273, 523), cabecaB: v(397, 647), coloA: v(225, 600), coloB: v(290, 705), pontaTroc: v(80, 580), tuber: v(37, 690), cortLat: v(110, 890),
    calcarA: v(255, 760), calcarB: v(243, 880), diafA: v(175, 900), diafB: v(193, 1080), diafCA: v(1210, 900), diafCB: v(1210, 1080) }),
  // Hellerhoff, CC BY-SA 4.0: bacia de adulto com came e coxartrose (o caso do quadril adulto)
  tt('quadril-adulto-ap-hellerhoff', 'quadril-adulto-ap.jpg', 1535, 1356, {
    cabecaA: v(251, 682), cabecaB: v(409, 838), coloA: v(209, 783), coloB: v(300, 903), pontaTroc: v(102, 757), tuber: v(32, 913), cortLat: v(93, 1154),
    calcarA: v(269, 959), calcarB: v(255, 1108), diafA: v(172, 1154), diafB: v(178, 1330),
    cabecaCA: v(1263, 683), cabecaCB: v(1119, 827), coloCA: v(1312, 774), coloCB: v(1215, 885), diafCA: v(1372, 1154), diafCB: v(1363, 1330) }),
  // Hellerhoff, CC BY-SA 4.0: fratura lateral (basocervical) do colo à esquerda; quadril direito íntegro; esfera entre as coxas
  { ...tt('colo-lateral-esq-44w', 'x', 1589, 1123, {
    cabecaA: v(315, 555), cabecaB: v(435, 675), coloA: v(250, 655), coloB: v(340, 765), pontaTroc: v(145, 650), tuber: v(88, 790), cortLat: v(158, 1005),
    calcarA: v(320, 878), calcarB: v(311, 1008), diafA: v(235, 1005), diafB: v(232, 1110), diafCA: v(1361, 1005), diafCB: v(1352, 1110) }), url: a('pelve-colo-lateral-esq-44w.webp') },
  // Hellerhoff, CC BY-SA 4.0: fratura transcervical à esquerda; quadril direito íntegro (do outro lado, cabeça e diáfise)
  { ...tt('colo-transcervical-esq-56m', 'x', 1465, 921, {
    cabecaA: v(238, 178), cabecaB: v(372, 312), coloA: v(210, 287), coloB: v(307, 405), pontaTroc: v(100, 306), tuber: v(57, 468), cortLat: v(140, 650),
    calcarA: v(323, 495), calcarB: v(305, 643), diafA: v(217, 650), diafB: v(224, 900),
    cabecaCA: v(1224, 171), cabecaCB: v(1078, 317), diafCA: v(1249, 650), diafCB: v(1295, 900) }), url: a('pelve-colo-transcervical-esq-56m.webp') },
]

/**
 * Colo do fêmur, AP (ferramenta colo-femur#1): o quadril marcado é o da DIREITA da imagem, como no caso do app;
 * cabeça pelas bordas medial e lateral na altura do centro, colo superior (lateral) e inferior, calcar, ponta do
 * trocânter menor, cortical lateral na altura dele e eixo da diáfise. Escala pela cabeça (45 mm).
 */
const cf = (id: string, url: string, w: number, h: number, marcos: Record<string, Vec>): AtlasExtra => ({ id, ferramenta: 'colo-femur#1', url, w, h, marcos, mmPx: pelaCabeca(marcos) })
const CF_EXTRAS: AtlasExtra[] = [
  // a radiografia do caso da transtrocantérica (Hellerhoff, CC BY-SA 4.0): o quadril esquerdo, íntegro
  cf('transtrocanterica-lado-esq', c('transtrocanterica-direita-ap.jpg'), 1434, 1087, {
    cabecaA: v(1032, 357), cabecaB: v(1206, 357), coloA: v(1215, 370), coloB: v(1175, 468), calcar: v(1169, 535), trocMenor: v(1162, 605), cortLat: v(1364, 605),
    diafA: v(1285, 740), diafB: v(1287, 1000) }),
  // quadril adulto (Hellerhoff, CC BY-SA 4.0): o quadril esquerdo
  cf('quadril-adulto-lado-esq', c('quadril-adulto-ap.jpg'), 1535, 1356, {
    cabecaA: v(1089, 755), cabecaB: v(1293, 755), coloA: v(1312, 774), coloB: v(1215, 885), calcar: v(1229, 931), trocMenor: v(1242, 1006), cortLat: v(1470, 1006),
    diafA: v(1372, 1154), diafB: v(1363, 1330) }),
]

/**
 * Pé AP com carga (ferramenta pe): hálux à esquerda da imagem (pé direito), as convenções do caso do hálux valgo.
 * Escala suposta pela cartilagem da cabeça do 1º metatarso (22 mm), só para a avaliação em mm.
 */
const pe = (id: string, arquivo: string, w: number, h: number, marcos: Record<string, Vec>): AtlasExtra =>
  ({ id, ferramenta: 'pe', url: a(arquivo), w, h, marcos, mmPx: 22 / Math.hypot(marcos.artM.x - marcos.artL.x, marcos.artM.y - marcos.artL.y) })
/**
 * EM ESPERA (fora de ATLAS_EXTRAS): com eles, o "deixa um de fora" do pé AP colocou 9 de 54 pontos e errou ~35 mm
 * (os três AP têm enquadramento e deformidade muito diferentes); ligados, o caso do app passaria a pôr poucos
 * pontos errados. Ficam marcados aqui para o motor novo do PC (ramo claude/planejador-pc-reconhecer-3) usar.
 */
export const PE_EXTRAS_EM_ESPERA: AtlasExtra[] = [
  // Hellerhoff, "Hallux rigidus ohne Hallux valgus 66M - CR - 001", CC BY-SA 4.0
  pe('pe-ap-halux-rigido-66m', 'pe-ap-halux-rigido-66m.webp', 902, 1422, {
    m1A: v(235, 1030), m1B: v(192, 850), f1A: v(180, 568), f1B: v(175, 362), m2A: v(374, 1050), m2B: v(375, 800), artM: v(82, 653), artL: v(280, 632),
    f2A: v(183, 292), f2B: v(190, 110), ponta1: v(175, 612), ponta2: v(375, 590), m4A: v(618, 1100), m4B: v(633, 900), m5A: v(695, 1150), m5B: v(727, 1000),
    c5A: v(745, 955), c5B: v(764, 872) }),
  // Hellerhoff, "Hallux valgus im Roentgenbild 82W - CR ap - 001", CC BY-SA 4.0 (hálux valgo grave, dedos cavalgados)
  pe('pe-ap-halux-valgo-82w', 'pe-ap-halux-valgo-82w.webp', 523, 1087, {
    m1A: v(200, 458), m1B: v(151, 368), f1A: v(118, 229), f1B: v(163, 139), m2A: v(282, 425), m2B: v(253, 327), artM: v(49, 261), artL: v(155, 269),
    f2A: v(188, 114), f2B: v(229, 45), ponta1: v(95, 243), ponta2: v(239, 223), m4A: v(372, 420), m4B: v(368, 327), m5A: v(417, 490), m5B: v(428, 428),
    c5A: v(434, 398), c5B: v(438, 359) }),
]

export const ATLAS_EXTRAS: AtlasExtra[] = [...TT_EXTRAS, ...TT_EXTRAS_2, ...CF_EXTRAS]

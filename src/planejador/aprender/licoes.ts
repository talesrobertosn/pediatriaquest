/**
 * Trilha educacional de planejamento de ATQ (12 lições). Conteúdo resumido da nota 09
 * (fontes conferidas; marcas [secundário] quando o original não foi lido). Cada exercício gera um
 * caso numérico novo e a resposta é calculada pelas mesmas fórmulas do motor; o aluno recebe a
 * correção na hora (feedback imediato, como nos estudos de curva de aprendizado).
 */
import { anteversaoLewinnek, anteversaoWidmerPorDiametro } from '../nucleo/plano'

export interface Exercicio {
  enunciado: string; resposta: number; tolerancia: number; unidade: string; solucao: string
  /** perguntas de escolha: botões no lugar do campo numérico */
  opcoes?: { rotulo: string; valor: number }[]
}
export interface Licao {
  id: string
  titulo: string
  objetivo: string
  texto: string[]
  calculo: string
  armadilhas: string[]
  gerar: (r: () => number) => Exercicio
  fontes: string[]
  abrir?: string
}

const arred = (x: number, c = 1) => Math.round(x * 10 ** c) / 10 ** c
const entre = (r: () => number, a: number, b: number, c = 0) => arred(a + (b - a) * r(), c)
const br = (x: number, c = 1) => x.toFixed(c).replace('.', ',')

export const LICOES: Licao[] = [
  {
    id: 'radiografia', titulo: 'A radiografia certa', objetivo: 'Julgar se a AP de bacia serve para planejar, antes de medir qualquer coisa.',
    texto: [
      'Pelve sem rotação: o cóccix aponta para o centro da sínfise, e os forames obturadores e as lágrimas são simétricos.',
      'Inclinação pélvica: a distância da ponta do cóccix à borda superior da sínfise fica entre 1 e 3 cm na AP adequada (Clohisy 2008). Siebenrock usa outro ponto, a articulação sacrococcígea; os dois números não se misturam.',
      'Fêmur em cerca de 15° de rotação interna mostra o colo no maior comprimento. Trocânter menor muito saliente indica rotação externa, que encurta o colo e subestima o offset.',
      'Registre "imagem adequada" ou "limitada" antes dos números. Uma pelve inclinada com sínfise abaixo do cóccix (distância negativa) se associou a luxação (Rainer 2021).',
    ],
    calculo: 'Checklist; distância sínfise–cóccix em mm.',
    armadilhas: ['Medir anteversão da cúpula numa pelve rodada.', 'Aceitar offset de um fêmur em rotação externa.', 'Não dizer qual ponto do sacro/cóccix foi usado.'],
    gerar: (r) => { const d = entre(r, -10, 55); return { enunciado: `A ponta do cóccix está ${d >= 0 ? `${br(d, 0)} mm acima` : `${br(-d, 0)} mm abaixo`} da borda superior da sínfise. Pela faixa de Clohisy (10–30 mm), a inclinação pélvica está adequada?`, opcoes: [{ rotulo: 'Adequada', valor: 1 }, { rotulo: 'Não adequada', valor: 0 }], resposta: d >= 10 && d <= 30 ? 1 : 0, tolerancia: 0, unidade: '', solucao: `A distância é ${br(d, 0)} mm (negativa quando o cóccix fica abaixo da sínfise) e ${d >= 10 && d <= 30 ? 'está' : 'não está'} entre 10 e 30 mm.` } },
    fontes: ['Clohisy JC et al. JBJS Am 2008;90 Suppl 4:47-66. PMID 18984718', 'Siebenrock KA et al. CORR 2003;(407):241-8. PMID 12567152', 'Rainer WG et al. 2021. PMID 33795173'],
  },
  {
    id: 'magnificacao', titulo: 'Quanto a imagem aumenta', objetivo: 'Entender e corrigir a magnificação.',
    texto: [
      'O quadril fica longe do detector, então a imagem dele sai maior que o real: m = SID / (SID − OID), com SID a distância fonte–detector e OID a distância objeto–detector. Com SID 120 cm e OID 20 cm, m = 1,20 (Brüggemann 2024).',
      'A esfera de tamanho conhecido calibra só o plano em que está: ela precisa ficar na altura do centro da cabeça em relação ao detector. Posição errada da esfera deu erro médio de 6,8% no tamanho (Sinclair 2014).',
      'A magnificação real em ATQ ficou perto de 20–21%. Um fator fixo de 20% acertou mais vezes que o marcador (Archibeck 2016; Boese 2019), e num ensaio randomizado não houve diferença no tamanho dos implantes (Archibeck 2017).',
      'O fator de ampliação gravado no arquivo DICOM (distância fonte–detector ÷ fonte–mesa) vale para a mesa, não para o quadril: não use como se fosse a do quadril.',
    ],
    calculo: 'm = SID/(SID − OID); mm por pixel = diâmetro real da esfera ÷ diâmetro em pixels.',
    armadilhas: ['Marcador na mesa, no chão ou numa coxa volumosa.', 'Aplicar a magnificação duas vezes (template a 120% sobre imagem já calibrada).', 'Usar o fator de ampliação gravado no DICOM como se fosse o do quadril.'],
    gerar: (r) => { const sid = [100, 110, 115, 120][Math.floor(r() * 4)], oid = entre(r, 12, 26); const m = sid / (sid - oid); return { enunciado: `SID ${sid} cm, centro do quadril a ${br(oid, 0)} cm do detector. Qual a magnificação (em %, ex.: 120)?`, resposta: arred(m * 100, 1), tolerancia: 0.6, unidade: '%', solucao: `m = ${sid} / (${sid} − ${br(oid, 0)}) = ${br(m, 3)} → ${br(m * 100, 1)}%.` } },
    fontes: ['Brüggemann H et al. PLoS One 2024;19:e0307259. PMID 39172955', 'Archibeck MJ et al. CORR 2016;474:1812-7. PMID 26797909', 'Archibeck MJ et al. J Arthroplasty 2017;32:3061-4. PMID 28602530', 'Boese CK et al. Int Orthop 2019;43:589-95. PMID 29922839', 'Sinclair VF et al. J Arthroplasty 2014;29:1658-60. PMID 24736293', 'DICOM PS3.3, C.8.11.5'],
    abrir: 'index.html',
  },
  {
    id: 'linhas', titulo: 'As linhas da pelve e a discrepância', objetivo: 'Traçar a linha interlágrimas e medir a discrepância de membros.',
    texto: [
      'A linha que une as bordas inferiores das lágrimas é a referência pélvica: a bi-isquiática deu discrepância diferente da real, a interlágrimas não (Meermans 2011).',
      'A discrepância radiográfica é a diferença, entre os lados, da distância perpendicular dessa linha até o mesmo ponto do fêmur. O centro da cabeça teve concordância excelente (κ 0,84–0,93); o trocânter menor, substancial (κ 0,66–0,70).',
      'Encurtamento maior que 5 mm foi fator independente de luxação após via posterolateral (Seagrave 2017).',
    ],
    calculo: 'Discrepância = altura do lado operado − altura do contralateral (mesmo marco femoral).',
    armadilhas: ['Rotação diferente dos fêmures muda a altura aparente do trocânter menor.', 'Deformidade fora do quadril: só a escanometria mede o membro inteiro.'],
    gerar: (r) => { const a = entre(r, 30, 60), b = entre(r, 30, 60); return { enunciado: `O trocânter menor está ${br(a, 0)} mm abaixo da linha interlágrimas no lado operado e ${br(b, 0)} mm no contralateral. Discrepância (+ = operado mais longo), em mm?`, resposta: a - b, tolerancia: 0.5, unidade: 'mm', solucao: `${br(a, 0)} − ${br(b, 0)} = ${br(a - b, 0)} mm${a - b > 0 ? ': operado mais longo' : a - b < 0 ? ': operado mais curto' : ''}.` } },
    fontes: ['Meermans G et al. CORR 2011;469:1677-82. PMID 20878559', 'Seagrave KG et al. J Arthroplasty 2017;32:3141-6. PMID 28625687'],
    abrir: 'index.html',
  },
  {
    id: 'centro', titulo: 'O centro do quadril', objetivo: 'Achar o centro da cabeça e estimar o centro anatômico.',
    texto: [
      'O centro da cabeça sai de um círculo por três ou mais pontos da borda (melhor seis). O planejador faz o ajuste por mínimos quadrados.',
      'Quando a cabeça está deformada ou luxada, Pierchon (1993) estimou o centro a partir da lágrima: altura do centro (A) ≈ 0,2 × altura lágrima–sacroilíaca (E); distância horizontal (C) ≈ 0,3 × distância entre as lágrimas (D). Os índices valeram mesmo na displasia bilateral.',
      'O triângulo de Ranawat é outra estimativa; a construção vem de fontes secundárias e erra ≈ 5 mm medial em média.',
    ],
    calculo: 'A = 0,2 × E; C = 0,3 × D.',
    armadilhas: ['Usar a altura crista–ísquio em vez de lágrima–sacroilíaca no índice de Pierchon.', 'Marcar a borda da cabeça em osteófito.'],
    gerar: (r) => { const D = entre(r, 95, 125); return { enunciado: `A distância entre as duas lágrimas é ${br(D, 0)} mm. Pelo índice de Pierchon, a que distância horizontal da lágrima fica o centro estimado (mm)?`, resposta: arred(0.3 * D, 1), tolerancia: 0.6, unidade: 'mm', solucao: `C = 0,3 × ${br(D, 0)} = ${br(0.3 * D, 1)} mm, lateral à lágrima.` } },
    fontes: ['Pierchon F et al. Rev Chir Orthop 1993;79:281-4. PMID 8159842', 'Ranawat CS et al. JBJS Am 1980;62:1059-65. PMID 7430191 [construção: secundário]'],
  },
  {
    id: 'offset', titulo: 'Offset em três números', objetivo: 'Medir offset femoral, acetabular e global e comparar com o lado sadio.',
    texto: [
      'Offset femoral: perpendicular do centro da cabeça ao eixo longitudinal do fêmur.',
      'Offset acetabular: distância do centro da cabeça à perpendicular à linha interlágrimas que passa pela borda MEDIAL da lágrima (Mahmood 2016).',
      'Offset global = femoral + acetabular, comparado ao contralateral. Redução maior que 5 mm se associou a menor força abdutora (Mahmood 2016); offset e braço abdutor correlacionam com a força (McGrory 1995).',
      'A radiografia subestima o offset quando o fêmur está em rotação externa (Lecerf 2009).',
    ],
    calculo: 'Global = femoral + acetabular; Δ = operado − contralateral.',
    armadilhas: ['Usar a ponta inferior da lágrima no offset acetabular.', 'Medializar a cúpula sem compensar no fêmur.'],
    gerar: (r) => { const f = entre(r, 32, 48), a = entre(r, 25, 38), c = entre(r, 62, 82); const g = f + a; return { enunciado: `Plano: offset femoral ${br(f, 0)} mm e acetabular ${br(a, 0)} mm. Contralateral global ${br(c, 0)} mm. Qual a diferença do offset global (operado − contralateral), em mm?`, resposta: g - c, tolerancia: 0.5, unidade: 'mm', solucao: `Global = ${br(f, 0)} + ${br(a, 0)} = ${br(g, 0)}; ${br(g, 0)} − ${br(c, 0)} = ${br(g - c, 0)} mm${g - c < -5 ? ': perde mais de 5 mm, faixa associada a menor força abdutora.' : '.'}` } },
    fontes: ['Mahmood SS et al. Acta Orthop 2016;87:36-41. PMID 26471772', 'McGrory BJ et al. JBJS Br 1995;77:865-9. PMID 7593096', 'Lecerf G et al. OTSR 2009;95:210-9. PMID 19423418'],
    abrir: 'index.html',
  },
  {
    id: 'acetabulo', titulo: 'O acetábulo nativo', objetivo: 'Ler cobertura e inclinação do teto.',
    texto: [
      'Centro-borda lateral (LCE): ângulo entre a vertical pelo centro da cabeça (perpendicular à linha das lágrimas) e a reta até a borda lateral do sourcil. Referência 23–33° (Tannast 2015); abaixo de 25° pode indicar cobertura insuficiente (Clohisy 2008).',
      'Tönnis: 0–10° normal (Clohisy); referência 3–13° com a pelve corrigida (Tannast).',
      'Sharp: horizontal e reta da ponta da lágrima à borda lateral do acetábulo; referência 38–42° (Tannast). O limiar de displasia varia entre 42° e 45° conforme o autor.',
      'A referência horizontal faz parte da definição: diga qual usou.',
    ],
    calculo: 'Ângulos a partir de lágrimas, centro da cabeça e sourcil.',
    armadilhas: ['Pelve rodada ou inclinada muda os três ângulos.', 'Comparar números medidos com horizontais diferentes.'],
    gerar: (r) => { const lce = entre(r, 12, 40); return { enunciado: `LCE medido: ${br(lce, 0)}°. Está dentro da referência de Tannast (23–33°)?`, opcoes: [{ rotulo: 'Dentro', valor: 1 }, { rotulo: 'Fora', valor: 0 }], resposta: lce >= 23 && lce <= 33 ? 1 : 0, tolerancia: 0, unidade: '', solucao: `${br(lce, 0)}° ${lce >= 23 && lce <= 33 ? 'está' : 'não está'} entre 23 e 33°.` } },
    fontes: ['Tannast M et al. CORR 2015;473:1234-46. PMID 25384429', 'Clohisy JC et al. JBJS Am 2008. PMID 18984718', 'Sharp IK. JBJS Br 1961;43:268-72 [original não lido]'],
  },
  {
    id: 'femur', titulo: 'O fêmur nativo', objetivo: 'Classificar o canal para escolher a haste.',
    texto: [
      'Dorr: razão entre a largura do canal 10 cm abaixo e a largura no nível proximal. O nível proximal diverge entre fontes secundárias (meio do trocânter menor ou 3 cm abaixo dele): mostre sempre qual usou. A razão é adimensional (a magnificação se cancela) e deve ser menor que 1.',
      'Índice de alargamento do canal (Noble 1988): largura 20 mm acima do trocânter menor ÷ largura no istmo; < 3 "cano de fogão", 3–4,7 normal, > 4,7 "taça de champanhe" [definição de fonte secundária].',
      'CCD aparente muda com a rotação.',
    ],
    calculo: 'Razão de Dorr = largura distal ÷ largura proximal.',
    armadilhas: ['Inverter a razão (há artigos que fazem isso).', 'Medir com o fêmur rodado.'],
    gerar: (r) => { const p = entre(r, 38, 50), d = entre(r, 16, 30); return { enunciado: `Largura do canal: ${br(p, 0)} mm no nível proximal e ${br(d, 0)} mm 10 cm abaixo. Qual a razão de Dorr?`, resposta: arred(d / p, 2), tolerancia: 0.011, unidade: '', solucao: `${br(d, 0)} ÷ ${br(p, 0)} = ${br(d / p, 2)}.` } },
    fontes: ['Dorr LD et al. Bone 1993;14:231-42. PMID 8363862 [nível proximal: secundário]', 'Noble PC et al. CORR 1988;(235):148-65. PMID 3416522', 'Khanuja HS et al. JBJS Am 2011;93:500-9. PMID 21368083'],
  },
  {
    id: 'cupula', titulo: 'Templatear a cúpula', objetivo: 'Posicionar e dimensionar a cúpula.',
    texto: [
      'A cúpula se posiciona pela linha ilioisquiática (borda medial), pela lágrima (borda inferior) e pela margem superolateral, removendo o mínimo de osso subcondral e restaurando o centro (Della Valle 2005).',
      'A inclinação é medida contra a linha interlágrimas. O planejador mostra quanto o centro protético medializa ou sobe em relação ao nativo.',
      'Num estudo com plano à mão, o centro ficou a 2,5 mm (vertical) e 4,4 mm (horizontal) do planejado (Eggli 1998).',
    ],
    calculo: 'Medialização = centro nativo − centro protético (horizontal); inclinação = face da cúpula × interlágrimas.',
    armadilhas: ['Cúpula alta "para cobrir" sem perceber o quanto o centro subiu.', 'Medir a inclinação contra a borda da imagem.'],
    gerar: (r) => { const n = entre(r, 30, 42), p = entre(r, 22, 36); return { enunciado: `O centro nativo está a ${br(n, 0)} mm da borda medial da lágrima; o centro da cúpula planejada, a ${br(p, 0)} mm. Quanto o plano medializa (mm)?`, resposta: n - p, tolerancia: 0.5, unidade: 'mm', solucao: `${br(n, 0)} − ${br(p, 0)} = ${br(n - p, 0)} mm${n - p < 0 ? ' (negativo: lateraliza)' : ''}.` } },
    fontes: ['Della Valle AG et al. JAAOS 2005;13:455-62. PMID 16272270', 'Scheerlinck T. Acta Orthop Belg 2010;76:432-42. PMID 20973347', 'Eggli S et al. JBJS Br 1998;80:382-90. PMID 9619923'],
    abrir: 'index.html',
  },
  {
    id: 'haste', titulo: 'Templatear a haste', objetivo: 'Escolher tamanho, offset e colo, e marcar o corte.',
    texto: [
      'A haste se escolhe para que o centro da cabeça protética fique na altura do centro desejado (comprimento) e com o offset global do lado sadio (offset).',
      'A distância do corte ao trocânter menor sai do template, não de um número universal.',
      'Com plano digital, a haste ficou a até um tamanho do implantado em 98% (Shaarani 2013); o comprimento do colo é o item menos reprodutível (Strøm 2017: κ 0,27).',
    ],
    calculo: 'Δcomprimento = altura do centro protético − altura do centro alvo; Δoffset global.',
    armadilhas: ['Escolher a haste só pelo preenchimento do canal, sem olhar o centro.', 'Esquecer o colo (−3,5/0/+3,5) no comprimento.'],
    gerar: (r) => { const alvo = entre(r, 8, 22), prot = entre(r, 4, 26); return { enunciado: `O centro alvo está ${br(alvo, 0)} mm acima do topo do trocânter menor; o centro da cabeça protética, com colo 0, fica ${br(prot, 0)} mm acima. Quanto o plano alonga (+) ou encurta (−) o membro, em mm?`, resposta: prot - alvo, tolerancia: 0.5, unidade: 'mm', solucao: `${br(prot, 0)} − ${br(alvo, 0)} = ${br(prot - alvo, 0)} mm${Math.abs(prot - alvo) > 5 ? ': troque o tamanho, o colo ou o nível do corte.' : '.'}` } },
    fontes: ['Shaarani SR et al. J Arthroplasty 2013;28:331-7. PMID 22854351', 'Strøm NJ et al. Ann Transl Med 2017;5:43', 'González Della Valle A et al. J Arthroplasty 2005;20:51-8. PMID 15660060'],
    abrir: 'index.html',
  },
  {
    id: 'orientacao', titulo: 'Orientação e estabilidade', objetivo: 'Medir anteversão na AP e conhecer os limites da "zona segura".',
    texto: [
      'Na AP, a abertura da cúpula aparece como elipse. Pela razão entre os eixos, anteversão ≈ arcsen(eixo menor ÷ eixo maior) [fórmula atribuída a Lewinnek por fonte secundária].',
      'Widmer (2004) usa S/TL, com TL = (D + S)/2, incluindo a calota (Liaw 2009). A relação é linear entre 10 e 30°; S/TL = 0,5 dá 23–24°.',
      'A AP não distingue anteversão de retroversão.',
      'Lewinnek (1978): 1,5% de luxação com anteversão 15 ± 10° e inclinação 40 ± 10°, contra 6,1% fora; foram só 9 luxações em 300. Abdel (2016): 58% das luxadas estavam dentro dessa zona. É alvo, não garantia.',
    ],
    calculo: 'AV = arcsen(menor/maior); Widmer: AV ≈ 48,05 × S/TL − 0,3.',
    armadilhas: ['Medir numa pelve rodada.', 'Usar "arcsen(S/TL)" para Widmer (erro de transcrição em Lee 2019).'],
    gerar: (r) => { const D = [48, 50, 52, 54, 56][Math.floor(r() * 5)], S = entre(r, 10, 20); return { enunciado: `Cúpula de ${D} mm; eixo menor da elipse ${br(S, 0)} mm. Anteversão por arcsen(menor/maior), em graus?`, resposta: arred(anteversaoLewinnek(S, D), 1), tolerancia: 0.6, unidade: '°', solucao: `arcsen(${br(S, 0)}/${D}) = ${br(anteversaoLewinnek(S, D), 1)}°. Por Widmer: ${br(anteversaoWidmerPorDiametro(S, D), 1)}°.` } },
    fontes: ['Lewinnek GE et al. JBJS Am 1978;60:217-20. PMID 641088', 'Abdel MP et al. CORR 2016;474:386-91. PMID 26150264', 'Widmer KH. J Arthroplasty 2004;19:387-90. PMID 15067657', 'Liaw CK et al. J Arthroplasty 2009;24:468-74. PMID 18534457'],
  },
  {
    id: 'biomecanica', titulo: 'Biomecânica do plano', objetivo: 'Entender o que medializar e mudar o offset fazem.',
    texto: [
      'Pense num balanço com dois braços a partir do centro da cabeça: um até a linha de ação dos abdutores, outro até a linha média do corpo (peso).',
      'Medializar a cúpula encurta o braço do peso; aumentar o offset femoral alonga o braço abdutor. Em elementos finitos, medializar 5–15 mm reduziu as tensões, e o melhor foi medializar restaurando o offset global (Bonnin 2011).',
      'O ganho do braço abdutor variou de 10% a 85% do valor medializado e dependeu da antetorção femoral (Terrier 2014).',
    ],
    calculo: 'Razão de braços = braço do peso ÷ braço abdutor (força abdutora ≈ peso × razão, no apoio monopodal simplificado).',
    armadilhas: ['Medializar demais e perder osso medial.', 'Ganhar braço abdutor à custa de offset global menor que o contralateral.'],
    gerar: (r) => { const peso = entre(r, 90, 110), abd = entre(r, 45, 65), med = entre(r, 3, 8); return { enunciado: `Braço do peso ${br(peso, 0)} mm, braço abdutor ${br(abd, 0)} mm. Medializando a cúpula ${br(med, 0)} mm (o braço do peso diminui o mesmo tanto e o abdutor não muda), qual a nova razão peso/abdutor?`, resposta: arred((peso - med) / abd, 2), tolerancia: 0.011, unidade: '', solucao: `(${br(peso, 0)} − ${br(med, 0)}) ÷ ${br(abd, 0)} = ${br((peso - med) / abd, 2)} (antes: ${br(peso / abd, 2)}).` } },
    fontes: ['Bonnin MP et al. Hip Int 2011;21:428-35. PMID 21818743', 'Terrier A et al. CORR 2014;472:3159-65. PMID 25030101', 'McGrory BJ et al. JBJS Br 1995. PMID 7593096', 'Charnley [original não lido]'],
  },
  {
    id: 'acuracia', titulo: 'Quanto o plano acerta', objetivo: 'Calibrar expectativas e treinar com feedback.',
    texto: [
      'A métrica de sucesso é acertar a um tamanho: no digital, haste cimentada 0,89, cúpula cimentada 0,78, haste e cúpula não cimentadas 0,74 e 0,73 (Smith 2021, meta-análise).',
      'Com feedback imediato a cada caso, a competência no tamanho da cúpula veio após 50–100 tentativas (Waldstein 2021). Juniores levaram ≈ 30 planos para cúpula e haste, e só 30% acertaram o offset (Cypel 2024).',
      'Quem planeja deve ser quem opera: a concordância intraobservador supera a interobservador (Smith 2021; The 2005).',
    ],
    calculo: 'Taxa de acerto a ±1 tamanho; curva pessoal (CUSUM) ao longo dos casos.',
    armadilhas: ['Esperar acerto exato.', 'Treinar sem conferir o resultado (sem feedback).'],
    gerar: (r) => { const n = Math.floor(entre(r, 20, 40)), a = Math.floor(n * entre(r, 0.6, 0.95, 2)); return { enunciado: `Em ${n} casos, sua haste ficou a ±1 tamanho da implantada em ${a}. Qual a sua taxa (%)?`, resposta: arred((100 * a) / n, 1), tolerancia: 0.6, unidade: '%', solucao: `${a} ÷ ${n} = ${br((100 * a) / n, 1)}%.` } },
    fontes: ['Smith JBV et al. EFORT Open Rev 2021;6:1020-39 (PMC8631246)', 'Waldstein W et al. Arch Orthop Trauma Surg 2021;141:1601-8. PMID 33709204', 'Cypel S et al. EJOST 2024;34:2709-15. PMID 38758389', 'The B et al. Acta Orthop 2005;76:78-84. PMID 15788312', 'Karam JA et al. Cureus 2023. PMID 37033582'],
  },
]

/**
 * Joelho em perfil sobre radiografia REAL com licença aberta (casos/joelho-real-perfil-cc0.jpg, 526×900 px,
 * reduzida do original 1133×1939: joelho direito normal de homem de 31 anos, autoexame de Mikael Häggström,
 * Wikimedia Commons, CC0): altura patelar (Insall-Salvati, Caton-Deschamps, Blackburne-Peel) e slope
 * tibial posterior. Os marcos começam onde a leitura da imagem os põe e o usuário arrasta cada um.
 * Os três índices são razões e não dependem de calibração; o slope é um ângulo.
 */
import { BarraPlano } from '../ui/BarraPlano'
import { useMemo } from 'react'
import { ativo } from '../ativos'
import { dist, esc, soma, sub, unit, vec, type Vec } from '../nucleo/geometria'
import { FAIXAS_ALTURA_PATELAR, medirPerfil, situacaoFaixa } from '../nucleo/perfilJoelho'
import { Alca, BarraDesfazer, DuasVistas, Linha, Painel, f1, useArraste, LegendasDaImagem } from './ui'
import { nomeMarco } from './nomesMarcos'
import { BarraExportar } from '../ui/BarraExportar'
import { dadosPerfil } from '../ui/dadosExportacao'

import { A_PERFIL as A, COR_PERFIL as COR, CREDITO_PERFIL as CREDITO, INICIAL_PERFIL as INICIAL, L_PERFIL as L, ROT_PERFIL as ROT, f2, type ChPerfil as Ch } from './casoJoelhoPerfil'

const NOME_SIT = { dentro: 'dentro da faixa', baixa: 'abaixo da faixa', alta: 'acima da faixa', indefinida: '—' } as const

export function ModuloPerfil() {
  const a = useArraste<Ch>(INICIAL, 'perfil:joelho-perfil-cc0')
  const p = a.p
  const r = useMemo(() => medirPerfil(p), [p])
  const ext = (q: Vec, s: Vec, e: number) => { const d = unit(sub(s, q)); return [soma(q, esc(d, -e)), soma(s, esc(d, e))] }
  const [pa, pb] = ext(p.planaltoA, p.planaltoP, 65)
  const [ea, eb] = ext(p.eixoProx, p.eixoDist, 42)
  const sit = {
    is: situacaoFaixa(r.insallSalvati, FAIXAS_ALTURA_PATELAR.insallSalvati),
    cd: situacaoFaixa(r.catonDeschamps, FAIXAS_ALTURA_PATELAR.catonDeschamps),
    bp: situacaoFaixa(r.blackburnePeel, FAIXAS_ALTURA_PATELAR.blackburnePeel),
  }
  const faixa = (f: { min: number; max: number }) => `${String(f.min).replace('.', ',')} a ${String(f.max).replace('.', ',')}`
  const dados = dadosPerfil({ r, sit, faixas: { is: faixa(FAIXAS_ALTURA_PATELAR.insallSalvati), cd: faixa(FAIXAS_ALTURA_PATELAR.catonDeschamps), bp: faixa(FAIXAS_ALTURA_PATELAR.blackburnePeel) } })
  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={vec(230, 390)} geral={`0 0 ${L} ${A}`} meia={190} kZoom={0.4} chave="joelho-perfil" nomeGeral="Joelho em perfil" nomeZoom="Patela e planalto" curtoGeral="Perfil" curtoZoom="Patela" proximo="arraste cada ponto colorido para o seu marco (patela, tuberosidade, planalto e eixo da tíbia). Os índices mudam ao vivo no painel." cena={(k) => <>
        <image href={ativo('casos/joelho-real-perfil-cc0.jpg')} x={0} y={0} width={L} height={A} />
        {/* maior diagonal da patela (Insall-Salvati) e tendão patelar */}
        <line className="corte" x1={p.patelaSup.x} y1={p.patelaSup.y} x2={p.patelaInf.x} y2={p.patelaInf.y} vectorEffect="non-scaling-stroke" />
        <line className="regua" x1={p.patelaInf.x} y1={p.patelaInf.y} x2={p.tuberosidade.x} y2={p.tuberosidade.y} vectorEffect="non-scaling-stroke" />
        {/* superfície articular da patela e distância ao canto da tíbia (Caton-Deschamps) */}
        <line stroke="var(--erro)" strokeWidth={2} x1={p.articularSup.x} y1={p.articularSup.y} x2={p.articularInf.x} y2={p.articularInf.y} vectorEffect="non-scaling-stroke" />
        <line className="articular" x1={p.articularInf.x} y1={p.articularInf.y} x2={p.cantoTibia.x} y2={p.cantoTibia.y} />
        {/* linha do planalto e eixo proximal da tíbia */}
        <line className="eixo-f" x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} vectorEffect="non-scaling-stroke" />
        <line stroke="#7fd3ff" strokeWidth={1.5} x1={ea.x} y1={ea.y} x2={eb.x} y2={eb.y} vectorEffect="non-scaling-stroke" />
        {(Object.keys(p) as Ch[]).map((c) => <Alca key={c} k={k} p={p[c]} onDown={a.pegar(c)} nome={nomeMarco(c)} aoTeclado={a.teclar(c)} cor={COR[c]} rotulo={k < 1 ? ROT[c] : undefined} />)}
      </>} />
      <aside>
        <BarraExportar dados={dados} />
        <BarraPlano chaveSessao="perfil:joelho-perfil-cc0" esperado={{ modulo: 'joelho-perfil', nomeModulo: 'Perfil', caso: 'joelho-perfil-cc0', nomeCaso: 'perfil de joelho (radiografia real, CC0)', lado: null, marcos: Object.keys(INICIAL), numeros: {}, opcoes: {}, segmentos: [['patelaSup', 'patelaInf'], ['articularSup', 'articularInf'], ['planaltoA', 'planaltoP'], ['eixoProx', 'eixoDist']] }}
          valores={() => ({ marcos: a.p as unknown as Record<string, { x: number; y: number }>, numeros: {}, opcoes: {} })} padrao={{ marcos: INICIAL as unknown as Record<string, { x: number; y: number }>, numeros: {}, opcoes: {} }}
          marcos={a} aplicarValores={() => {}} />
        <BarraDesfazer a={a} />
        <Painel titulo="Radiografia real · joelho direito normal">
          <p className="nota">Perfil de joelho direito normal, radiografia real com licença aberta (CC0). <b>Primeira ação:</b> arraste cada ponto colorido para o marco certo; as medidas mudam ao vivo.</p>
          <details className="ajuda">
            <summary>O que é cada cor</summary>
            <ul className="bom">
              <li>Amarelo: maior diagonal da patela.</li>
              <li>Vermelho: superfície articular da patela.</li>
              <li>Laranja: tuberosidade e canto anterossuperior da tíbia.</li>
              <li>Verde: planalto medial.</li>
              <li>Azul: eixo da diáfise proximal.</li>
            </ul>
          </details>
          <p className="aviso">Os três índices são razões entre distâncias da mesma imagem: não dependem de calibração nem de ampliação. O slope é um ângulo. Confira a flexão do joelho na imagem: o Insall-Salvati pede cerca de 30°.</p>
          <p className="nota">{CREDITO}</p>
        </Painel>
        <Painel titulo="Medidas">
          <Linha k="Insall-Salvati" v={f2(r.insallSalvati)} nota={`tendão ${f1(r.comprimentoTendao)} px ÷ patela ${f1(r.comprimentoPatela)} px · faixa ${faixa(FAIXAS_ALTURA_PATELAR.insallSalvati)} (${FAIXAS_ALTURA_PATELAR.insallSalvati.fonte}) · ${NOME_SIT[sit.is]}`} />
          <Linha k="Caton-Deschamps" v={f2(r.catonDeschamps)} nota={`faixa ${faixa(FAIXAS_ALTURA_PATELAR.catonDeschamps)} (${FAIXAS_ALTURA_PATELAR.catonDeschamps.fonte}) · ${NOME_SIT[sit.cd]}`} />
          <Linha k="Blackburne-Peel" v={f2(r.blackburnePeel)} nota={`faixa ${faixa(FAIXAS_ALTURA_PATELAR.blackburnePeel)} (${FAIXAS_ALTURA_PATELAR.blackburnePeel.fonte}) · ${NOME_SIT[sit.bp]}`} />
          <Linha k="Slope tibial posterior" v={`${f1(r.slopeGraus)}°`} nota="planalto medial em relação à perpendicular ao eixo proximal; positivo = desce para trás. Sem faixa de normalidade aqui: varia com método e população." />
          <p className="nota">As faixas valem para os métodos originais, em perfil com o joelho na flexão indicada por cada autor. Confira a flexão desta imagem antes de comparar: use os valores para treinar o traçado, não para classificar o paciente.</p>
        </Painel>
        <Painel titulo="Como medir (para o residente)">
          <details className="ajuda">
          <summary>Passo a passo de cada índice</summary>
          <ul className="bom">
            <li><b>Insall-Salvati:</b> comprimento do tendão patelar (polo inferior da patela até a tuberosidade da tíbia) dividido pela maior diagonal da patela. Pede perfil com o joelho em cerca de 30° de flexão: em flexão maior o tendão estica e o índice engana. Ele usa o polo inferior da patela inteira, inclusive a ponta não articular.</li>
            <li><b>Caton-Deschamps:</b> distância do polo inferior da superfície articular da patela ao canto anterossuperior da tíbia, dividida pelo comprimento da superfície articular. Não depende da ponta da patela, mas o canto da tíbia fica menos nítido quando há osteófito.</li>
            <li><b>Blackburne-Peel:</b> prolongue a linha do planalto para a frente; meça a perpendicular dela até o polo inferior da superfície articular e divida pelo comprimento da superfície articular.</li>
            <li><b>Slope tibial posterior:</b> trace o eixo da diáfise proximal por dois pontos médios (cerca de 5 e 15 cm abaixo da interlinha) e a tangente ao planalto medial; o slope é o ângulo da tangente com a perpendicular ao eixo. Aqui a imagem só mostra parte da diáfise, então os pontos do eixo ficam mais próximos: eixo curto é menos preciso.</li>
          </ul>
          </details>
          <details className="ajuda">
          <summary>Armadilhas comuns</summary>
          <p className="nota"><b>Armadilhas.</b> Perfil verdadeiro: os côndilos femorais precisam estar sobrepostos; com rotação o planalto some ou dobra e o slope muda. Medial e lateral não são iguais: o planalto lateral costuma ter mais slope e o medial, côncavo, é a referência mais usada; confira qual está medindo. Eixo curto, flexão e rotação mudam o número em vários graus.</p>
          </details>
        </Painel>
        <p className="nota">Distância entre pontos da patela: {f1(dist(p.articularSup, p.articularInf))} px de superfície articular. Educacional; não validado clinicamente.</p>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}

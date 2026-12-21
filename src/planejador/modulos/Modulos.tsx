import { BarraPlano } from '../ui/BarraPlano'
import { MenuAcoes } from '../ui/MenuAcoes'
import { ativo } from '../ativos'
/**
 * Bancada dos módulos: panorâmica, HTO e alinhamento da ATJ sobre radiografia real, joelho curto,
 * Schatzker II com placa convencional × bloqueada etc. Todo número na tela vem do núcleo determinístico (src/nucleo).
 */
import { ModuloPanoramica } from './ModuloPanoramica'
import { ModuloATJReal, ModuloHTOReal } from './ModuloHtoAtjReal'
import { ModuloFraturaRX } from './ModuloFraturaRX'
import { ModuloPerfil } from './ModuloPerfil'
import { useNumeroSessao, Alca, BarraDesfazer, DuasVistas, Linha, Painel, f1, useArraste, LegendasDaImagem } from './ui'
import { nomeMarco } from './nomesMarcos'
import { Suspense, lazy, useMemo, useState } from 'react'
import { ModuloSchatzkerRx } from './ModuloSchatzkerRx'
import { ModuloTranstrocanterica } from './ModuloTranstrocanterica'
import { ModuloTornozelo } from './ModuloTornozelo'
import { ModuloRadioDistal } from './ModuloRadioDistal'
// three.js só baixa quando a pessoa abre um módulo 3D
const Modulo3D = lazy(() => import('./Modulo3D').then((m) => ({ default: m.Modulo3D })))
const ModuloHexapode = lazy(() => import('./ModuloHexapode').then((m) => ({ default: m.ModuloHexapode })))
import { dist, esc, soma, sub, unit, type Vec } from '../nucleo/geometria'
import { avaliarAlinhamento, marcosDeFilmeCurto, type MarcosFilmeCurto } from '../nucleo/membro'
import { planejarATJ, type Filosofia } from '../nucleo/atj'

// ------------------------------------------------------------------ joelho no raio-x real (AP curta)
import { CREDITO_RX, ESCALA_RX, IMG_RX, MARCOS_RX, ROTULOS_RX } from './casoJoelhoCurto'

function ModuloRX() {
  const a = useArraste<keyof MarcosFilmeCurto>(MARCOS_RX, 'rx:joelho-ap-real')
  const [vca, setVca] = useNumeroSessao('rx:joelho-ap-real:vca', 6)
  const [mmPx, setMmPx] = useNumeroSessao('rx:joelho-ap-real:escala', ESCALA_RX)
  const [fil, setFil] = useState<Filosofia>('mecanico')
  const m = useMemo(() => marcosDeFilmeCurto(a.p, vca), [a.p, vca])
  const al = useMemo(() => avaliarAlinhamento(m, mmPx), [m, mmPx])
  const plano = useMemo(() => planejarATJ(m, { filosofia: fil, espessuraFemoralDistalMm: 9, espessuraTibialMm: 10 }, mmPx), [m, fil, mmPx])
  const linha = (p: Vec, q: Vec, cls: string, ext = 0) => { const d = unit(sub(q, p)); const A = soma(p, esc(d, -ext)), B = soma(q, esc(d, ext)); return <line className={cls} x1={A.x} y1={A.y} x2={B.x} y2={B.y} /> }
  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={a.p.joelhoTibia} geral={`0 0 ${IMG_RX.largura} ${IMG_RX.altura}`} meia={140} kZoom={0.45} chave="joelho-curto" proximo="ajuste os pontos das diáfises e das linhas articulares. Aqui o quadril e o tornozelo não aparecem: o HKA do painel é só estimativa." cena={(k) => <>
        <image href={ativo(IMG_RX.url)} x={0} y={0} width={IMG_RX.largura} height={IMG_RX.altura} />
        {linha(a.p.femurDiafiseDistal, a.p.femurDiafiseProximal, 'eixo-f', 300)}
        {linha(a.p.tibiaDiafiseProximal, a.p.tibiaDiafiseDistal, 'eixo-f', 300)}
        {linha(m.joelhoFemur, m.quadril, 'eixo')}
        {linha(a.p.condiloMedial, a.p.condiloLateral, 'articular', 20)}
        {linha(a.p.planaltoMedial, a.p.planaltoLateral, 'articular', 20)}
        <line className="corte" x1={plano.femur.a.x} y1={plano.femur.a.y} x2={plano.femur.b.x} y2={plano.femur.b.y} />
        <line className="corte" x1={plano.tibia.a.x} y1={plano.tibia.a.y} x2={plano.tibia.b.x} y2={plano.tibia.b.y} />
        {(Object.keys(a.p) as (keyof MarcosFilmeCurto)[]).map((c) => <Alca key={c} k={k} p={a.p[c]} onDown={a.pegar(c)} nome={nomeMarco(c)} aoTeclado={a.teclar(c)} rotulo={k === 1 ? ROTULOS_RX[c] : undefined} cor={c.startsWith('joelho') ? 'var(--verdete-claro)' : c.includes('Diafise') ? 'var(--texto)' : 'var(--ouro)'} />)}
      </>} />
      <aside>
        <BarraPlano chaveSessao="rx:joelho-ap-real" esperado={{ modulo: 'radiografia-curta', nomeModulo: 'Radiografia curta', caso: 'joelho-ap-real-ccbysa', nomeCaso: 'AP de joelho com carga (radiografia real, CC BY-SA)', lado: null, marcos: Object.keys(MARCOS_RX), numeros: { vca: [0, 15], escala: [0.01, 5] }, opcoes: { filosofia: ['mecanico', 'anatomico', 'cinematico', 'cinematico-restrito'] }, imagem: { largura: IMG_RX.largura, altura: IMG_RX.altura }, ensaio: (mm, n) => { const mc = marcosDeFilmeCurto(mm as unknown as MarcosFilmeCurto, n.vca); return [avaliarAlinhamento(mc, n.escala), planejarATJ(mc, { filosofia: 'mecanico', espessuraFemoralDistalMm: 9, espessuraTibialMm: 10 }, n.escala)] }, segmentos: [['femurDiafiseProximal', 'femurDiafiseDistal'], ['tibiaDiafiseProximal', 'tibiaDiafiseDistal'], ['condiloMedial', 'condiloLateral'], ['planaltoMedial', 'planaltoLateral']] }}
          valores={() => ({ marcos: a.p, numeros: { vca, escala: mmPx }, opcoes: { filosofia: fil } })}
          padrao={{ marcos: MARCOS_RX, numeros: { vca: 6, escala: ESCALA_RX }, opcoes: { filosofia: 'mecanico' } }}
          marcos={a} aplicarValores={(p) => { setVca(p.numeros.vca); setMmPx(p.numeros.escala); setFil(p.opcoes.filosofia as Filosofia) }} />
        <BarraDesfazer a={a} />
        <Painel titulo="Radiografia real · AP de joelho">
          <p className="aviso">Sem marcador de calibração: escala hipotética. Filme curto: quadril e tornozelo fora da imagem.</p>
          <p className="nota">{CREDITO_RX}</p>
          <label className="campo">Escala <input type="number" step={0.01} value={mmPx} onChange={(e) => setMmPx(+e.target.value)} /> mm/px</label>
          <Linha k="aLDFA" v={`${f1(al.aLDFA!)}°`} nota="eixo anatômico curto: só o terço distal do fêmur aparece" />
          <Linha k="MPTA" v={`${f1(al.mMPTA)}°`} nota="eixo anatômico da tíbia ≈ mecânico" />
          <Linha k="JLCA" v={`${f1(al.JLCA)}°`} />
          <Linha k="Ângulo femorotibial anatômico" v={`${f1(180 - m.aFTA)}°`} />
        </Painel>
        <Painel titulo="Eixo mecânico estimado">
          <label className="campo">Ângulo valgo (VCA) <input type="number" step={0.5} value={vca} onChange={(e) => setVca(+e.target.value)} /> °</label>
          <p className="nota">Sem a panorâmica, o eixo mecânico do fêmur sai do anatômico girado pelo VCA. Confirme na panorâmica em carga.</p>
          <Linha k="mLDFA estimado" v={`${f1(al.mLDFA)}°`} />
          <Linha k="HKA estimado" v={`${f1(al.hka180)}°`} />
        </Painel>
        <Painel titulo="Cortes de ATJ">
          <div className="seg">
            {(['mecanico', 'cinematico', 'cinematico-restrito'] as Filosofia[]).map((x) => (
              <button key={x} className={fil === x ? 'on' : ''} onClick={() => setFil(x)}>{{ mecanico: 'Mecânico', anatomico: 'Anatômico', cinematico: 'Cinemático', 'cinematico-restrito': 'Cin. restrito' }[x]}</button>
            ))}
          </div>
          <Linha k="Fêmur" v={`M ${f1(plano.femur.ressecaoMedialMm)} · L ${f1(plano.femur.ressecaoLateralMm)} mm`} nota={`corte a ${f1(90 - (plano.femur.anguloComponente - vca))}° de valgo do eixo anatômico · componente 9 mm`} />
          <Linha k="Tíbia" v={`M ${f1(plano.tibia.ressecaoMedialMm)} · L ${f1(plano.tibia.ressecaoLateralMm)} mm`} nota="componente 10 mm" />
          <p className="nota">Partes moles e estabilidade não se avaliam em radiografia estática.</p>
        </Painel>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}

export type Aba = 'pan' | 'fx' | 'rx' | '3d' | 'hex' | 'atj' | 'hto' | 'schatzker' | 'perfil' | 'tt' | 'tz' | 'rd'
export const ABAS: { id: Aba; rotulo: string; dica: string }[] = [
  { id: 'pan', rotulo: 'Panorâmica', dica: 'Eixo do membro, osteotomia e ATJ numa radiografia panorâmica real' },
  { id: 'rx', rotulo: 'Radiografia curta', dica: 'Medidas do joelho em radiografia curta (HKA só estimado)' },
  { id: 'perfil', rotulo: 'Perfil', dica: 'Altura patelar e slope tibial numa radiografia real em perfil' },
  { id: 'fx', rotulo: 'Redução de fratura', dica: 'Redução de fragmentos numa radiografia real' },
  { id: '3d', rotulo: 'Ossos 3D', dica: 'Cortes da ATJ e redução de Schatzker em malhas 3D' },
  { id: 'hex', rotulo: 'Hexápode', dica: 'Fixador hexápode: deformidade, hastes e progressão' },
  { id: 'atj', rotulo: 'Alinhamento da prótese', dica: 'Filosofias de alinhamento da ATJ (mecânico, anatômico, cinemático) sobre radiografia panorâmica real' },
  { id: 'hto', rotulo: 'Osteotomia tibial alta', dica: 'Osteotomia tibial alta (Miniaci) sobre radiografia panorâmica real: a tíbia gira na dobradiça' },
  { id: 'tt', rotulo: 'Transtrocantérica', dica: 'Fratura transtrocantérica: exemplo guiado em radiografia real, calibração e marcações manuais (quadril)' },
  { id: 'tz', rotulo: 'Tornozelo', dica: 'Fratura do tornozelo: exemplo guiado em radiografia real, calibração e marcações manuais (AP)' },
  { id: 'rd', rotulo: 'Rádio distal', dica: 'Fratura do rádio distal: exemplo guiado em radiografia real, calibração e marcações manuais (PA e perfil)' },
  { id: 'schatzker', rotulo: 'Placa e parafusos', dica: 'Placa lateral do planalto sobre radiografia real (dois casos): placa convencional x bloqueada' },
]

/** Regiões da bancada: a barra mostra só as abas da região escolhida (no máximo cinco). */
export const REGIOES: { nome: string; dica?: string; abas: Aba[] }[] = [
  { nome: 'Joelho', abas: ['pan', 'rx', 'perfil', 'atj', 'hto'] },
  { nome: 'Trauma', dica: 'Trauma: planalto tibial, quadril (transtrocantérica), tornozelo e rádio distal', abas: ['fx', 'schatzker', 'tt', 'tz', 'rd'] },
  { nome: 'Deformidade', dica: 'Deformidade e ossos 3D', abas: ['hex', '3d'] },
]
export const regiaoDaAba = (a: Aba) => REGIOES.find((r) => r.abas.includes(a)) ?? REGIOES[0]

export function Modulos({ aba, aoTrocar, marca }: { aba: Aba; aoTrocar: (a: Aba) => void; marca: React.ReactNode }) {
  const regiao = regiaoDaAba(aba)
  return (
    <div className="bancada">
      <header className="topo">
        {marca}
        <nav className="regioes" aria-label="Região">
          {REGIOES.map((r) => (
            <button key={r.nome} title={r.dica ?? r.nome} className={`regiao ${r.abas.includes(aba) ? 'ativa' : ''}`} aria-pressed={r.abas.includes(aba)} onClick={() => { if (!r.abas.includes(aba)) aoTrocar(r.abas[0]) }}>{r.nome}</button>
          ))}
        </nav>
        <nav className="abas" aria-label={`Módulos de ${regiao.nome.toLowerCase()}`}>
          {ABAS.filter((a) => regiao.abas.includes(a.id)).map((a) => (
            <button key={a.id} className={`aba ${aba === a.id ? 'ativa' : ''}`} title={a.dica} aria-current={aba === a.id ? 'page' : undefined} onClick={() => aoTrocar(a.id)}>{a.rotulo}</button>
          ))}
        </nav>
        <MenuAcoes className="so-celular procedimentos" rotulo={`${ABAS.find((a) => a.id === aba)?.rotulo ?? 'Procedimento'} · ${regiao.abas.indexOf(aba) + 1} de ${regiao.abas.length}`} rotuloAcessivel={`Procedimento: ${regiao.nome}, ${ABAS.find((a) => a.id === aba)?.rotulo}. Abrir a lista de todos os procedimentos`}
          itens={REGIOES.flatMap((r) => r.abas.map((id) => {
            const a = ABAS.find((x) => x.id === id)!
            return { rotulo: `${id === aba ? '✓ ' : ''}${r.nome} · ${a.rotulo}`, dica: a.dica, acao: () => aoTrocar(id) }
          }))} />
        <i className="selo">Educacional · não validado clinicamente</i>
      </header>
      {aba === 'pan' && <ModuloPanoramica />}
      {aba === 'fx' && <ModuloFraturaRX />}
      {aba === 'perfil' && <ModuloPerfil />}
      {aba === 'rx' && <ModuloRX />}
      {(aba === '3d' || aba === 'hex') && (
        <Suspense fallback={<div className="sp-carregando" role="status">Carregando o 3D…</div>}>
          {aba === '3d' ? <Modulo3D /> : <ModuloHexapode />}
        </Suspense>
      )}
      {aba === 'atj' && <ModuloATJReal />}
      {aba === 'hto' && <ModuloHTOReal />}
      {aba === 'schatzker' && <ModuloSchatzkerRx />}
      {aba === 'tt' && <ModuloTranstrocanterica />}
      {aba === 'tz' && <ModuloTornozelo />}
      {aba === 'rd' && <ModuloRadioDistal />}
    </div>
  )
}
void dist

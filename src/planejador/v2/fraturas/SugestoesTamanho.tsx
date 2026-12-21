import { useState } from 'react'
import { createPortal } from 'react-dom'
import { cartaoLarguras } from '../contralateral/Larguras'
import { tabelasParafusos, type ReguaFuro } from '../../nucleo/reguaParafusos'
import { avisoRegua } from '../contralateral/ReguaParafusos'
import { placasDaLinha } from '../../nucleo/compararPlacas'
import { modeloTT } from '../../nucleo/implantes/catalogo/transtrocanterica'
import type { PlacaTibial } from '../../nucleo/implantes/placasPlanalto'
import { Cartoes, type Medida } from '../Tela'
import { EscalaTamanhoCtx } from '../ExplicaTamanho'
import { OutroLado, type Comparacao } from '../contralateral/OutroLado'
import type { PlanoTela } from '../planejarSozinho'
import type { Opcoes } from './Fratura'

const CUIDADO = <><span className="v-semfonte">regra do modelo, sem fonte</span> <span className="v-conferir">conferir</span></>
const ROTAS = ['radio-distal', 'umero-proximal', 'clavicula', 'olecrano', 'tornozelo', 'colo-femur', 'transtrocanterica', 'metacarpo']
const numero = (x: number) => x.toFixed(1).replace('.', ',')

function MedirFuros({ total, rota }: { total: number; rota: string }) {
  const [ids, selecionar] = useState<number[]>([])
  const [modo, abrir] = useState<'sao' | 'reduzido'>()
  const [resultado, mostrar] = useState<{ medicoes: ReguaFuro[]; escala: number; reduzido: boolean }>()
  const tabela = tabelasParafusos[rota]
  if (!tabela) return null
  const { nome, diametro, fonte } = tabela
  return <>
    <details className="v-mais">
      <summary>Régua de parafusos bicorticais por furo</summary>
      <div>
        <p>Selecione só os níveis bicorticais de Ø {diametro} mm que vai medir. Numere a partir da primeira extremidade da placa. Pule o traço e as trajetórias especiais. Confira a compatibilidade com o modelo e o furo antes de comparar.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {Array.from({ length: total }, (_, i) => i + 1).map(id => <label key={id}>
            <input type="checkbox" checked={ids.includes(id)} onChange={e => {
              mostrar(undefined)
              selecionar(e.target.checked ? [...ids, id].sort((a, b) => a - b) : ids.filter(x => x !== id))
            }} /> {id}
          </label>)}
        </div>
        <button type="button" disabled={!ids.length} className="v-painel-acao" onClick={() => abrir('sao')}>Medir no lado são</button>
        <button type="button" disabled={!ids.length} className="v-painel-acao" onClick={() => abrir('reduzido')}>Usar a redução · menos confiável</button>
      </div>
    </details>
    {modo && createPortal(<OutroLado nomeOsso={nome} niveis={ids.length}
      reduzido={modo === 'reduzido'} aoUsar={() => undefined} aoFechar={() => abrir(undefined)}
      regua={{ ids, tabela, usar: medicoes => mostrar({ medicoes, escala: medicoes[0].escala, reduzido: modo === 'reduzido' }) }} />, document.body)}
    {resultado && <EscalaTamanhoCtx.Provider value={{ estado: 'medida' }}>
      <p className="v-nota">{resultado.reduzido ? 'Lado reduzido · menos confiável' : 'Lado são'} · segunda imagem calibrada · {resultado.escala.toFixed(3).replace('.', ',')} mm/px · referência: sem fonte cadastrada.</p>
      <p className="v-nota">Confira a trajetória e a compatibilidade de cada furo. {CUIDADO}</p>
      {resultado.medicoes.filter(m => m.mm === null).map(m => <p key={m.id} role="alert" className="v-aviso">Furo {m.id} · {avisoRegua(m)}</p>)}
      <Cartoes chave={rota} itens={resultado.medicoes.map(m => ({
        rot: 'Furo ' + m.id + (m.manual ? ' · simulação manual' : ' · estimativa'), ref: 'tabela de comprimentos nominais', fonte, val: m.mm === null ? '—' : String(m.mm), un: 'mm', prioridade: 1 as const,
        ...(m.manual ? {} : { tamanho: 'bicortical-tabela' as const }), nota: 'Largura ' + numero(m.largura) + ' mm · ' + avisoRegua(m),
      }))} />
      <button type="button" className="v-painel-acao" onClick={() => mostrar(undefined)}>Limpar os furos</button>
    </EscalaTamanhoCtx.Provider>}
  </>
}

function Comparar({ rota, opcoes }: { rota: string; opcoes: Opcoes }) {
  const [modo, abrir] = useState<'sao' | 'reduzido'>()
  const [resultado, mostrar] = useState<{ r: Comparacao; reduzido: boolean }>()
  const lista = placasDaLinha(rota, opcoes)
  if (!lista.length) return null
  const atual = lista.find(p => p.codigo === 'A-4851.' + opcoes.placaClav || p.codigo.replace(/S$/, '') === 'A-4856.' + opcoes.placaOleId ||
    p.codigo === '441.' + opcoes.philos + 'S' || Number(p.codigo) === opcoes.placa)
  return <>
    <details className="v-mais">
      <summary>Medir a cobertura e comparar placas</summary>
      <div>
        <p>Use o outro lado espelhado. Projete o traço no osso são e marque até onde a placa deve ir. Confira lado, curva e encaixe antes de selecionar um modelo.</p>
        <button type="button" className="v-painel-acao" onClick={() => abrir('sao')}>Medir no lado são</button>
        <button type="button" className="v-painel-acao" onClick={() => abrir('reduzido')}>Só tenho o lado reduzido · menos confiável</button>
      </div>
    </details>
    {modo && createPortal(<OutroLado nomeOsso="osso inteiro" reduzido={modo === 'reduzido'} aoUsar={() => undefined}
      comparar={{ lista, usar: r => mostrar({ r, reduzido: modo === 'reduzido' }) }} aoFechar={() => abrir(undefined)} />, document.body)}
    {atual?.furos && <MedirFuros total={atual.furos} rota={rota} />}
    {resultado && <EscalaTamanhoCtx.Provider value={{ estado: 'medida' }}>
      <p className="v-nota">{resultado.reduzido ? 'Lado reduzido · menos confiável' : 'Lado são'} · segunda imagem calibrada · {resultado.r.mmPx.toFixed(3).replace('.', ',')} mm/px.
        Cobertura de {numero(resultado.r.minimo)} a {numero(resultado.r.limite)} mm. Traço a {numero(resultado.r.traco)} mm do início · referência: sem fonte cadastrada.</p>
      {resultado.r.candidatas.length ? <>
        <p className="v-nota">Opções por comprimento, da menor para a maior. A cobertura foi definida por você. {CUIDADO}</p>
        <Cartoes chave={rota} itens={resultado.r.candidatas.map(c => ({
          rot: c.codigo + ' · ' + c.descricao, faixa: c.faixa, val: String(c.mm), un: 'mm', tamanho: 'catalogo-comprimento' as const, prioridade: 1 as const,
          nota: c.antes === undefined ? (c.furos ? c.furos + (rota === 'umero-proximal' ? ' furos diafisários' : ' furos') : c.fonte)
            : `${c.antes} furos antes do traço e ${c.depois} depois`,
          mais: c.antes === undefined ? 'Sem centros cotados para separar os furos por fragmento.'
            : 'Centros estimados pela figura. Os coincidentes com o traço não entram na contagem. Confira a ocupação de cada furo.',
        }))} />
      </> : <p role="status" className="v-aviso">Nenhum comprimento desta linha e lado ficou dentro do intervalo marcado.</p>}
      <button type="button" className="v-painel-acao" onClick={() => mostrar(undefined)}>Limpar comparação</button>
    </EscalaTamanhoCtx.Provider>}
  </>
}

export interface PedidoTamanho {
  rota: string; opcoes: Opcoes; pronto: boolean; medido: boolean; escalaIncompativel?: boolean; mmPx: number; calcular: () => PlanoTela | null
}

/** O plano é refeito com os marcos atuais. Não aplica o molde nem muda as escolhas. */
export function sugestoes({ rota, opcoes: o, pronto, medido, mmPx, escalaIncompativel, calcular }: PedidoTamanho): { texto: string; itens: Medida[] } {
  const sem = (texto: string) => ({ texto, itens: [] })
  if ((rota === 'olecrano' && o.tipo === 1) || rota === 'umero-proximal') {
    const itens = cartaoLarguras(o, 2)
    if (itens.length) return { texto: 'Lado são · segunda imagem calibrada', itens }
  }
  if (escalaIncompativel) return sem('A calibração da incidência frontal não vale para o perfil. Confira a escala da vista usada no molde.')
  if (!medido || !(mmPx > 0) || !Number.isFinite(mmPx)) return sem('Calibre a imagem para sugerir tamanhos em milímetros.')
  if (!pronto) return sem('Confirme todos os marcos da imagem para calcular os tamanhos.')
  if ((rota === 'olecrano' && o.tipo === 1) || (rota === 'umero-proximal' && o.philos))
    return sem('Use as larguras da segunda radiografia para os parafusos bicorticais. Confira a compatibilidade por furo.')
  if (rota === 'metacarpo' && o.tipoM === 1) return sem('Placa genérica. Sem trajetórias por furo para este molde.')
  if (rota === 'tornozelo' && o.modeloFibula) return sem('Modelo comercial. Confira as trajetórias no molde do fabricante.')
  const plano = calcular()
  if (!plano || plano.semTamanho || plano.escala || !Object.values(plano.pontos).every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
    return sem('Sem sugestão válida. Confira o traço, a escala e os marcos do osso.')
  const itens = plano.resumo.filter(m => m.tamanho && !m.tamanho.startsWith('catalogo-') && m.tamanho !== 'rd-placa' && m.tamanho !== 'banda-furo')
  if (!itens.length || itens.some(m => !/\d/.test(m.val) || /NaN|Infinity|—/.test(m.val)))
    return sem('Falta uma medida válida para este modelo. Confira as corticais e o catálogo.')
  if (rota === 'transtrocanterica') {
    const modelo = modeloTT(o.modeloTT)
    if (modelo && !modelo.parafusos.includes(Number(itens[0].val.replace(',', '.'))))
      return sem('Estimativa AP fora da tabela do modelo. Confira a escala e o perfil.')
  }
  if (plano.avisos.some(x => /fora d[ao] (catálogo|tabela)|sobrepõem|sem interseção|não cruza|não passa|fora da cabeça/i.test(x)))
    return sem('Confira a geometria e os avisos na prévia antes de escolher o tamanho.')
  const origem = plano.opcoes.ladoBom ? (rota === 'colo-femur' ? 'Meta do lado são · trajetos no colo fraturado' : 'Lado são · molde espelhado no fraturado ao transferir')
    : 'Lado fraturado após redução simulada · menos confiável'
  return { texto: origem, itens: itens.map(m => ({ ...m, prioridade: 1 })) }
}

export function SugestoesTamanho(props: PedidoTamanho) {
  if (!ROTAS.includes(props.rota)) return null
  const { rota, opcoes } = props
  const { texto, itens } = sugestoes(props)
  return <section aria-label="Sugestões de tamanho">
    <h3>Tamanhos sugeridos</h3>
    <p className="v-nota">{texto}</p>
    {rota === 'transtrocanterica' && !!itens.length && <p className="v-aviso">Estimativa frontal. Confira o perfil antes de escolher o cefálico.</p>}
    {!!itens.length && itens[0].tamanho !== 'larguras-sao' && <>
      <p className="v-nota">Escala medida nesta imagem · {props.mmPx.toFixed(3).replace('.', ',')} mm/px · referência: sem fonte cadastrada. {CUIDADO}</p>
      <Cartoes chave={rota} itens={itens} />
    </>}
    {itens[0]?.tamanho === 'larguras-sao' && <><p className="v-nota">{CUIDADO}</p><Cartoes chave={rota} itens={itens} /></>}
    <Comparar key={JSON.stringify(opcoes)} rota={rota} opcoes={opcoes} />
  </section>
}

export function SugestoesPlanalto({ referencia, medido, mmPx, parafusos }: {
  referencia?: PlacaTibial; medido: boolean; mmPx: number
  parafusos: { id: string; largura?: number | null; mm?: number }[]
}) {
  const validos = medido && Number.isFinite(mmPx) && mmPx > 0 ? parafusos.filter(p => p.largura && p.largura > 0 && Number.isFinite(p.largura) && p.mm && p.mm > 0 && Number.isFinite(p.mm)) : []
  return <section aria-label="Sugestões do planalto">
    <h3>Tamanhos sugeridos</h3>
    {validos.length ? <EscalaTamanhoCtx.Provider value={{ estado: 'medida' }}>
      <p className="v-nota">Planalto reduzido · menos confiável. Escala desta imagem · {mmPx.toFixed(3).replace('.', ',')} mm/px · referência: sem fonte cadastrada. {CUIDADO}</p>
      <Cartoes chave="planalto-tibial" itens={[{ rot: 'Parafusos por furo', tamanho: 'planalto-furos', prioridade: 1,
        val: validos.map(p => p.id + ' → ' + p.mm).join(' · '), un: 'mm',
        nota: 'Só furos com trajetória medida. Conferir no catálogo da placa.',
        mais: 'Medidas até a cortical, em mm. ' + validos.map(p => p.id + ' · ' + numero(p.largura!)).join(' / '),
      }]} />
    </EscalaTamanhoCtx.Provider> : <p className="v-nota">Confirme a escala e as corticais para medir os parafusos por furo.</p>}
    {referencia && <Comparar key={referencia.codigo} rota="planalto-tibial" opcoes={{ placa: Number(referencia.codigo) }} />}
  </section>
}

import {ImagemRecuperavel} from "../../componentes/ImagemRecuperavel"
import {celulasDaLinha} from "../../../scripts/resumos/blocos.mjs"
export {celulasDaLinha}
import type {indiceMencoes} from "./mencoes"
import {createPortal} from 'react-dom'
import { createContext,useContext,useEffect,useRef,useState,type ReactNode } from 'react'
import { BookOpen } from 'lucide-react'
import { enderecoDaFigura } from '../imagens'
import './TextoEditorial.css'
/**
 * Negrito (**texto**), itálico (*texto*) e destaque (==texto==) dentro de uma
 * linha. O itálico (nomes científicos, termos em inglês: *Mycobacterium
 * tuberculosis*, *lag screw*) aparecia com os asteriscos em 171 comentários.
 * Sem lookbehind na regex: Safari antigo não entende e o módulo inteiro quebraria.
 */
/**
 * Fonte ([[Tratado SBP, cap. 5, p. 43]]): a citação do livro vira uma etiqueta própria, sempre igual, para o olho
 * aprender a reconhecê-la e a pular quando só quer a explicação.
 */
const MARCAS = /(\[\[[^\[\]]+\]\]|\*\*\*[^*]+\*\*\*|\*\*(?:[^*]|\*[^*]+\*)+\*\*|==(?:[^=]|=(?!=))+==|\*[^*\s](?:[^*]*[^*\s])?\*)/g

/**
 * Classe do negrito no modo `realce` (cartão da questão): abertura de parágrafo
 * que fecha em ponto ou dois-pontos ("As fraturas da zona III.") é um
 * mini-título; até 4 palavras é ênfase curta (ganha um marcador discreto); o
 * resto é negrito longo, que perde peso para não virar uma parede.
 */
function classeDoNegrito(conteudo: string, abreLinha: boolean, depois: string): string {
  const limpo = conteudo.replace(/\*|==|\[\[[^\[\]]+\]\]/g, '').trim()
  if (abreLinha && (/[.:]$/.test(limpo) || /^\s*:/.test(depois))) return 'te-forte te-forte--abertura'
  const palavras = limpo.split(/\s+/).filter(Boolean).length
  return palavras <= 4 ? 'te-forte te-forte--curto' : 'te-forte te-forte--longo'
}

/** Chamado quando a pessoa toca numa questão citada no texto ("tep-2019:38") ou no botão de um quadro "Como caiu". */
export type AoQuestao = {
  abrir:(ids:string[])=>void
  existe:(id:string)=>boolean
  citar:(texto:string)=>{inicio:number;tamanho:number;texto:string;ids:string[]}[]
}
const ID_QUESTAO = /\b(tep-\d{4}:\d+)\b/
export const idsDeQuestao = (texto: string) => [...new Set(texto.match(new RegExp(ID_QUESTAO, 'g')) ?? [])]
/** "tep-2019:38" vira "TEP 2019, questão 38": botão quando há a quem avisar, texto simples nos outros lugares. */
function comQuestoes(texto: string, chave: number, aoQuestao?: AoQuestao) {
  if (!aoQuestao && !ID_QUESTAO.test(texto)) return texto
  if (!aoQuestao) return texto.split(ID_QUESTAO).map((parte,i)=>i%2
    ? <span key={i} className="te-questao">{parte.replace(/^tep-(\d+):(\d+)$/, "TEP $1, questão $2")}</span> : parte)
  const partes:ReactNode[]=[]
  let inicio=0
  for(const m of aoQuestao.citar(texto)){
    partes.push(texto.slice(inicio,m.inicio),
      <button key={chave+"-"+m.inicio} type="button" className="te-questao" aria-haspopup="dialog"
        onClick={()=>aoQuestao.abrir(m.ids)}>{m.texto}</button>)
    inicio=m.inicio+m.tamanho
  }
  return inicio?[...partes,texto.slice(inicio)]:texto
}

type Buscar=ReturnType<typeof indiceMencoes>
export const Mencoes=createContext<Buscar|undefined>(undefined)

function comResumos(linha:string,j:number,aoQuestao?:AoQuestao,buscar?:Buscar):ReactNode {
  const links=buscar?.(linha).filter(m=>m.resumo)
  if(links?.length){
    const partes:ReactNode[]=[]
    let inicio=0
    for(const m of links){
      partes.push(comQuestoes(linha.slice(inicio,m.inicio),j,aoQuestao))
      partes.push(<a className="ped-cm-vinculo" key={m.inicio} href={"#/resumos/"+encodeURIComponent(m.resumo!.id)}>{m.texto}</a>)
      inicio=m.inicio+m.texto.length
    }
    partes.push(comQuestoes(linha.slice(inicio),j,aoQuestao))
    return partes
  }
  return comQuestoes(linha,j,aoQuestao)
}

function rotuloFonte(texto:string){
  const pagina=texto.match(/\bp{1,2}\.\s*(\d+(?:\s*[-–]\s*\d+)?)/i)?.[1]
  const volume=texto.match(/\bvol\.\s*(\d+)/i)?.[1]
  const livro=texto.match(/\b(SBP|USP|SOPERJ|Nelson)\b/i)?.[1]
  const nome=livro ? livro+(volume?" v. "+volume:"") : ""
  const local=pagina?"p. "+pagina:texto.match(/\bcap\.\s*\d+/i)?.[0]
  return [nome,local].filter(Boolean).join(", ") || "Ver fonte"
}

// O rótulo visual não acrescenta caracteres às posições salvas de grifos e notas.
function Fonte({texto,children}:{texto:string;children:ReactNode}){
  const [destino,abrir]=useState<Element|null>(null)
  const caixa=useRef<HTMLDialogElement>(null)
  useEffect(()=>{if(destino)caixa.current?.showModal()},[destino])
  const icone=<BookOpen size={13} strokeWidth={2.4} aria-hidden="true"/>
  return <>
    {typeof children==="string"&&<button type="button" className="te-curta" data-fonte={rotuloFonte(texto)}
      aria-label={"Fonte: "+texto} aria-haspopup="dialog"
      onClick={e=>{
        // O evento close pode chegar depois de uma nova ativação.
        const dialogo=caixa.current
        if(dialogo&&!dialogo.open)dialogo.showModal()
        else abrir(e.currentTarget.closest(".lr")??document.body)
      }}>{icone}</button>}
    <cite className="te-fonte"><span className="te-fonte__rotulo">Fonte: </span>{typeof children==="string"
      // O ícone nunca fica sozinho no fim da linha: vai preso à primeira palavra.
      ?<><span className="te-fonte__inicio">{icone}{children.split(" ",1)[0]}</span>{children.slice(children.split(" ",1)[0].length)}</>
      :<>{icone}{children}</>}</cite>
    {destino&&createPortal(<dialog ref={caixa} className="te-referencia" aria-label="Referência completa"
      onKeyDown={e=>e.stopPropagation()} onClose={e=>{if(!e.currentTarget.open)abrir(null)}}
      onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)caixa.current?.close()}}>
      <strong>Referência completa</strong>
      <p>{texto}</p>
      <button type="button" onClick={()=>caixa.current?.close()}>Fechar</button>
    </dialog>,destino)}
  </>
}

function formatarLinha(linha: string, realce = false, aoQuestao?: AoQuestao, buscar?:Buscar):ReactNode {
  const partes = linha.split(MARCAS)
  return partes.map((parte, j) => {
    if (parte.startsWith('[[') && parte.endsWith(']]') && parte.length > 4) {
      const texto=parte.slice(2,-2)
      return <Fonte key={j} texto={texto}>{aoQuestao?comQuestoes(texto,j,{...aoQuestao,citar:t=>aoQuestao.citar(t).filter(m=>/questão|tep-/i.test(m.texto))}):texto}</Fonte>
    }
    // ***negrito e itálico*** (nome de germe em destaque, por exemplo).
    if (parte.startsWith('***') && parte.endsWith('***') && parte.length > 6) return <strong key={j} className={realce ? classeDoNegrito(parte.slice(3, -3), partes.slice(0, j).every((p) => !p.trim()), partes[j + 1] ?? '') : undefined}><em>{comResumos(parte.slice(3, -3),j,aoQuestao,buscar)}</em></strong>
    // O negrito pode ter itálico dentro: **Correta: D (*Kingella kingae*).**
    if (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4) return <strong key={j} className={realce ? classeDoNegrito(parte.slice(2, -2), partes.slice(0, j).every((p) => !p.trim()), partes[j + 1] ?? '') : undefined}>{formatarLinha(parte.slice(2, -2), false, aoQuestao,buscar)}</strong>
    if (parte.startsWith('==') && parte.endsWith('==') && parte.length > 4) return <mark key={j} className="te-destaque">{formatarLinha(parte.slice(2, -2),false,aoQuestao,buscar)}</mark>
    // "2*3*4" não é itálico: o asterisco de abertura precisa vir depois de espaço ou pontuação.
    if (parte.length > 2 && parte.startsWith('*') && parte.endsWith('*') && !/[\p{L}\p{N}]$/u.test(partes[j - 1] ?? '')) return <em key={j}>{comResumos(parte.slice(1, -1),j,aoQuestao,buscar)}</em>
    return comResumos(parte,j,aoQuestao,buscar)
  })
}

/**
 * Os quadros dos resumos (linhas "> "): o rótulo em negrito da primeira linha diz o tipo. "Na prova" é a frase de
 * memória; "Como caiu no TEP" abre o quadro da banca (questões, o que a banca quer, armadilha, atenção); "No livro" é o
 * trecho citado ao pé da letra, entre aspas, com a etiqueta de fonte.
 */
const TIPOS_DE_QUADRO: [RegExp, string][] = [[/^\*\*\s*na prova/i, 'prova'], [/^\*\*\s*como caiu/i, 'banca'], [/^\*\*\s*aten[cç][aã]o/i, 'atencao'], [/^\*\*\s*armadilha/i, 'armadilha'], [/^\*\*\s*no livro/i, 'livro']]
const tipoDoQuadro = (linha: string) => TIPOS_DE_QUADRO.find(([padrao]) => padrao.test(linha))?.[1]
/** A etiqueta do quadro já diz o rótulo: ele sai da primeira linha e a frase começa com maiúscula. */
const semRotulo = (l: string) => l.replace(/^\*\*[^*]+\*\*\s*[:.]?\s*/, '').replace(/^(\s*[*"“(]*)(\p{Ll})/u, (_, antes: string, letra: string) => antes + letra.toUpperCase())
function Quadro({ linhas, linha, aoQuestao }: { linhas: string[]; linha: (l: string) => ReactNode; aoQuestao?: AoQuestao }) {
  const tipo = tipoDoQuadro(linhas[0])
  const ids = tipo === 'banca' ? idsDeQuestao(linhas.join(' ')).filter(id=>aoQuestao?.existe(id)) : []
  return (
    <aside className={'te-nota' + (tipo ? ' te-nota--' + tipo : '')}>
      {linhas.map((l, k) => <p key={k} className={tipoDoQuadro(l) && k > 0 ? 'te-nota__' + tipoDoQuadro(l) : undefined}>{linha(k === 0 && tipo ? semRotulo(l) : l)}</p>)}
      {aoQuestao && ids.length > 1 && <button type="button" className="te-nota__fazer" onClick={() => aoQuestao.abrir(ids)}>Fazer estas {ids.length} questões</button>}
    </aside>
  )
}

/**
 * Parágrafo "Na prova:" / "Pegadinha…" / "Armadilha…" no modo `realce`: vira
 * um quadro com rótulo. "**Na prova:**" sai do texto porque o rótulo já diz;
 * nas outras aberturas ("**Pegadinha da frase composta.**") o texto fica.
 */
const ABERTURA_PROVA = /^(?:\*\*)?\s*(na prova|pegadinha|armadilha)\b/i
function quadroDeProva(linha: string): { rotulo: string; texto: string } | null {
  const achado = ABERTURA_PROVA.exec(linha)
  if (!achado) return null
  if (achado[1].toLowerCase() !== 'na prova') return { rotulo: 'Pegadinha da banca', texto: linha }
  const semRotulo = linha.replace(/^\*\*\s*na prova\s*[:.]?\s*\*\*\s*[:.]?\s*|^na prova\s*[:.]\s*/i, '')
  if (semRotulo === linha || !semRotulo.trim()) return { rotulo: 'Na prova', texto: linha }
  return { rotulo: 'Na prova', texto: semRotulo.replace(/^(\s*[*_"“(]*)(\p{Ll})/u, (_, antes: string, letra: string) => antes + letra.toUpperCase()) }
}

/** Só a formatação em linha (**negrito** e ==destaque==), sem parágrafos: enunciados e alternativas. */
export function TextoEmLinha({ texto,aoQuestao }: { texto: string;aoQuestao?:AoQuestao }) {
  return <>{formatarLinha(texto,false,aoQuestao,useContext(Mencoes))}</>
}

/**
 * Figura de livro: uma linha só, "![Fonte: livro, capítulo, figura, página. O que olhar.](figuras/area/arquivo.jpeg)".
 * Só aceita arquivo de public/figuras ou do bucket de imagens do projeto (enderecoDaFigura); a legenda é o texto
 * entre colchetes e sempre começa pela fonte.
 */
const FIGURA = /^!\[([^\]]+)\]\(([^()\s]+)\)$/
export function figuraDaLinha(linha: string) {
  const [, legenda, arquivo] = FIGURA.exec(linha) ?? []
  const endereco = arquivo && enderecoDaFigura(arquivo)
  return endereco ? { legenda, arquivo, endereco } : null
}
type TipoLinha = 'lista' | 'numerada' | 'nota' | 'titulo' | 'tabela' | 'figura' | 'texto'
function tipoDaLinha(linha: string): TipoLinha {
  if (figuraDaLinha(linha)) return 'figura'
  if (linha.startsWith('- ')) return 'lista'
  if (/^\d+\.\s/.test(linha)) return 'numerada'
  if (linha.startsWith('> ')) return 'nota'
  if (linha.startsWith('### ') || linha.startsWith('## ')) return 'titulo'
  if (linha.startsWith('|') && linha.endsWith('|')) return 'tabela'
  return 'texto'
}

/**
 * Agrupa linhas consecutivas do mesmo tipo: itens com "- " viram lista,
 * "1. " lista numerada, "> " um quadro de destaque ("Na prova") e "### " um
 * subtítulo e linhas "| a | b |" uma tabela (a primeira é o cabeçalho). Funciona mesmo quando a lista vem colada à frase de introdução
 * no mesmo parágrafo, que é como normalmente se escreve.
 */
function agruparLinhas(linhas: string[]) {
  const grupos: { tipo: TipoLinha; linhas: string[] }[] = []
  for (const linha of linhas) {
    const tipo = tipoDaLinha(linha)
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.tipo === tipo && tipo !== 'titulo' && tipo !== 'texto' && tipo !== 'figura') ultimo.linhas.push(linha)
    else grupos.push({ tipo, linhas: [linha] })
  }
  return grupos
}

/**
 * Tabela simples em markdown; a linha separadora "|---|" é ignorada. Com três
 * colunas ou mais, no celular cada linha vira um cartão ("Coluna: valor"), em
 * vez de uma tabela cortada que só rola de lado sem aviso.
 */
function Tabela({ linhas,aoQuestao }: { linhas: string[];aoQuestao?:AoQuestao }) {
  const buscar=useContext(Mencoes)
  const celulas = linhas
    .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
    .map(celulasDaLinha)
  const [cabecalho, ...corpo] = celulas
  if (!cabecalho) return null
  // Sem linhas no corpo, a única linha é o cabeçalho: no modo cartão ele some no celular.
  const cartoes = cabecalho.length >= 3 && corpo.length > 0
  // No celular o cabeçalho com fontes fica acessível acima dos cartões.
  const comFontes = cartoes && cabecalho.some(c => c.includes('[['))
  const rotulos = cabecalho.map(c => c.replace(/\[\[[^\]]+\]\]/g, '').replace(/\*\*|==/g, '').trim())
  // Linha que continua o grupo da anterior (1ª célula vazia, como nas tabelas SLIC):
  // no cartão, a célula vazia mostra o grupo, senão o cartão fica sem contexto.
  let grupo = ''
  const grupos = corpo.map((linha) => {
    if (!linha[0]?.trim()) return grupo
    grupo = linha[0].replace(/\*\*|==/g, '')
    return ''
  })
  return (
    <div className={'te-tabela' + (cartoes ? ' te-tabela--cartoes' : '')}>
      <table>
        <thead className={comFontes ? 'te-colunas-fontes' : undefined}><tr>{cabecalho.map((c, k) => <th key={k}>{formatarLinha(c,false,aoQuestao,buscar)}</th>)}</tr></thead>
        <tbody>{corpo.map((linha, k) => <tr key={k}>{linha.map((c, m) => <td key={m} data-rotulo={cartoes && m > 0 ? rotulos[m] : undefined} data-grupo={cartoes && m === 0 && grupos[k] ? grupos[k] : undefined}>{formatarLinha(c,false,aoQuestao,buscar)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

/**
 * Texto seguro: parágrafos, negrito, itálico, destaque, subtítulos, listas, tabelas e notas, sem interpretar HTML.
 * `realce` (só o cartão da questão liga): o negrito ganha classe pelo papel
 * (abertura, ênfase curta, trecho longo) e o parágrafo "Na prova:" vira quadro.
 * Desligado, a saída é a mesma de sempre.
 */
export function TextoEditorial({ texto, realce = false, aoQuestao }: { texto: string; realce?: boolean; aoQuestao?: AoQuestao }) {
  const blocos = texto.split(/\n\s*\n/).filter((b) => b.trim())
  const buscar=useContext(Mencoes)
  const linha = (l: string) => formatarLinha(l, realce, aoQuestao,buscar)
  return (
    <div className={'texto-editorial' + (realce ? ' texto-editorial--realce' : '')}>
      {blocos.map((bloco, i) => {
        const linhas = bloco.split('\n').map((l) => l.trim()).filter(Boolean)
        return agruparLinhas(linhas).map((grupo, j) => {
          const chave = `${i}-${j}`
          if (grupo.tipo === 'lista') return <ul key={chave}>{grupo.linhas.map((l, k) => <li key={k}>{linha(l.slice(2))}</li>)}</ul>
          if (grupo.tipo === 'numerada') return <ol key={chave}>{grupo.linhas.map((l, k) => <li key={k}>{linha(l.replace(/^\d+\.\s/, ''))}</li>)}</ol>
          if (grupo.tipo === 'nota') return <Quadro key={chave} linhas={grupo.linhas.map((l) => l.slice(2))} linha={linha} aoQuestao={aoQuestao} />
          if (grupo.tipo === 'figura') {
            const { legenda, endereco } = figuraDaLinha(grupo.linhas[0])!
            return <figure key={chave} className="te-figura"><ImagemRecuperavel key={endereco}>{falhar=><a href={endereco} target="_blank" rel="noreferrer" title="Abrir a figura em tamanho grande"><img src={endereco} onError={falhar} alt={legenda} loading="lazy" data-dimensoes="reserva" width={800} height={600} decoding="async"/></a>}</ImagemRecuperavel><figcaption>{linha(legenda)}</figcaption></figure>
          }
          if (grupo.tipo === 'tabela') return <Tabela aoQuestao={aoQuestao} key={chave} linhas={grupo.linhas} />
          if (grupo.tipo === 'titulo') return <h4 key={chave} className="te-titulo">{linha(grupo.linhas[0].replace(/^#{2,3} /, ''))}</h4>
          const quadro = realce ? quadroDeProva(grupo.linhas[0]) : null
          if (quadro) return (
            <aside key={chave} className="te-prova">
              <span className="te-prova__rotulo">{quadro.rotulo}</span>
              <p>{linha(quadro.texto)}</p>
            </aside>
          )
          // "**Tabela. Título (fonte)**" sozinha na linha é a legenda da tabela que vem depois.
          if (/^\*\*(Tabela|Quadro)\b[^*]*\*\*$/.test(grupo.linhas[0])) return <p key={chave} className="te-legenda">{linha(grupo.linhas[0])}</p>
          return <p key={chave}>{linha(grupo.linhas[0])}</p>
        })
      })}
    </div>
  )
}

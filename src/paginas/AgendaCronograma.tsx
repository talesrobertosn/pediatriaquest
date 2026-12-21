import type { DiaPlano } from '../dados/planoEstudo'
import type { DiaFeito } from '../dados/cronogramaRoteiro'
import { formatarTempo } from '../dados/hubCronograma'
import { corDaArea } from '../dados/coresAreas'
import { chaveCivil } from '../util/dia'
import '../estilos/paginas/AgendaCronograma.css'

export interface CelulaMes { data: Date; chave: string; fora: boolean; hoje: boolean; passado: boolean; plano: DiaPlano | null; feito: DiaFeito | null; fase: 'antes' | 'conteudo' | 'revisao' | 'prova' | 'vespera' | 'dia' | 'depois'; folga: boolean }

const dias = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom']
const longo = new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long'})
const fases:Record<string,string> = { revisao:'Revisão forte', prova:'Modo prova', vespera:'Véspera', dia:'Prova' }
const hhmm = (n:number) => [Math.floor(n / 60) % 24, n % 60].map(v=>String(v).padStart(2,'0')).join(':')
export function termino(inicio:string, minutos:number){
  const [h,m] = inicio.split(':').map(Number)
  const fim = h * 60 + m + Math.round(minutos)
  const diasDepois = Math.floor(fim / 1440)
  const sufixo = diasDepois === 0 ? '' : diasDepois === 1 ? ' +1 dia' : ` +${diasDepois} dias`
  return hhmm(fim) + sufixo
}

export function AgendaCronograma({lista, selecao, escolher, semana, minutos, meta, inicio, nomeArea}:{
  lista:CelulaMes[]; selecao:string; escolher:(d:Date)=>void; semana:boolean; minutos:number; meta:number; inicio:string; nomeArea:(slug:string)=>string
}){
  return <div className={semana?'ag-semana':'ag-mes'}>
    {!semana && <div className="ag-dias" aria-hidden>{dias.map(d=><b key={d}>{d}</b>)}</div>}
    <ol className="ag-grade">
      {lista.map((c,i)=>{
        const encerrado = c.fase==='antes'||c.fase==='depois'
        const areas = c.passado ? (c.feito?.areas??[]).map(a=>({...a,nome:nomeArea(a.slug)})) : c.plano?.itens??[]
        const n = c.passado ? c.feito?.n??0 : c.hoje ? meta : c.plano?.total??0
        const unidade = n === 1 ? ' questão' : ' questões'
        const especial = fases[c.fase]
        const titulo = encerrado?'Fora do plano':especial|| (c.folga&&!n?'Folga': c.plano?.mini?'Mini-simulado': areas[0]?.nome || (c.passado?'Sem registro':'Dia livre'))
        const rotulo = encerrado?'':especial ? ({revisao:'Rev.',prova:'Sim.',vespera:'Vésp.',dia:'Prova'}[c.fase as 'revisao'|'prova'|'vespera'|'dia']??'') : n ? n : c.plano?.mini?'Mini':'–'
        const janela = n&&!c.passado&&!especial&&!encerrado ? inicio+' – '+termino(inicio,n*minutos) : ''
        return <li key={c.chave}>
          <button type="button" className="ag-data" aria-pressed={selecao===c.chave} aria-current={c.hoje?'date':undefined}
            aria-label={[longo.format(c.data),titulo,n && !especial && !encerrado ? n + unidade : '',janela].filter(Boolean).join(', ')}
            disabled={encerrado} data-fora={c.fora} data-fase={c.fase} data-feito={c.passado&&!!c.feito}
            onClick={()=>escolher(c.data)}
            onKeyDown={e=>{
              const delta:Record<string,number> = {ArrowRight:1,ArrowLeft:-1,ArrowUp:semana?-1:-7,ArrowDown:semana?1:7}
              if (!delta[e.key]) return
              e.preventDefault()
              const d=new Date(c.data.getFullYear(),c.data.getMonth(),c.data.getDate()+delta[e.key])
              const j=lista.findIndex(v=>v.chave===chaveCivil(d))
              if(j>=0)e.currentTarget.closest('ol')?.querySelectorAll('button')[j]?.focus()
            }}>
            <span className="ag-num">{semana&&<small>{dias[i]}</small>}<b>{c.data.getDate()}</b></span>
            {semana && <span className="ag-conteudo">
              <strong>{titulo}{areas.length>1&&!especial&&<em> +{areas.length-1}</em>}</strong>
              <small>{c.hoje?'Hoje · ':''}{janela || (c.passado&&c.feito?.validas? Math.round(100*c.feito.certas/c.feito.validas)+'% de acerto':c.folga?'Descanso': c.plano?.mini?'Simulado':'')}</small>
            </span>}
            <span className="ag-total">{!semana&&c.plano?.mini?'★ ':''}{semana&&especial?'':rotulo}{semana && !!n && !especial && !encerrado ? <small>{c.passado ? (n === 1 ? ' feita' : ' feitas') : unidade}</small>:null}
              {semana&&janela&&<small>{formatarTempo(n*minutos)}</small>}
            </span>
            {areas.length>0&&!encerrado&&!especial&&<span className="ag-faixa" aria-hidden>{areas.map((a,j)=><i key={j} style={{flex:a.n,background:corDaArea(a.slug)}}/>)}</span>}
          </button>
        </li>
      })}
    </ol>
    {!semana&&<p className="cg-nota">Os números sob cada data indicam questões. ★ Mini-simulado · Rev. Revisão · Sim. Simulado · Vésp. Véspera</p>}
  </div>
}

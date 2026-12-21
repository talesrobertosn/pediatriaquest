import {useEffect,useMemo,useState,type CSSProperties,type ReactNode} from "react";
import {ArrowRight,BookOpen,CalendarDays,Calculator,Clock3,Medal,Star,TrendingUp} from "lucide-react";
import {ferramentas} from "../../nucleo/registro";
import {Objeto} from "../componentes/Objeto";
import {Personagem} from "../componentes/Personagem";
import {amigos,nomes,useTurma} from "../componentes/Turma";
import {calcular} from "../treino/conquistas/motor";
import {ler} from "../treino/historico";
import {duracao,lerPlano} from "../treino/ritmo";
import {chaveDoDia,somarDias} from "../util/dia";
import type {Prova,Questao} from "../treino/tipos";
import {biblioteca,temasMaisCobrados,type ResumoBiblioteca} from "./dados";

const fundos=import.meta.glob("../arte/casa/*.webp",{eager:true,import:"default"}) as Record<string,string>;
const tamanhos:Record<string,[number,number]>={ranking:[1620,540],revisao:[1620,540],quintal:[2172,724]};
export type Lugar="biblioteca"|"calculadoras"|"cronograma"|"desempenho"|"quintal"|"ranking"|"resumos"|"revisao"|"treinar"|"varanda";

/** Um cenário pintado da casa como fundo de um quadro: de dia no tema claro, à noite no escuro. */
export function Cena({lugar}:{lugar:Lugar}){
  const {escuro}=useTurma();
  const [largura,altura]=tamanhos[lugar]??[1254,410];
  return <img className="ini-cena" src={fundos[`../arte/casa/${lugar}-${escuro?"noite":"dia"}.webp`]} alt=""
    width={largura} height={altura} loading="lazy" decoding="async" draggable={false}/>;
}

export function Cabeca({id,titulo,texto,children,centro}:{id:string;titulo:string;texto?:string;children?:ReactNode;centro?:boolean}){
  return <header className={"ini-cabeca"+(centro?" ini-cabeca--centro":"")}>
    <div><h2 id={id}>{titulo}</h2>{texto&&<p>{texto}</p>}</div>
    {children}
  </header>;
}

const curtos:Record<string,string>={
  "hidratacao-manutencao":"Hidratação de manutenção","pecarn-menor-2":"PECARN em menores de 2 anos","taxa-infusao-glicose":"Taxa de infusão de glicose",
};
const destaques=["hidratacao-manutencao","apgar","pecarn-menor-2","taxa-infusao-glicose"];
const totalEmblemas=calcular({historico:[],favoritas:[],notas:{}},[],[],0).emblemas.length;

/** Os dois banners de destaque. No Orto são Ranking e Classificações; aqui, Conquistas e Calculadoras. */
export function Banners({conquistadas}:{conquistadas?:number}){
  const emDestaque=destaques.map(id=>ferramentas.find(f=>f.id===id)).filter(f=>!!f);
  return <div className="ini-banners">
    <section className="ini-banner" aria-labelledby="ini-b-conquistas">
      <Cena lugar="ranking"/>
      <div className="ini-banner__texto">
        <p className="ini-selo ini-selo--claro"><Medal size={15} aria-hidden="true"/> Conquistas</p>
        <h2 id="ini-b-conquistas">Cada dia de estudo <em>vira emblema</em></h2>
        <p>{conquistadas!==undefined?<>Você tem <b>{conquistadas} de {totalEmblemas}</b> emblemas. </>:<><b>{totalEmblemas} emblemas</b> para conquistar, da primeira questão aos sete dias seguidos. </>}
          O ranking entre alunos está em preparo.</p>
        <a className="ini-botao-cena" href="#/conquistas">Ver conquistas <ArrowRight size={17} aria-hidden="true"/></a>
      </div>
    </section>
    <section className="ini-banner" aria-labelledby="ini-b-calculadoras">
      <Cena lugar="calculadoras"/>
      <div className="ini-banner__texto">
        <p className="ini-selo ini-selo--claro"><Calculator size={15} aria-hidden="true"/> Calculadoras</p>
        <h2 id="ini-b-calculadoras">Escores e contas <em>do plantão</em></h2>
        <p><b>{ferramentas.length} ferramentas</b> em teste. Ainda não foram revisadas pela pediatra: não usar com paciente.</p>
        <ul className="ini-banner__fichas" aria-label="Calculadoras em destaque">
          {emDestaque.map(f=><li key={f.id}><a href={"#/calculadoras/"+f.id}>{curtos[f.id]??f.nome}</a></li>)}
        </ul>
        <a className="ini-botao-cena" href="#/calculadoras">Abrir calculadoras <ArrowRight size={17} aria-hidden="true"/></a>
      </div>
    </section>
  </div>;
}

const lombadas=["Neonatologia","Infectologia","Respiratório","Crescimento e nutrição","Imunizações","Emergência",
  "Adolescência","Cardio","Gastro","Neuro","Hemato-onco","Endócrino","Nefro"];
/** A estante de resumos: cada lombada é um resumo publicado, na cor da área. */
export function Estante(){
  const [resumos,definir]=useState<ResumoBiblioteca[]|null>(null);
  const [falhou,falhar]=useState(false);
  const [foco,focar]=useState<ResumoBiblioteca|null>(null);
  useEffect(()=>{let ativo=true;biblioteca().then(l=>{if(ativo)definir(l)},()=>{if(ativo)falhar(true)});return ()=>{ativo=false}},[]);
  const areas=useMemo(()=>[...new Set((resumos??[]).map(r=>r.area))].sort((a,b)=>a.localeCompare(b,"pt-BR")),[resumos]);
  const salvo=ler<{id:string;titulo:string}|null>("ped:livros:ultimo",null);
  const lidosSalvos=ler<string[]>("ped:livros:lidos",[]);
  const lidos=new Set(Array.isArray(lidosSalvos)?lidosSalvos:[]);
  const lendo=resumos?.find(r=>r.id===salvo?.id)??null;
  const sugestao=lendo??resumos?.find(r=>!lidos.has(r.id))??resumos?.[0]??null;
  const feitos=resumos?.filter(r=>lidos.has(r.id)).length??0;
  return <section className="ini-estante" aria-labelledby="ini-estante-titulo">
    <div className="ini-estante__texto">
      <p className="ini-selo"><BookOpen size={15} aria-hidden="true"/> Biblioteca de resumos</p>
      <h3 id="ini-estante-titulo"><a href="#/resumos">Resumos do TEP, área por área.</a></h3>
      <p>{resumos?<><b>{resumos.length} resumos</b> em {areas.length} áreas{feitos>0?<>, {feitos} {feitos===1?"lido":"lidos"}</>:null}. </>:null}
        Prévia para estudo: os textos aguardam revisão clínica e não devem orientar atendimento.</p>
      {sugestao&&<a className="ini-ficha" href={"#/resumos/"+encodeURIComponent(sugestao.id)}>
        <span className="ini-ficha__selo">{lendo?<><Clock3 size={14} aria-hidden="true"/> Continue de onde parou</>:<><Star size={14} aria-hidden="true"/> Um resumo para começar</>}</span>
        <strong>{sugestao.titulo}</strong>
        <span>{sugestao.area} · cerca de {sugestao.minutos} min de leitura <ArrowRight size={15} aria-hidden="true"/></span>
      </a>}
      <a className="botao" href="#/resumos"><BookOpen size={17} aria-hidden="true"/> Abrir a biblioteca</a>
    </div>
    <div className="ini-estante__movel" onMouseLeave={()=>focar(null)}>
      {falhou?<p className="ini-nota">Não foi possível abrir a estante agora. <a href="#/resumos">Ir para a biblioteca</a></p>:
      <ul className="ini-lombadas" aria-label="Resumos publicados" aria-busy={!resumos}>
        {resumos?areas.flatMap(area=>resumos.filter(r=>r.area===area).map(r=>
          <li key={r.id}><a className="ini-lombada" href={"#/resumos/"+encodeURIComponent(r.id)} data-lido={lidos.has(r.id)}
            style={{"--alt":Math.min(1,.58+r.minutos/24),backgroundPosition:Math.max(0,lombadas.indexOf(area))*100/12+"% center"} as CSSProperties}
            onMouseEnter={()=>focar(r)} onFocus={()=>focar(r)} onBlur={()=>focar(null)}>
            <span className="ini-so-leitor">{r.titulo}, {r.area}, cerca de {r.minutos} minutos{lidos.has(r.id)?", lido":""}</span>
          </a></li>)):
          Array.from({length:24},(_,i)=><li key={i}><span className="ini-lombada ini-lombada--vazia" data-tom={i%6} style={{"--alt":.7+(i%4)*.08} as CSSProperties}/></li>)}
      </ul>}
      <p className="ini-placa" aria-hidden="true">{foco?<><b>{foco.titulo}</b><span>{foco.area} · cerca de {foco.minutos} min</span></>:
        <><b>Cada lombada é um resumo</b><span>A cor acompanha a área. Toque para abrir.</span></>}</p>
    </div>
  </section>;
}

/** A turma parada, num retrato: o convite para conhecer os três. */
export function QuadroTurma(){
  const {guia}=useTurma();
  return <a className="ini-turma" href="#/sobre">
    <span className="ini-turma__retratos" aria-hidden="true">{amigos.map(q=><Personagem key={q} quem={q} tamanho={112} quieto/>)}</span>
    <span className="ini-turma__texto">
      <span className="ini-selo">O projeto</span>
      <strong>Conheça a turma</strong>
      <span>Gigi, Pepê e Tatá moram aqui. Hoje a sua companhia é {nomes[guia]}: descubra os gestos de cada um e em que pé está o Ped Questões.</span>
      <b>Ver o projeto <ArrowRight size={16} aria-hidden="true"/></b>
    </span>
  </a>;
}

/** O que o TEP mais cobra, contado nas objetivas já classificadas. */
export function MaisCobrados({questoes}:{questoes:Questao[]|null}){
  const dados=useMemo(()=>questoes?temasMaisCobrados(questoes):null,[questoes]);
  const topo=dados?.lista.slice(0,6)??[];
  const maior=topo[0]?.questoes??1;
  return <section className="ini-cobrados" aria-labelledby="ini-cobrados-titulo">
    <div className="ini-cobrados__cabeca">
      <Objeto id="desempenho"/>
      <div><h3 id="ini-cobrados-titulo">O que o TEP mais cobra</h3>
        <p>{dados?<>Contagem das {dados.classificadas.toLocaleString("pt-BR")} objetivas do TEP já classificadas, em {dados.edicoes} edições.</>:"Contando as questões classificadas…"}</p></div>
    </div>
    <ol aria-busy={!dados}>
      {dados?topo.map((t,i)=><li key={t.nome}>
        <span className="ini-cobrados__posicao" aria-hidden="true">{i+1}</span>
        <span className="ini-cobrados__nome">{t.nome}</span>
        <span className="ini-cobrados__conta">{t.questoes} questões · {t.edicoes} edições</span>
        <span className="ini-barra" aria-hidden="true"><span style={{width:Math.round(t.questoes/maior*100)+"%"}}/></span>
      </li>):Array.from({length:6},(_,i)=><li key={i} className="ini-cobrados__vazio" aria-hidden="true"/>)}
    </ol>
    <a className="link-casa" href="#/temas"><TrendingUp size={17} aria-hidden="true"/> Ver os temas que mais caem</a>
  </section>;
}

/** O convite do cronograma, com a estufa ao fundo. */
export function CartaoCronograma(){
  const passos=[
    ["Você diz a data e o seu tempo","A data do TEP, os minutos de cada dia e os dias de folga."],
    ["Ele monta o caminho","Questões novas distribuídas por tema, com as revisões no dia em que vencem."],
    ["E se ajusta sozinho","Respondeu a mais ou a menos, o plano refaz a conta. Você pode reservar a reta final só para rever."],
  ];
  return <section className="ini-crono" aria-labelledby="ini-crono-titulo">
    <Cena lugar="cronograma"/>
    <div className="ini-crono__texto">
      <p className="ini-selo ini-selo--claro"><CalendarDays size={15} aria-hidden="true"/> Cronograma</p>
      <h3 id="ini-crono-titulo">Um plano que cabe no seu dia</h3>
      <p>Você não precisa decidir o que estudar a cada manhã. O cronograma mostra a lista de hoje e a semana inteira, um pouco por dia.</p>
      <a className="ini-botao-cena" href="#/cronograma">Montar meu cronograma <ArrowRight size={17} aria-hidden="true"/></a>
    </div>
    <ol className="ini-crono__passos">
      {passos.map(([titulo,texto],i)=><li key={titulo}><b aria-hidden="true">{i+1}</b><span><strong>{titulo}</strong>{texto}</span></li>)}
    </ol>
  </section>;
}

const RITMOS=[5,10,20,30];
/** A conta até a prova: ritmo por dia vezes os dias até a data que a pessoa informar. Nenhuma data é presumida. */
export function AteAProva({provas}:{provas:Prova[]|null}){
  const hoje=chaveDoDia();
  const [ritmo,escolher]=useState(10);
  const [data,definir]=useState(()=>{const salva=lerPlano().dataProva;return salva>hoje?salva:""});
  const dias=data?Math.round((Date.parse(data)-Date.parse(hoje))/86400000):null;
  const banco=provas?.filter(p=>p.tipo==="objetiva"&&p.id.startsWith("tep-")&&p.ano<=2019).reduce((s,p)=>s+p.corrigidas,0)??null;
  const total=dias!==null&&dias>0?dias*ritmo:null;
  const voltas=banco?Math.ceil(banco/ritmo):null;
  return <section className="ini-conta" aria-labelledby="ini-conta-titulo">
    <div className="ini-conta__texto">
      <p className="ini-selo">Seu tempo rende mais aqui</p>
      <h3 id="ini-conta-titulo">Um pouco por dia, <em>até o dia da prova.</em></h3>
      <p>No celular, no intervalo do plantão. No computador, em casa. O histórico fica neste navegador, e você pode guardar uma cópia na página de desempenho.</p>
    </div>
    <div className="ini-conta__quadro">
      <fieldset>
        <legend>Quantas questões por dia?</legend>
        <div className="ini-conta__ritmos">{RITMOS.map(n=>
          <button key={n} type="button" aria-pressed={ritmo===n} onClick={()=>escolher(n)}><b>{n}/dia</b><small>cerca de {Math.ceil(n*duracao)} min</small></button>)}</div>
      </fieldset>
      <label className="ini-conta__data">Data da sua prova
        <input type="date" min={somarDias(hoje,1)} max={somarDias(hoje,730)} value={data} onChange={e=>definir(e.target.validity.valid?e.target.value:"")}/></label>
      <p className="ini-conta__resultado" role="status">
        {total!==null?<><strong>{total.toLocaleString("pt-BR")}</strong> <span>questões em {dias} {dias===1?"dia":"dias"}, nesse ritmo.</span></>:
          <span>Escolha a data da sua prova para ver a conta.</span>}
      </p>
      {banco&&voltas?<p className="ini-nota">O banco do cronograma tem {banco.toLocaleString("pt-BR")} objetivas do TEP com gabarito da banca: a {ritmo} por dia, dá para passar por todas em {voltas} dias.</p>:null}
      <a className="botao principal" href="#/cronograma">Montar meu cronograma <ArrowRight size={18} aria-hidden="true"/></a>
    </div>
  </section>;
}

import { useCallback, useEffect, useState } from "react";
import { cortesPa, percentilEstatura, percentisPa, referenciaPa, referenciaPorPercentil } from "../../nucleo/pressao";
import { numero } from "../../nucleo/tipos";
import { normalCdf } from "../../terceiros/pedi-growth/src/calculator";
import { BarraPaciente, CampoNumero, Regua, type Dados } from "./Base";
import { Grafico } from "./Grafico";
import { avaliar, dias, idade, ler, linhasOms, maximo, mediaPa, nomes, par, rotuloIdade, unidade, vazio, type Medida, type Tipo } from "./modelo";
import { Etapas, Mostrador, ReguaParede, Selo, Viagem } from "./Instrumentos";
import "./interativas.css";

type Sessao=Dados & {historico:Medida[]; pares:typeof par[]; edicao?:number};
const inicial:Sessao={sexo:"",medida:vazio,historico:[],pares:[par]};
let memoria=inicial;
type Painel=Sessao & {mudar:(v:Partial<Sessao>)=>void};

export function Interativas({id,visitante}:{id:string;visitante:boolean}) {
  const [versao,reiniciar]=useState(0);
  const [dados,definir]=useState(visitante?inicial:memoria);
  useEffect(()=>{if(visitante) memoria=inicial},[visitante]);
  function mudar(v:Partial<Sessao>) {
    if (visitante) return;
    memoria={...dados,...v};
    definir(memoria);
  }
  return <div className="ci">
    {!visitante&&<Etapas itens={[["Dados",".ci-barra"],id==="pressao"?["Medidas",".ci-grade section"]:["Indicador",".ci-abas"],["Resultado",".ci-resultado"],["Gráfico",".ci-grafico, .ci-sem-grafico"]]}/>}
    <BarraPaciente {...dados} alterar={mudar} limpar={()=>{memoria=inicial;definir(inicial);reiniciar(versao+1)}}/>
    {id==="pressao"?<Pressao key={versao} {...dados} mudar={mudar}/>:<Curvas key={versao} {...dados} mudar={mudar} inicio={id==="curvas"?"peso":id.split("-")[0] as Tipo}/>}
  </div>;
}

const escores=[-3,-2,-1,0,1,2,3];
function Curvas({sexo,medida,historico,edicao,mudar,inicio}:Painel & {inicio:Tipo}) {
  const [tipo,trocar]=useState(inicio);
  const [percentil,alternar]=useState(false);
  const meses=idade(medida), prop=tipo==="proporcional", deitado=!(dias(meses)>=731);
  const referencias=useCallback((x:number)=>linhasOms(tipo,sexo||"feminino",x,deitado,escores),[tipo,sexo,deitado]);
  const avaliarMedida=(m:Medida)=>avaliar(m,tipo,sexo||"feminino");
  const r=avaliarMedida(medida);
  const salvos=historico.map((m,i)=>({m,i,r:avaliarMedida(m)})).sort((a,b)=>idade(a.m)-idade(b.m));
  const pontos=salvos.flatMap(({m,i,r})=>i===edicao||r.z===undefined||(prop&&deitado!==(dias(idade(m))<731))?[]:[{x:r.x,y:r.y}]);
  if (r.z!==undefined) pontos.push({x:r.x,y:r.y});
  const titulo=prop?(deitado?"Peso por comprimento":"Peso por estatura"):nomes[tipo]+" por idade";
  const campo=tipo==="pc"?"pc":"imc";
  const valido=sexo&&r.z!==undefined;
  function guardar() {
    const lista=historico.slice();
    lista[edicao??lista.length]=medida;
    mudar({historico:lista,edicao:edicao??lista.length-1});
  }
  const atual=salvos.findIndex(s=>s.i===edicao);
  const semEdicao=historico[edicao??-1]===medida||medida===vazio;
  function arrastar(y:number) {
    const chave=prop?"peso":tipo;
    mudar({medida:{...medida,[chave]:String(y).replace(".",","),...(["peso","estatura"].includes(chave)?{imc:""}:{})}});
  }
  let anterior:number|undefined;
  return <>
    <div className="ci-linha ci-abas">{(Object.keys(nomes) as Tipo[]).map(k=>
      <button key={k} aria-pressed={tipo===k} onClick={()=>trocar(k)}>{nomes[k]}</button>)}</div>
    <div className="ci-grade">
      <div className="ci-coluna">
      <section className="ci-painel">
        <h2>{titulo}</h2>
        <ReguaParede valor={valido?r.y:undefined} unidade={unidade(tipo)}/>
        {(tipo==="pc"||tipo==="imc")&&<>
          <CampoNumero nome={tipo==="pc"?"Perímetro (cm)":"IMC manual (kg/m²)"} valor={medida[campo]} passo={0.1}
            mudar={v=>mudar({medida:{...medida,[campo]:v}})}/>
          {tipo==="imc"&&<small>Deixe vazio para usar peso e estatura. Alterar um dos dois apaga o IMC manual.</small>}
        </>}
        <div className="ci-resultado" role="status">
          {!sexo?"Escolha o sexo para começar.":r.z===undefined?r.erro:<>
            <strong>{numero(r.y)} {unidade(tipo)} · {rotuloIdade(meses)}</strong>
            <div className="ci-indices"><span>Escore Z<b>{r.z.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})}</b></span>
              <span>Percentil<b>{numero(r.p,1)}</b></span></div>
            <strong>{r.classe}</strong>
            {r.avisos.map(v=><p key={v}>{v}</p>)}
          </>}
        </div>
        <Selo id="peso-para-idade"/>
        <small>OMS · {prop||tipo==="pc"?"Padrão de crescimento infantil":"Padrão de 2006 e referência de 2007"}.</small>
        <div className="ci-linha">
          {edicao===undefined||historico[edicao]!==medida?
            <button className="ci-acao" disabled={!valido} onClick={guardar}>{edicao===undefined?"Adicionar medida":"Salvar edição"}</button>:<strong>Medida adicionada</strong>}
          {edicao!==undefined&&<button onClick={()=>{mudar({edicao:undefined,medida:vazio});document.querySelector(".ci")?.scrollIntoView()}}>Nova medida</button>}
        </div>
      </section>
    {salvos.length>0&&<section className="ci-painel"><h2>Medidas adicionadas</h2>
      <small>O sexo selecionado vale para toda a série. A variação compara medidas com resultado, em ordem de idade.</small>
      {salvos.map(({m,i,r})=>{
        const delta=anterior!==undefined&&r.z!==undefined?r.z-anterior:undefined;
        if (r.z!==undefined) anterior=r.z;
        return <div className="ci-linha ci-item" aria-current={edicao===i} key={i}>
          <strong>{rotuloIdade(idade(m))}</strong>
          <span>{r.z===undefined?r.erro:numero(r.y)+" "+unidade(tipo)+" · Z "+numero(r.z)}</span>
          {delta!==undefined&&<span>Variação de Z {delta>0?"+":""}{numero(delta)}</span>}
          <button onClick={()=>{mudar({medida:m,edicao:i});document.querySelector(".ci")?.scrollIntoView()}}>Editar</button>
          <button onClick={()=>mudar({historico:historico.filter((_,j)=>i!==j),edicao:edicao===undefined||edicao===i?undefined:edicao>i?edicao-1:edicao,
            medida:i===edicao?vazio:medida})}>Remover</button>
        </div>;
      })}
    </section>}
      </div>
      <section className="ci-painel ci-carta">
        <div className="ci-linha">{[false,true].map(p=><button key={String(p)} aria-pressed={percentil===p} onClick={()=>alternar(p)}>{p?"Percentis":"Escore Z"}</button>)}</div>
        {!sexo&&<small>Prévia da referência feminina. Selecione o sexo para calcular.</small>}
        {salvos.length>1&&(semEdicao?<Viagem idades={salvos.map(s=>rotuloIdade(idade(s.m)))} atual={atual}
          selecionar={n=>mudar({medida:salvos[n].m,edicao:salvos[n].i})}/>:<small>Salve a medida para reproduzir o histórico.</small>)}
        <Grafico key={tipo+(prop?deitado:"")} ajustarMedida={valido?arrastar:undefined} titulo={titulo+" · "+(sexo==="masculino"?"M":"F")} eixo={prop?"cm":"meses"} unidade={unidade(tipo)}
          min={prop?(deitado?45:65):0} max={prop?(deitado?110:120):maximo(tipo)} foco={prop?ler(medida.estatura):meses}
          pontos={sexo?pontos:[]} legendas={escores.map(z=>percentil?"P"+numero(normalCdf(z)*100,2):"Z "+z)}
          ler={referencias} exportar={!!sexo}/>
        {prop&&<small>O gráfico separa comprimento deitado e estatura em pé. Selecione uma medida para ver a curva correspondente.</small>}
      </section>
    </div>
  </>;
}

const faixas=["Normal","Elevada","Estágio 1","Estágio 2"];
const componentes=["Sistólica","Diastólica"];
function Pressao({sexo,medida,pares,mudar}:Painel) {
  const meses=idade(medida), altura=ler(medida.estatura);
  const ref=sexo&&meses>=12&&meses<=204&&Number.isFinite(altura)&&altura>0?referenciaPa(sexo,meses,altura):null;
  const r=sexo?mediaPa(sexo,medida,pares):undefined;
  const cortes=ref?cortesPa(meses,ref):[];
  const canal=ref&&sexo?percentilEstatura(sexo,meses,altura)!:50;
  const indice=cortes.reduce((n,c,i)=>r?.valores?.some((v,j)=>v>=c[j])?i+1:n,0);
  return <>
    <div className="ci-grade ci-pa">
      <section className="ci-painel"><h2>Medidas em mmHg</h2>
        {pares.map((p,i)=><div key={i}>
          <div className="ci-linha"><strong>Medida {i+1}</strong>
            {pares.length>1&&<button onClick={()=>mudar({pares:pares.filter((_,j)=>j!==i)})}>Remover</button>}</div>
          <div className="ci-par">{(["sistolica","diastolica"] as const).map((k,j)=>
            <CampoNumero key={k} nome={componentes[j]} valor={p[k]} mudar={v=>mudar({pares:pares.map((a,b)=>i===b?{...p,[k]:v}:a)})}/>)}</div>
        </div>)}
        {pares.length<3&&<button onClick={()=>mudar({pares:[...pares,par]})}>Adicionar medida</button>}
        <details><summary>Como medir a pressão</summary>
          <p>Antes de medir, mantenha a criança sentada em ambiente silencioso por 3 a 5 minutos, com as costas apoiadas e os pés descruzados no chão. Apoie o braço direito descoberto na altura do coração. Evitem conversar durante a medida.</p>
          <a href="https://doi.org/10.1542/peds.2017-1904">AAP, 2017 · Tabela 7</a>
        </details>
      </section>
      <section className="ci-painel">
        <h2>{pares.length===1?"Leitura":"Média das medidas"}</h2>
        <div className="ci-resultado" role="status">{!r?"Escolha o sexo para começar.":r.valores?<>
          <strong>{r.valores.map(v=>numero(v)).join(" / ")} mmHg · {r.resultado.interpretacao}</strong>
          {r.resultado.linhas.map(l=><div key={l.rotulo}>{l.rotulo} · {l.valor}</div>)}
          {pares.length>1&&<small>Somamos as {pares.length} leituras de cada coluna e dividimos por {pares.length}. A classificação usa as médias sem arredondar.</small>}
        </>:r.erro}</div>
        {r?.valores&&<>
          <Mostrador indice={indice} faixas={faixas} percentis={r.resultado.linhas.map(l=>String(l.valor))} leitura={r.valores.join("/")}/>
          <Regua faixas={faixas} indice={indice}/>
          <Selo id="pressao" detalhe="AAP 2017 · Tabela 3 · Estatura pelo CDC 2000"/>
        </>}
        <p>{r?.resultado?.avisos[0]||"AAP 2017 · Estatura pelo CDC 2000."}</p>
      </section>
        {ref&&<section className="ci-painel ci-limites">
          <table><caption>Limites individuais em mmHg</caption>
            <thead><tr><th>Faixa</th><th>Sistólica</th><th>Diastólica</th></tr></thead>
            <tbody>{faixas.map((f,i)=><tr key={i} aria-current={!!r?.valores&&indice===i}><th>{f}</th>
              {cortes[Math.max(0,i-1)].map((v,j)=><td key={j}>{i?"≥ ":"< "}{numero(v)}</td>)}</tr>)}</tbody>
          </table>
          {cortes[0][1]===cortes[1][1]&&<small>Como o limite diastólico se repete, ao atingi-lo já vale o estágio 1.</small>}
          <small>Vale a maior faixa atingida por qualquer coluna. Limites exibidos com até duas casas decimais.</small>
        </section>}
    </div>
    {ref&&sexo?<div className="ci-grade ci-dupla">{componentes.map((nome,i)=><section className="ci-painel" key={nome}>
      <Grafico titulo={nome+" · estatura no percentil "+numero(canal,0)} unidade="mmHg" eixo="meses" min={12} max={204} foco={meses}
        pontos={r?.valores?[{x:meses,y:r.valores[i]}]:[]} legendas={["P50","P90","P95"]}
        ler={x=>{
          const base=referenciaPorPercentil(sexo,x,canal);
          return [0.5,0.9,0.95].map(p=>percentisPa(base,p)[i]);
        }}/>
    </section>)}</div>:<p className="ci-sem-grafico">Informe sexo, idade de 12 a 204 meses e estatura para abrir os gráficos.</p>}
  </>;
}

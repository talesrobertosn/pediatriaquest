import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { numero } from "../../nucleo/tipos";

type Ponto={x:number;y:number};
type Props={
  titulo:string; eixo:string; unidade:string; min:number; max:number; foco:number;
  pontos:Ponto[]; legendas:string[]; ler:(x:number)=>number[]; exportar?:boolean; ajustarMedida?:(y:number)=>void;
};
function baixar(svg:SVGSVGElement) {
  const imagem=new Image();
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"}));
  imagem.onload=()=>{
    const tela=document.createElement("canvas");
    tela.width=imagem.width*3; tela.height=imagem.height*3;
    tela.getContext("2d")!.drawImage(imagem,0,0,tela.width,tela.height);
    URL.revokeObjectURL(url);
    const a=document.createElement("a");
    a.download="curva.png"; a.href=tela.toDataURL(); a.click();
  };
  imagem.src=url;
}

export function Grafico({titulo,eixo,unidade,min,max,foco,pontos,legendas,ler,exportar,ajustarMedida}:Props) {
  const gesto=useRef<{y:number;valor:number;escala:number}>();
  const svg=useRef<SVGSVGElement>(null);
  const [largura,ajustar]=useState(620);
  const [tabela,mostrar]=useState(false);
  const [escolha,ampliar]=useState<boolean>();
  // Com medidas na série, a curva de crescimento já abre enquadrada nelas.
  const zoom=escolha??(eixo==="meses"&&legendas.length>3&&pontos.length>0);
  const [cursor,mover]=useState<number>();
  useLayoutEffect(()=>mover(undefined),[foco]);
  useLayoutEffect(()=>{
    const obs=new ResizeObserver(([e])=>ajustar(Math.max(280,Math.floor(e.contentRect.width))));
    const elemento=svg.current!;
    obs.observe(elemento.parentElement!);
    const entrada=new IntersectionObserver(([item])=>{
      if(!item.isIntersecting) return;
      elemento.setAttribute("data-visivel","true");
      entrada.disconnect();
    });
    entrada.observe(elemento);
    return ()=>{obs.disconnect();entrada.disconnect()};
  },[]);
  const limitar=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
  const centro=Number.isFinite(foco)?limitar(foco,min,max):min;
  const passo=eixo==="cm"?0.1:1;
  const alvos=[...pontos.map(p=>p.x),...(Number.isFinite(foco)||!pontos.length?[centro]:[])];
  const menor=Math.min(...alvos), maior=Math.max(...alvos);
  const intervalo=zoom?Math.min(max-min,Math.max(eixo==="cm"?20:24,Math.ceil(maior-menor)+6)):max-min;
  const inicio=limitar(Math.round((menor+maior)/2-intervalo/2),min,max-intervalo), fim=inicio+intervalo;
  const atual=limitar(cursor??(Number.isFinite(foco)||!pontos.length?centro:maior),inicio,fim);
  const visiveis=pontos.filter(p=>p.x>=inicio&&p.x<=fim);
  // Ao arrastar na vertical, só a medida muda. Reutilize as amostras da referência.
  const posicoes=[centro,...visiveis.map(p=>p.x)].join(",");
  const linhas=useMemo(()=>{
    const amostras=new Set(Array.from({length:Math.ceil(intervalo/passo)+1},(_,i)=>Math.min(fim,inicio+i*passo)));
    for(const x of posicoes.split(",").map(Number)) if(x>inicio&&x<fim) amostras.add(x);
    return [...amostras].sort((a,b)=>a-b).map(x=>({x,ys:ler(x)})).filter(r=>r.ys.length);
  },[posicoes,inicio,fim,intervalo,passo,ler]);
  const valores=linhas.flatMap(l=>l.ys).concat(visiveis.map(p=>p.y));
  const baixo=Math.floor(Math.min(...valores)), alto=Math.ceil(Math.max(...valores));
  const X=(x:number)=>42+(largura-102)*(x-inicio)/intervalo;
  const Y=(y:number)=>265-210*(y-baixo)/(alto-baixo||1);
  const lista=(ps:Ponto[])=>ps.map(p=>X(p.x)+","+Y(p.y)).join(" ");
  const ativo=exportar&&!ajustarMedida?undefined:pontos.at(-1);
  const faixa=legendas.length===3?[0,1]:[2,4];
  const curvas=useMemo(()=>legendas.map((_,i)=>lista(linhas.map(r=>({x:r.x,y:r.ys[i]})))),
    [linhas,largura,inicio,intervalo,baixo,alto,legendas.length]);
  const banda=useMemo(()=>curvas[faixa[0]]+" "+curvas[faixa[1]].split(" ").reverse().join(" "),[curvas]);
  const cores=legendas.length===3?["#086b60","#975013","#9b3251"]:["#983253","#b25218","#447491","#086b60","#447491","#b25218","#983253"];
  const ultima=linhas.at(-1);
  const marcas:number[]=[];
  if (ultima) {
    for(let i=legendas.length-1;i>=0;i--) marcas[i]=Math.max(Y(ultima.ys[i]),(marcas[i+1]??30)+15);
    for(let i=0;i<marcas.length;i++) marcas[i]=Math.min(marcas[i],(marcas[i-1]??285)-15);
  }
  const descritor=(x:number)=>numero(x,2)+" "+eixo;
  const leitura=ler(atual).map((y,i)=>legendas[i]+" · "+numero(y,2)+" "+unidade);
  return <div className="ci-grafico">
    <svg ref={svg} width={largura} height="332" viewBox={`0 0 ${largura} 332`} fontFamily="Arial" fontSize={largura<330?11:12} fill="#3b2a3a"
      role="slider" tabIndex={0} aria-label={titulo+" em "+unidade+". Use as setas."+(ajustarMedida?" Shift e setas verticais ajustam a medida.":"")} aria-valuemin={inicio} aria-valuemax={fim}
      aria-valuenow={atual} aria-valuetext={descritor(atual)+". "+(ativo&&ajustarMedida?"Medida "+numero(ativo.y)+" "+unidade+". ":"")+leitura.join(". ")}
      onKeyDown={e=>{
        if(ajustarMedida&&ativo&&e.shiftKey&&["ArrowUp","ArrowDown"].includes(e.key)){
          e.preventDefault();
          ajustarMedida(Math.max(.1,Math.round(ativo.y*10+(e.key==="ArrowUp"?1:-1))/10));
          return;
        }
        const op:Record<string,number>={Home:inicio,End:fim,ArrowRight:atual+passo,ArrowUp:atual+passo,ArrowLeft:atual-passo,ArrowDown:atual-passo};
        if (Object.hasOwn(op,e.key)) {e.preventDefault(); mover(limitar(op[e.key],inicio,fim))}
      }}
      onPointerDown={e=>{
        if(!e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        if(ativo&&ajustarMedida&&(e.target as Element).matches(".ci-alvo")){
          gesto.current={y:e.clientY,valor:ativo.y,escala:(alto-baixo)*332/(210*e.currentTarget.getBoundingClientRect().height)};
          mover(undefined);
        }else apontar(e.clientX);
      }}
      onLostPointerCapture={()=>{gesto.current=undefined}}
      onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const g=gesto.current;
        if(g) ajustarMedida?.(Math.max(.1,Math.round((g.valor+(g.y-e.clientY)*g.escala)*10)/10));
        else apontar(e.clientX);
      }}>
      <rect width="100%" height="100%" fill="#fff" rx="14"/>
      <text x="12" y="22" fontWeight="bold" fontSize={largura<360?12:14}>{titulo} · {unidade}</text>
      {Array.from({length:5},(_,i)=>{
        const y=baixo+(alto-baixo)*i/4, x=inicio+intervalo*i/4;
        return <g key={i}>
          <path d={`M42 ${Y(y)}H${X(fim)}M${X(x)} 55V265`} stroke="#e4dfdc"/>
          <text x="37" y={Y(y)+4} textAnchor="end">{numero(y,1)}</text>
          <text x={X(x)} y="285" textAnchor="middle">{numero(x,1)}</text>
        </g>;
      })}
      <polygon points={banda} fill="#2bb3a3" opacity=".2"/>
      {ultima&&legendas.map((l,i)=><g key={l}>
        <polyline className="ci-traco" pathLength="1" points={curvas[i]} stroke={cores[i]} strokeWidth={cores[i]==="#086b60"?2.6:1.6} fill="none"/>
        <line x1={X(fim)} x2={X(fim)+10} y1={Y(ultima.ys[i])} y2={marcas[i]} stroke={cores[i]}/>
        <text x={X(fim)+12} y={marcas[i]+4} fill={cores[i]} fontWeight="bold">{l}</text>
      </g>)}
      <line x1={X(atual)} x2={X(atual)} y1="43" y2="265" stroke="#3b2a3a" strokeDasharray="3 4"/>
      <polyline points={lista(visiveis.slice().sort((a,b)=>a.x-b.x))} fill="none" stroke="#3b2a3a" strokeWidth="2.5"/>
      {visiveis.map((p,i)=><circle className={p===ativo?"ci-ponto":undefined} key={p===ativo&&!gesto.current?p.x+"-"+p.y:i} cx={X(p.x)} cy={Y(p.y)} r="5" stroke="#3b2a3a" strokeWidth="2.5" fill="#ffd24d"/>)}
      {ativo&&visiveis.includes(ativo)&&<>
        <circle className="ci-pulso" key={gesto.current?"movendo":ativo.x+"-"+ativo.y} cx={X(ativo.x)} cy={Y(ativo.y)} r="9" fill="none" stroke="#f3a720" strokeWidth="3"/>
        {ajustarMedida&&<circle className="ci-alvo" cx={X(ativo.x)} cy={Y(ativo.y)} r="23" fill="transparent"/>}
      </>}
      <text x="12" y="307">{eixo==="cm"?"Comprimento ou estatura (cm)":"Idade (meses)"} · {exportar?"OMS":"AAP 2017"}</text>
      <text x="12" y="323">Em revisão clínica. Não usar com paciente.</text>
    </svg>
    <div className="ci-chave">Faixa verde entre {legendas[faixa[0]]} e {legendas[faixa[1]]}</div>
    {ativo&&ajustarMedida&&<strong className="ci-atual">Medida · {numero(ativo.y)} {unidade}</strong>}
    <div className="ci-linha"><button aria-pressed={zoom} onClick={()=>{
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&document.documentElement.dataset.pausa!=="true"){
        svg.current?.animate([{transform:zoom?"scale(1.035)":"scale(.96)",opacity:.68},{transform:"scale(1)",opacity:1}],{duration:300,easing:"ease-out"});
      }
      ampliar(!zoom);
      mover(undefined);
    }}>{zoom?"Faixa completa":"Ampliar faixa"}</button>
      <small>Toque ou use as setas.{ajustarMedida&&" Arraste o ponto na vertical ou use Shift + ↑ ou ↓ para editar."}</small></div>
    <div className="ci-leitura"><strong>{descritor(atual)}</strong>{leitura.map((s,i)=><span key={i}>{s}</span>)}</div>
    {visiveis.length<pontos.length&&<small>Há medidas fora da ampliação.</small>}
    {exportar&&<div className="ci-linha"><button onClick={()=>window.print()}>Imprimir</button>
      <button onClick={()=>baixar(svg.current!)}>Baixar imagem</button></div>}
    <details onToggle={e=>mostrar(e.currentTarget.open)}><summary>Tabela de referência ({unidade})</summary>
      {tabela&&<div className="ci-rolar" tabIndex={0}><table><caption>{titulo}</caption>
        <thead><tr><th>{eixo}</th>{legendas.map(l=><th key={l}>{l}</th>)}</tr></thead>
        <tbody>{linhas.map(({x,ys})=><tr key={x}><th>{numero(x)}</th>{ys.map((y,j)=><td key={j}>{numero(y)}</td>)}</tr>)}</tbody>
      </table></div>}
    </details>
  </div>;

  function apontar(clientX:number) {
    const caixa=svg.current!.getBoundingClientRect();
    const px=(clientX-caixa.left)*largura/caixa.width;
    mover(limitar(inicio+Math.round((px-42)*intervalo/(largura-102)/passo)*passo,inicio,fim));
  }
}

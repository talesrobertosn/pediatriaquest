import {useMemo,useState} from "react";
import {numero,texto} from "../indicadores";
import type {Pessoa} from "../pessoas";
import {linkDaPessoa} from "../rotas";
import {repetidas} from "../dados/negocio";
import {curto,diaDe} from "../dados/tempo";
import {usarFonte,usarGravar} from "../dados/usarFonte";
import type {Negocio} from "../dados/usarNegocio";
import {usarConfirmacao} from "../ui/Confirmar";
import {Busca,Quadro,Vazio} from "../ui/kit";

/** O que alimenta o Crescimento: anotações de campanha, contas fora do público e contas repetidas. Do Orto: PulsoCrescimento e qualidade. */
export function Anotacoes(){
  const vista=usarFonte("anotacoes"),gravar=usarGravar("anotacoes"),[perguntar,pergunta]=usarConfirmacao();
  const [dia,escolher]=useState(diaDe(Date.now())),[escrito,escrever]=useState(""),[gravando,marcar]=useState(false),[recado,dizer]=useState("");
  if(vista.estado!=="pronto")return null;
  const mandar=async(a:Record<string,unknown>,certo:string)=>{marcar(true);const r=await gravar(a);marcar(false);dizer(r.certo?certo:"Não foi possível gravar. Tente de novo.");return r.certo};
  return <details className="cm-mais"><summary>Anotações de campanha <small>{vista.dados.length?numero(vista.dados.length)+(vista.dados.length===1?" anotação":" anotações"):"escreva o que aconteceu em cada dia"}</small></summary><div>
    <p className="cm-nota">Aparecem nos gráficos do dia. Coincidir com uma campanha não prova que foi ela que trouxe o resultado.</p>
    <form className="cm-form" onSubmit={async e=>{e.preventDefault();if(await mandar({acao:"salvar",dia,texto:escrito.trim()},"Anotação guardada."))escrever("")}}>
      <label className="pn-campo data">Dia<input type="date" required value={dia} min="2026-01-01" onChange={e=>escolher(e.target.value)}/></label>
      <label className="pn-campo">O que aconteceu<input required minLength={3} maxLength={200} value={escrito} onChange={e=>escrever(e.target.value)} placeholder="Ex.: post sobre o TEP no Instagram"/></label>
      <button className="pn-botao" disabled={gravando||escrito.trim().length<3}>Guardar</button></form>
    <p role="status" className="pn-certo">{recado}</p>
    <ul className="cm-contas">{vista.dados.map(a=><li key={a.id}><b>{curto(a.dia)}</b><span style={{flex:1}}>{a.texto}</span><button type="button" className="pn-botao contorno" disabled={gravando} onClick={()=>perguntar({titulo:"Apagar esta anotação?",texto:<p>{a.texto}. Só a anotação sai; os números continuam iguais.</p>,sim:"Apagar",fazer:()=>mandar({acao:"remover",anotacao:a.id},"Anotação apagada.")})}>Apagar</button></li>)}</ul>{pergunta}
  </div></details>;
}
const Conta=({p}:{p:Pessoa})=><a href={linkDaPessoa(p.id)}>{p.nome||"Nome não informado"}<small>{[p.email,p.etapa,numero(p.questoes)+" questões"].filter(Boolean).join(", ")}</small></a>;

export function ForaDoPublico({n}:{n:Negocio}){
  const gravar=usarGravar("foraPublico"),[perguntar,pergunta]=usarConfirmacao(),[busca,buscar]=useState(""),[escolhidas,escolher]=useState<Set<string>>(new Set()),[motivo,escrever]=useState(""),[recado,dizer]=useState("");
  const achadas=useMemo(()=>{const t=texto(busca).trim();return t.length<2?[]:n.publico.filter(p=>texto([p.nome,p.email,p.etapa,p.prova].join(" ")).includes(t))},[n,busca]);
  if(!n.fora)return null;
  const marcadas=n.fora,por=new Map(n.todas.map(p=>[p.id,p]));
  const mandar=async(a:Record<string,unknown>,certo:string)=>{const r=await gravar(a);dizer(r.certo?certo:"Não foi possível gravar. Tente de novo.");if(r.certo)escolher(new Set())};
  const alternar=(id:string)=>escolher(s=>{const c=new Set(s);if(!c.delete(id))c.add(id);return c});
  return <Quadro titulo="Fora do público" descricao="Conta de teste, de amigo ou de outra área. Ela continua com acesso e na receita; só sai dos números de Crescimento e dos cadastros de Metas.">
    <div className="pn-duas"><div className="pn-pilha">
      <Busca rotulo="Procurar por nome, e-mail, etapa ou prova" valor={busca} mudar={buscar}/>
      {achadas.length>0&&<ul className="cm-contas">{achadas.slice(0,40).map(p=><li key={p.id}><input type="checkbox" aria-label={"Escolher "+(p.nome||p.email||"conta sem nome")} checked={escolhidas.has(p.id)} onChange={()=>alternar(p.id)}/><Conta p={p}/></li>)}</ul>}
      {busca.trim().length>1&&!achadas.length&&<p className="cm-nota">Nenhuma conta com esse texto.</p>}{achadas.length>40&&<p className="cm-nota">Mostrando 40 de {numero(achadas.length)}. Escreva mais para achar.</p>}
      <label className="pn-campo">Motivo, só para a equipe<input value={motivo} maxLength={200} onChange={e=>escrever(e.target.value)}/></label>
      <div><button type="button" className="pn-botao" disabled={!escolhidas.size} onClick={()=>perguntar({titulo:"Tirar "+numero(escolhidas.size)+(escolhidas.size===1?" conta":" contas")+" do público?",texto:<p>A pessoa não percebe nada e continua com o mesmo acesso. Dá para desfazer.</p>,sim:"Tirar do público",
        fazer:()=>mandar({acao:"marcar",contas:[...escolhidas],motivo:motivo.trim()||null},"Contas tiradas dos números.")})}>Tirar do público{escolhidas.size?" ("+numero(escolhidas.size)+")":""}</button></div>
      <p role="status" className="pn-certo">{recado}</p>
    </div><div><h3>Já marcadas: {numero(marcadas.length)}</h3>{marcadas.length?<ul className="cm-contas">{marcadas.map(m=>{const p=por.get(m.conta);return <li key={m.conta}>{p?<Conta p={p}/>:<span style={{flex:1}}>Conta da equipe ou apagada</span>}{m.motivo&&<small>{m.motivo}</small>}<button type="button" className="pn-botao contorno" onClick={()=>void mandar({acao:"desmarcar",contas:[m.conta]},"A conta voltou aos números.")}>Voltar</button></li>})}</ul>:<Vazio titulo="Nenhuma conta marcada."/>}</div></div>{pergunta}
  </Quadro>;
}
export function Repetidas({n}:{n:Negocio}){
  const grupos=useMemo(()=>repetidas(n.todas),[n]),[limite,ver]=useState(4);
  return <Quadro titulo="Possíveis contas repetidas" descricao="Mesmo primeiro e último nome, ou o mesmo e-mail escrito de outro jeito. Nome comum pode ser de duas pessoas.">
    {grupos.length?<><div className="pn-duas">{grupos.slice(0,limite).map(g=><div key={g.motivo}><h3>{g.motivo}</h3><ul className="cm-contas">{g.contas.map(p=><li key={p.id}><Conta p={p}/></li>)}</ul></div>)}</div>{grupos.length>limite&&<button type="button" className="pn-botao contorno" onClick={()=>ver(limite+20)}>Mostrar mais ({numero(grupos.length-limite)})</button>}</>:<Vazio titulo="Nenhuma suspeita de conta repetida."/>}
  </Quadro>;
}

import {useId, useMemo, useState} from "react";
import {ListFilter, X} from "lucide-react";
import {corDaArea} from "../temas/areas";
import {normalizar} from "./motor";

export type NoArea = {nome:string; filhos:string[]};
const resto=(s:string)=>/^(outr[ao]s? |sem )/i.test(s);
const colacao=new Intl.Collator("pt-BR",{sensitivity:"base",numeric:true});
const ordenar=(nomes:string[])=>[...nomes].sort((a,b)=>Number(resto(a))-Number(resto(b))||colacao.compare(a,b));
const n=(x:number)=>x.toLocaleString("pt-BR");

/**
 * Árvore área > assunto, como o seletor do Orto Questões, sempre aberta: cada área mostra os seus assuntos
 * sem precisar abrir nada. Marcar a área quer dizer a área inteira. A seleção é a lista de caminhos "Área/Assunto".
 */
export function SeletorArvore({arvore,marcados,porArea,porAssunto,contas=true,aoMudar}:{
  arvore:NoArea[]; marcados:string[]; porArea:Map<string,number>; porAssunto:Map<string,number>; /** Mostra os números só quando há um recorte valendo: sem ele, seriam o tamanho do banco. */ contas?:boolean; aoMudar:(temas:string[])=>void;
}){
  const [busca,buscar]=useState("");
  const [soMarcados,verMarcados]=useState(false);
  const idBusca=useId();
  const conjunto=useMemo(()=>new Set(marcados),[marcados]);
  const nome=(no:NoArea,c:string)=>c.slice(no.nome.length+1);
  const ordenada=useMemo(()=>[...arvore].sort((a,b)=>Number(resto(a.nome))-Number(resto(b.nome))||colacao.compare(a.nome,b.nome))
    .map(no=>({...no,filhos:ordenar(no.filhos)})),[arvore]);
  const termo=normalizar(busca);
  const buscando=!!termo;
  const filtrada=useMemo(()=>{
    if(soMarcados&&!termo) return ordenada.map(no=>({...no,filhos:no.filhos.filter(c=>conjunto.has(c))})).filter(no=>no.filhos.length);
    if(!termo) return ordenada;
    return ordenada.map(no=>{
      if(normalizar(no.nome).includes(termo)) return no;
      const filhos=no.filhos.filter(c=>normalizar(nome(no,c)).includes(termo));
      return filhos.length?{...no,filhos}:null;
    }).filter((no):no is NoArea=>!!no);
  },[ordenada,termo,soMarcados,conjunto]);
  const inteiras=ordenada.filter(no=>no.filhos.every(c=>conjunto.has(c)));
  const soltos=ordenada.flatMap(no=>inteiras.includes(no)?[]:no.filhos.filter(c=>conjunto.has(c)).map(c=>({no,c})));
  const total=inteiras.length+soltos.length;

  function mudar(caminhos:string[],marcar:boolean){
    const novo=new Set(marcados);
    for(const c of caminhos) if(marcar) novo.add(c); else novo.delete(c);
    aoMudar([...novo]);
  }
  function destaque(texto:string){
    if(!termo) return texto;
    const i=normalizar(texto).indexOf(termo);
    if(i<0||normalizar(texto).length!==texto.length) return texto;
    return <>{texto.slice(0,i)}<mark className="seletor__achado">{texto.slice(i,i+termo.length)}</mark>{texto.slice(i+termo.length)}</>;
  }

  return <div className="seletor">
    {total>0 && <ul className="seletor__marcados" aria-label="Assuntos marcados">
      {inteiras.map(no=><li key={no.nome}>
        <button type="button" className="seletor__etiqueta" style={{"--cor":corDaArea(no.nome)} as React.CSSProperties} onClick={()=>mudar(no.filhos,false)} aria-label={"Tirar "+no.nome}>
          <i aria-hidden="true"/>{no.nome}<X size={14} aria-hidden="true"/></button>
      </li>)}
      {soltos.map(({no,c})=><li key={c}>
        <button type="button" className="seletor__etiqueta seletor__etiqueta--sub" style={{"--cor":corDaArea(no.nome)} as React.CSSProperties} onClick={()=>mudar([c],false)} aria-label={"Tirar "+nome(no,c)}>
          <i aria-hidden="true"/>{nome(no,c)}<X size={14} aria-hidden="true"/></button>
      </li>)}
    </ul>}
    <div className="seletor__filtro">
      <label className="seletor__filtro-rotulo" htmlFor={idBusca}>Achar uma área ou um assunto pelo nome</label>
      <div className="seletor__filtro-campo">
        <ListFilter size={16} aria-hidden="true"/>
        <input id={idBusca} className="tn-entrada" type="search" autoComplete="off" placeholder="Ex.: bronquiolite, icterícia, vacinas" value={busca} onChange={e=>buscar(e.target.value)}/>
        {busca && <button type="button" className="seletor__limpar-busca" onClick={()=>buscar("")} aria-label="Limpar a busca de assunto"><X size={16}/></button>}
      </div>
      {total>0 && !buscando && <button type="button" className="seletor__so-marcados" aria-pressed={soMarcados} onClick={()=>verMarcados(v=>!v)}>
        {soMarcados?"Ver todos os assuntos":total===1?"Ver só o marcado":"Ver só os "+total+" marcados"}</button>}
    </div>

    <div className="seletor__grade" role="group" aria-label="Áreas e assuntos" tabIndex={0}>
      {!filtrada.length && <p className="tn-nota">{soMarcados&&!buscando?"Nenhum assunto marcado.":"Nenhum assunto com esse nome. Apague a busca para ver a lista inteira."}</p>}
      {filtrada.map(no=>{
        const todos=arvore.find(a=>a.nome===no.nome)?.filhos??no.filhos;
        const aqui=todos.filter(c=>conjunto.has(c)).length;
        const marcado=aqui===todos.length, parcial=!marcado&&aqui>0;
        const q=porArea.get(no.nome)??0;
        return <section key={no.nome} className={"tema-cartao"+(marcado?" tema-cartao--marcado":"")+(parcial?" tema-cartao--parcial":"")}
          style={{"--cor":corDaArea(no.nome)} as React.CSSProperties} aria-label={no.nome}>
          <label className="tema-cartao__principal">
            <input type="checkbox" checked={marcado} ref={el=>{if(el) el.indeterminate=parcial}} onChange={()=>mudar(todos,!marcado)}/>
            <span className="tema-cartao__nome">{destaque(no.nome)}</span>
            <span className="tema-cartao__estado">{marcado?"Área inteira":parcial?aqui+" de "+todos.length+" assuntos":!contas&&q?todos.length+(todos.length===1?" assunto":" assuntos"):""}{(contas||!q)&&<>{marcado||parcial?" · ":""}{n(q)} {q===1?"questão":"questões"}</>}</span>
          </label>
          <ul className="subtemas-lista">
            {no.filhos.map(c=>{
              const ativo=conjunto.has(c), q=porAssunto.get(c)??0, vazio=q===0&&!ativo;
              return <li key={c} className={"subtemas-lista__item"+(ativo?" subtemas-lista__item--ativo":"")+(q===0?" subtemas-lista__item--vazio":"")}>
                <label title={vazio?"Sem questões com os filtros de agora":undefined}>
                  <input type="checkbox" checked={ativo} disabled={vazio} onChange={()=>mudar([c],!ativo)}/>
                  <span className="subtemas-lista__nome">{destaque(nome(no,c))}</span>
                  <span className="subtemas-lista__qtd">{vazio?<><span className="so-leitor">sem questões agora</span><span aria-hidden="true">0</span></>:contas?n(q):null}</span>
                </label>
              </li>;
            })}
          </ul>
        </section>;
      })}
    </div>
    <div className="seletor__rodape">
      <span className="tn-nota">{total===0?"Sem marcar nenhum, a sessão usa todos os assuntos.":total+(total>1?" selecionados":" selecionado")}</span>
      <button type="button" className="tn-fantasma" onClick={()=>{aoMudar([]);verMarcados(false)}} disabled={!marcados.length}>Limpar assuntos</button>
    </div>
  </div>;
}

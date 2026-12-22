import { useId, useState } from "react";
import { entreDatas, idade, ler, rotuloIdade, type Medida, type Sexo } from "./modelo";

type Campo = {
  nome:string; valor:string; mudar:(v:string)=>void; passo?:number;
  faixa?:[number,number]; deslizar?:boolean;
};
export function CampoNumero({nome,valor,mudar,passo=1,faixa,deslizar}:Campo) {
  const id=useId(), n=ler(valor);
  const ajustar=(delta:number)=>mudar(String(Math.max(0,Math.round(((n||0)+delta)*1000)/1000)).replace(".",","));
  const aviso=valor && (!Number.isFinite(n) || (faixa && (n<faixa[0]||n>faixa[1])));
  return <div className="ci-campo">
    <label htmlFor={id}>{nome}</label>
    <div>
      <button aria-label={"Diminuir "+nome} onClick={()=>ajustar(-passo)}>−</button>
      <input id={id} autoComplete="off" inputMode="decimal" value={valor} aria-describedby={aviso?id+"-aviso":undefined}
        onChange={e=>mudar(e.target.value.trim())}/>
      <button aria-label={"Aumentar "+nome} onClick={()=>ajustar(passo)}>+</button>
    </div>
    {deslizar&&faixa&&<input type="range" aria-label={"Ajustar "+nome} min={faixa[0]} max={faixa[1]} step={passo}
      value={Number.isFinite(n)?n:faixa[0]} onChange={e=>mudar(e.target.value.replace(".",","))}/>}
    {aviso&&<small id={id+"-aviso"}>{Number.isFinite(n)?"Confira o valor e a unidade.":"Use números e vírgula ou ponto."}</small>}
  </div>;
}

export type Dados = {sexo:Sexo|""; medida:Medida};
type Barra = Dados & {clinica?:boolean;dias?:string;alterarDias?:(v:string)=>void;alterar:(d:Partial<Dados>)=>void; limpar:()=>void};
export function BarraPaciente({sexo,medida,alterar,limpar,clinica,dias,alterarDias}:Barra) {
  const [datas,abrir]=useState(false);
  const [recolhida,recolher]=useState(false);
  const [aviso,avisar]=useState("");
  const meses=idade(medida);
  const campo=(k:keyof Medida,nome:string,faixa:[number,number],passo=1)=>
    <CampoNumero {...{nome,faixa,passo}} valor={medida[k]} mudar={v=>alterar({medida:{...medida,[k]:v,
      ...((k==="peso"||k==="estatura")?{imc:""}:{})}})}/>;
  return <section className="ci-barra" aria-label={clinica?"Dados para a conta":"Dados da criança"}>
    <div className="ci-linha ci-topo">
      <button className="ci-recolher" aria-expanded={!recolhida} onClick={()=>recolher(!recolhida)}>{recolhida?"Editar dados":"Recolher dados"}</button>
      <button className="ci-editar" onClick={e=>e.currentTarget.closest(".ci")?.scrollIntoView()}>Editar dados</button>
      <span>{dias?dias+" dias":Number.isFinite(meses)?rotuloIdade(meses):"Só nesta aba"}</span>
      <button onClick={()=>{abrir(false);avisar("");recolher(false);limpar()}}>Limpar tudo</button>
    </div>
    <div className="ci-form" data-recolhida={recolhida}>
      <div className="ci-dados">
        {!clinica&&<div><label>Sexo<select autoComplete="off" value={sexo} onChange={e=>alterar({sexo:e.target.value as Sexo})}>
          <option value="" disabled>Escolha</option><option value="feminino">Feminino</option><option value="masculino">Masculino</option>
        </select></label></div>}
        {campo("anos","Anos",[0,clinica?120:19])}{campo("meses","Meses",[0,clinica?1440:228])}
        {clinica&&alterarDias&&<CampoNumero nome="Ou dias de vida" valor={dias??""} mudar={alterarDias} faixa={[0,365]}/>}
        {campo("peso","Peso (kg)",[0.3,clinica?300:150],0.1)}{!clinica&&campo("estatura","Estatura (cm)",[25,210],0.1)}
      </div>
      {!clinica&&<div className="ci-linha"><button aria-expanded={datas} onClick={()=>{abrir(!datas);avisar("")}}>{datas?"Cancelar":"Usar datas"}</button>
        <small>{meses<24?"Informe o comprimento deitado.":"Anos e meses ou só meses."}</small></div>}
      {datas&&<form autoComplete="off" className="ci-linha" onSubmit={e=>{
        e.preventDefault();
        const f=new FormData(e.currentTarget);
        const total=entreDatas(String(f.get("inicio")),String(f.get("fim")));
        if (!(total>=0)) return avisar("Confira a ordem das datas.");
        const anos=Math.floor(total/12);
        alterar({medida:{...medida,anos:String(anos),meses:String(+(total%12).toFixed(6)).replace(".",",")}});
        e.currentTarget.reset();abrir(false);avisar("");
      }}>
        <label>Nascimento<input type="date" name="inicio" required/></label>
        <label>Data da medida<input type="date" name="fim" required/></label>
        <button className="ci-acao">Calcular e descartar datas</button>
        <small role="status">{aviso||"Idade em dias dividida por 30,4375."}</small>
      </form>}
    </div>
  </section>;
}

export function Regua({faixas,indice}:{faixas:string[];indice:number}) {
  return <div className="ci-regua">
    <div aria-hidden="true">{faixas.map((f,i)=><i key={f} data-acesa={i===indice}/>)}<b style={{transform:"translateX("+100*indice+"%)"}}/></div>
    <strong>{faixas[indice]}</strong>
  </div>;
}

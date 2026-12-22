import {lazy,Suspense,useState} from "react";
import {ImagePlus,Pencil} from "lucide-react";
import type {Questao} from "../../treino/tipos";
import {usarAdministrador} from "./administrador";

// Só baixa quando um administrador abre: quem estuda não carrega o editor.
const ImagemNaSessao=lazy(()=>import("./ImagemNaSessao"));
export const linkDoEditor=(id:string)=>"#/admin/questoes/"+encodeURIComponent(id);

/** No pé da questão corrigida, só para administrador. */
export function AtalhosAdmin({q}:{q:Questao}){
  const admin=usarAdministrador();
  const [imagem,abrir]=useState(false);
  if(!admin) return null;
  return <div className="ped-linha ped-atalhos-admin" role="group" aria-label="Administração da questão">
    <button type="button" onClick={()=>abrir(true)}><ImagePlus aria-hidden="true"/>Adicionar imagem</button>
    <a href={linkDoEditor(q.id)} target="_blank" rel="noopener"><Pencil aria-hidden="true"/>Editar questão</a>
    <small>{q.id}</small>
    {imagem&&<Suspense fallback={null}><ImagemNaSessao q={q} fechar={()=>abrir(false)}/></Suspense>}
  </div>;
}

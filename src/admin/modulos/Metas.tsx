import {lazy,Suspense} from "react";
import type {Parte} from "../rotas";
import {Cabeca,Carregando} from "../ui/kit";

const Corpo=lazy(()=>import("./MetasCorpo"));
export const Metas=({parte}:{parte:Parte})=><><Cabeca parte={parte} pergunta="Onde estamos, quanto falta e para onde vamos?"/><Suspense fallback={<Carregando linhas={8}/>}><Corpo/></Suspense></>;

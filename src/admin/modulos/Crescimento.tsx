import {lazy,Suspense} from "react";
import type {Parte} from "../rotas";
import {Cabeca,Carregando} from "../ui/kit";

const Corpo=lazy(()=>import("./CrescimentoCorpo"));
export const Crescimento=({parte}:{parte:Parte})=><><Cabeca parte={parte} pergunta="Quem chega, quem assina e quem continua estudando?"/><Suspense fallback={<Carregando linhas={8}/>}><Corpo/></Suspense></>;

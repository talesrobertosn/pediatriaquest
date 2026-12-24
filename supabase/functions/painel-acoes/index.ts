import {painel} from "../_shared/painel-acoes.ts"
Deno.serve(req=>painel(req,{env:k=>Deno.env.get(k)?.trim()??"",http:fetch}))

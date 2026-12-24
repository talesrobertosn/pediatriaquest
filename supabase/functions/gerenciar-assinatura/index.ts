import {gerenciar} from "../_shared/pagamentos.ts"
Deno.serve(req=>gerenciar(req,{env:k=>Deno.env.get(k)?.trim()??"",http:fetch}))

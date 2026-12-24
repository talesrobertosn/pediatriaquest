import {checkout} from "../_shared/pagamentos.ts"
Deno.serve(req=>checkout(req,"cartao",{env:k=>Deno.env.get(k)?.trim()??"",http:fetch}))

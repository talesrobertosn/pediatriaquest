import {checkout} from "../_shared/pagamentos.ts"
Deno.serve(req=>checkout(req,"pix",{env:k=>Deno.env.get(k)?.trim()??"",http:fetch}))

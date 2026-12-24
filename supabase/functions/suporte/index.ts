import {suporte} from "../_shared/suporte.ts"
Deno.serve(req=>suporte(req,{env:k=>Deno.env.get(k)?.trim()??"",http:fetch}))

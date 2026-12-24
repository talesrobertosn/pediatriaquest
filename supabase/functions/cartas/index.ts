import {central} from "../_shared/central.ts"
Deno.serve(req=>central(req,{env:k=>Deno.env.get(k)?.trim()??"",http:fetch}))

import {notificar} from "../_shared/pagamentos.ts"
import { receber } from "../_shared/mercado-pago.ts"

const env = (nome: string) => Deno.env.get(nome)?.trim() ?? ""
Deno.serve(async (req: Request) => {
  if(env("PED_MP_AMBIENTE")==="producao")return notificar(req,{env,http:fetch})
  const base = env("SUPABASE_URL")
  const chave = env("SUPABASE_SERVICE_ROLE_KEY")
  if (env("PED_MP_AMBIENTE") !== "teste" || !base || !chave) return new Response(null,{status:503})
  return receber(req,{
    segredo:env("MERCADO_PAGO_WEBHOOK_SECRET"),
    token:env("MERCADO_PAGO_ACCESS_TOKEN"),
    vendedor:env("PED_MP_VENDEDOR_TESTE"),
    async salvar(r) {
      const res=await fetch(base+"/rest/v1/ped_eventos_mp_teste?on_conflict=tipo,evento",{
        method:"POST",
        headers:{apikey:chave,Authorization:"Bearer "+chave,"Content-Type":"application/json",Prefer:"resolution=ignore-duplicates,return=minimal"},
        body:JSON.stringify(r), signal:AbortSignal.timeout(4000), redirect:"error",
      })
      if(!res.ok) throw Error("registro")
    },
  })
})

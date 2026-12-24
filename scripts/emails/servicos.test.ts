import {createHmac} from "node:crypto"
import {expect,it} from "vitest"
import {receber,type Registro} from "../../supabase/functions/_shared/mercado-pago.ts"
import {testarResend} from "../../supabase/functions/_shared/resend-ped.ts"
import {PRECOS,precoMensal} from "../../supabase/functions/_shared/precos.ts"

it("cobra o dobro do preço regular do Orto em cada período",()=>{
  expect(Object.values(PRECOS).map(p=>p.centavos)).toEqual([3990,20940,35880].map(n=>2*n))
  expect([precoMensal("mensal"),precoMensal("semestral"),precoMensal("anual")]).toEqual([7980,6980,5980])
})

const segredo="segredo-ficticio"
function pedido(tipo="payment",id="ABC",assinatura=true,live=false) {
  const ts="1742505638683"
  const v1=createHmac("sha256",assinatura?segredo:"errado").update("id:abc;request-id:r1;ts:"+ts+";").digest("hex")
  return new Request("https://example.invalid/?data.id=ABC",{method:"POST",
    headers:{"x-request-id":"r1","x-signature":"ts="+ts+",v1="+v1},
    body:JSON.stringify({type:tipo,id:123,data:{id},live_mode:live,status:"approved"})})
}
const base={id:"ABC",status:"approved",currency_id:"BRL",live_mode:false,transaction_amount:79.8,collector_id:77}
function op(obj:Record<string,unknown>={}) {
  const salvos:Registro[]=[],url:string[]=[]
  return {segredo,token:"TEST-simulado",vendedor:"77",salvos,url,
    consultar:async (u:RequestInfo|URL)=>{url.push(String(u));return Response.json({...base,...obj})},
    salvar:async (e:Registro)=>{salvos.push(e)}}
}
it("recusa origem, corpo, tipo e ambiente inválidos antes de consultar",async()=>{
  const o=op()
  expect((await receber(pedido("payment","ABC",false),o)).status).toBe(401)
  for(const p of [pedido("payment","XYZ"),pedido("x"),pedido("payment","ABC",true,true)])
    expect((await receber(p,o)).status).toBe(400)
  expect((await receber(pedido(),{...o,token:""})).status).toBe(503)
  expect(o.url).toHaveLength(0)
})
it("confirma status, vendedor e valor na API, sem aceitar preços do Orto",async()=>{
  for(const [campo,valor] of [["collector_id",12],["live_mode",true],["id","outro"]] as const){
    const o=op({[campo]:valor})
    expect((await receber(pedido(),o)).status).toBeGreaterThanOrEqual(400)
    expect(o.salvos).toHaveLength(0)
  }
  for(const [valor,plano] of [[79.8,"mensal"],[418.8,"semestral"],[717.6,"anual"],[39.9,null],[79.801,null]]){
    const o=op({transaction_amount:valor,status:"refunded"})
    expect((await receber(pedido(),o)).status).toBe(200)
    expect(o.salvos[0]).toMatchObject({status:"refunded",plano})
  }
  const o=op({currency_id:"USD"})
  await receber(pedido(),o)
  expect(o.salvos[0].plano).toBeNull()
})
it("distingue recorrência, fatura e pagamento e pede nova tentativa se a gravação falhar",async()=>{
  const a=op({auto_recurring:{frequency_type:"months",frequency:6,transaction_amount:418.8,currency_id:"BRL"}})
  await receber(pedido("subscription_preapproval"),a)
  expect(a.salvos[0]).toMatchObject({plano:"semestral",pagamento:null})
  const b=op()
  b.consultar=async u=>String(u).includes("/authorized_payments/")?Response.json({id:"ABC",payment:{id:987}}):Response.json({...base,id:987})
  await receber(pedido("subscription_authorized_payment"),b)
  expect(b.salvos[0]).toMatchObject({pagamento:"987",plano:"mensal"})
  expect((await receber(pedido(),{...op(),salvar:async()=>{throw Error()}})).status).toBe(503)
})
it("Resend só simula, com chave de idempotência e sem identificar um aluno",async()=>{
  const ensaio={tipo:"reembolso",plano:"anual",nome:"Fulano"} as const
  expect(await testarResend(ensaio,"evento01","teste",async(u,o)=>{
    expect(u).toBe("https://api.resend.com/emails")
    expect(new Headers(o?.headers).get("idempotency-key")).toBe("ped-teste/reembolso/evento01")
    expect(JSON.parse(String(o?.body)).to).toEqual(["delivered@resend.dev"])
    expect(o?.body).not.toContain("Fulano")
    return Response.json({id:"ok"})
  })).toBe("ok")
  await expect(testarResend(ensaio,"evento01","teste",async()=>new Response(null,{status:429}))).rejects.toThrow("resend_http_429")
})

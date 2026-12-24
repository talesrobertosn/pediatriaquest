import { PRECOS, type IdPlano } from "./precos.ts"

const rotas = {
  payment: "v1/payments",
  subscription_preapproval: "preapproval",
  subscription_authorized_payment: "authorized_payments",
} as const
type Tipo = keyof typeof rotas
type Dados = Record<string, unknown>
export type Registro = {
  evento: string; tipo: Tipo; recurso: string; pagamento: string | null
  status: string; centavos: number | null; plano: IdPlano | null
}
type Opcoes = {
  segredo: string; token: string; vendedor: string
  salvar: (r: Registro) => Promise<void>
  consultar?: typeof fetch
}

const texto = new TextEncoder()
function identificador(x: unknown): string {
  if (typeof x === "number" && Number.isSafeInteger(x) && x > 0) return String(x)
  return typeof x === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(x) ? x : ""
}
function normalizar(id: string) {
  return /^[a-z0-9]+$/i.test(id) ? id.toLowerCase() : id
}
export async function autentico(req: Request, id: string, segredo: string) {
  const requestId = identificador(req.headers.get("x-request-id"))
  const campos = (req.headers.get("x-signature") || "").split(",").map(x => x.trim())
  const ts = campos.filter(c => c.startsWith("ts="))
  const v1 = campos.filter(c => c.startsWith("v1="))
  if (!requestId || ts.length !== 1 || v1.length !== 1) return false
  const instante = ts[0].slice(3), assinatura = v1[0].slice(3)
  if (!/^(?:\d{10}|\d{13})$/.test(instante) || !/^[a-f0-9]{64}$/i.test(assinatura)) return false
  const manifesto = "id:" + normalizar(id) + ";request-id:" + requestId + ";ts:" + instante + ";"
  const chave = await crypto.subtle.importKey("raw", texto.encode(segredo), {name:"HMAC", hash:"SHA-256"}, false, ["verify"])
  const bytes = Uint8Array.from(assinatura.match(/../g)!, x => parseInt(x,16))
  return crypto.subtle.verify("HMAC", chave, bytes, texto.encode(manifesto))
}
function centavos(valor: unknown) {
  if (typeof valor !== "number" || valor <= 0) return null
  const n = Math.round(valor * 100)
  return Number.isSafeInteger(n) && n / 100 === valor ? n : null
}
const resposta = (status:number) => new Response(null, {status})

// Somente homologação. Dados do corpo não autorizam acesso, e o estado vem do provedor.
export async function receber(req: Request, op: Opcoes): Promise<Response> {
  if (req.method !== "POST") return resposta(405)
  if (!op.segredo || !op.token.startsWith("TEST-") || !/^\d+$/.test(op.vendedor)) return resposta(503)
  const ids = new URL(req.url).searchParams.getAll("data.id")
  const id = identificador(ids[0])
  if (ids.length !== 1 || !id || !await autentico(req,id,op.segredo)) return resposta(401)
  const body = await req.json().catch(()=>null)
  if (!body || body.live_mode !== false || normalizar(identificador(body.data?.id)) !== normalizar(id)) return resposta(400)
  if (typeof body.type !== "string" || !Object.hasOwn(rotas,body.type)) return resposta(400)
  const tipo = body.type as Tipo
  const evento = identificador(body.id)
  if (!evento) return resposta(400)
  async function obter(t: Tipo, recurso: string): Promise<Dados> {
    const res = await (op.consultar ?? fetch)("https://api.mercadopago.com/"+rotas[t]+"/"+recurso, {
      headers: {Authorization:"Bearer "+op.token}, redirect:"error", signal:AbortSignal.timeout(5000),
    })
    if (!res.ok) throw Error("consulta")
    const obj = await res.json()
    if (normalizar(identificador(obj?.id)) !== normalizar(recurso) || obj.live_mode === true) throw Error("recurso")
    return obj
  }
  try {
    let obj = await obter(tipo,id)
    let pagamento = tipo==="payment" ? id : null
    if (tipo==="subscription_authorized_payment") {
      pagamento = identificador((obj.payment as Dados)?.id)
      if (!pagamento) return resposta(503)
      obj = await obter("payment",pagamento)
    }
    const assinatura = tipo==="subscription_preapproval"
    if (identificador(obj.collector_id)!==op.vendedor || (!assinatura && obj.live_mode!==false)) return resposta(403)
    const valor = assinatura ? obj.auto_recurring as Dados : obj
    const total = centavos(valor?.transaction_amount)
    const status = identificador(obj.status)
    if (!status || !valor) return resposta(502)
    const plano = (Object.keys(PRECOS) as IdPlano[]).find(p=>
      valor.currency_id==="BRL" && total===PRECOS[p].centavos &&
      (!assinatura || (valor.frequency_type==="months" && valor.frequency===PRECOS[p].meses))) ?? null
    await op.salvar({evento,tipo,recurso:id,pagamento,status,centavos:total,plano})
    return resposta(200)
  } catch {
    return resposta(503)
  }
}

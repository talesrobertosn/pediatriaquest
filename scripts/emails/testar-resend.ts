import { testarResend } from "../../supabase/functions/_shared/resend-ped.ts"

const id=process.argv[2]
if (!id || !process.env.RESEND_API_KEY) throw Error("Informe o ID do ensaio e configure RESEND_API_KEY no ambiente de teste")
await testarResend({tipo:"compra",plano:"mensal",meio:"pix",fimEm:"2030-01-31"},id,process.env.RESEND_API_KEY)
console.log("Resend aceitou a mensagem de simulação.")

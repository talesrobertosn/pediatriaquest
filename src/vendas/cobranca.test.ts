import {readFileSync} from "node:fs";
import {beforeEach,expect,test,vi} from "vitest";
import {condicoes} from "./termos";
import {cpfValido,explicar,FalhaCompra,formatarCpf,lerAssinatura,lerEndereco,lerEstado,lerPix} from "./cobranca";

const pedido="11111111-2222-4333-8444-555555555555";
const bruto={pedido_id:pedido,qr_code:"000201FICTICIO",qr_code_base64:"iVBORw0KGgo=",expira_em:"2030-01-01T12:00:00Z"};
// 529.982.247-25 é o exemplo público da conta dos dígitos, sem dono.
test("CPF: dígitos conferidos e máscara enquanto digita",()=>{
  expect(cpfValido("529.982.247-25")).toBe(true);
  for(const ruim of ["529.982.247-24","111.111.111-11","5299822472","","abc"]) expect(cpfValido(ruim),ruim).toBe(false);
  expect(["5299","5299822","5299822472","52998224725999"].map(formatarCpf)).toEqual(["529.9","529.982.2","529.982.247-2","529.982.247-25"]);
});
test("o Pix só aparece com o código inteiro e bem formado",()=>{
  expect(lerPix(bruto)).toEqual({pedido,codigo:bruto.qr_code,imagem:bruto.qr_code_base64,expira:bruto.expira_em});
  for(const troca of [{pedido_id:"x"},{qr_code:"999"},{qr_code_base64:'"><script>'},{expira_em:"ontem"}]) expect(()=>lerPix({...bruto,...troca})).toThrow(FalhaCompra);
  expect(()=>lerPix(null)).toThrow(FalhaCompra);
});
test("estado desconhecido nunca vira pago",()=>{
  expect(lerEstado({status:"approved"})).toBe("approved");
  expect(lerEstado({status:"in_process"})).toBe("pending");
  expect(lerEstado({status:"charged_back"})).toBe("refunded");
  for(const s of ["pago","APPROVED",undefined,true]) expect(()=>lerEstado({status:s})).toThrow(FalhaCompra);
});
test("o cartão só leva ao checkout do Mercado Pago",()=>{
  const certo="https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=abc";
  expect(lerEndereco({url:certo})).toBe(certo);
  for(const url of ["https://www.mercadopago.com.br.golpe.test/subscriptions/checkout","http://www.mercadopago.com.br/subscriptions/checkout","https://a@www.mercadopago.com.br/subscriptions/checkout","https://www.mercadopago.com.br/outra","javascript:alert(1)",undefined])
    expect(()=>lerEndereco({url}),String(url)).toThrow(FalhaCompra);
});
test("assinatura: vencida ou sem data não libera",()=>{
  const agora=Date.parse("2027-01-01T00:00:00Z"),ate="2027-02-01T00:00:00Z";
  expect(lerAssinatura({ativa:true,plano:"anual",ate},agora)).toEqual({ativa:true,plano:"anual",ate});
  expect(lerAssinatura({ativa:true,plano:"outro",ate},agora).plano).toBeNull();
  for(const v of [{ativa:true,plano:"anual",ate:null},{ativa:true,plano:"anual",ate:"2026-12-31T00:00:00Z"},{ativa:false,plano:null,ate:null}]) expect(lerAssinatura(v,agora).ativa).toBe(false);
  expect(lerAssinatura({ativa:true,plano:"anual",ate,renova:true,desistir_ate:ate},agora)).toEqual({ativa:true,plano:"anual",ate,renova:true,desistirAte:ate});
  expect(lerAssinatura({ativa:false,plano:null,ate:null,renova:true},agora)).toEqual({ativa:false,plano:null,ate:null,renova:true});
  expect(()=>lerAssinatura("sim")).toThrow(FalhaCompra);
});
test("cada recusa do servidor tem uma explicação própria",()=>{
  const fonte=readFileSync("src/vendas/cobranca.ts","utf8"),geral=explicar(new Error("x"));
  for(const c of ["sessao","confirme_email","cpf","plano","plano_existente","pedido_em_andamento","limite","vendas_fechadas","indisponivel","recusado","condicoes","sem_plano","sem_renovacao","prazo","devolucao_pendente","falha_ao_gerenciar"]) expect(explicar(new FalhaCompra(c)),c).not.toBe(geral);
  expect(explicar(new FalhaCompra("falha_no_pagamento"))).toBe(geral);
  expect(fonte).not.toMatch(/pagamento (foi )?(aprovado|confirmado)/i);
});
test("a compra não guarda, não registra e não põe o CPF no endereço",()=>{
  for(const f of ["cobranca.ts","servico.ts","usarCompra.ts","Checkout.tsx","Gerenciar.tsx"]) expect(readFileSync("src/vendas/"+f,"utf8"),f).not.toMatch(/localStorage|sessionStorage|console\.|gravar\(|gtag|sendBeacon|history\./);
  const chamadas=[...readFileSync("src/vendas/servico.ts","utf8").matchAll(/chamar\("([^"]+)",(\{[^}]*\})/g)].map(m=>m[1]+m[2]);
  expect(chamadas).toEqual(['criar-pix{plano,cpf:cpf.replace(/\\D/g,""),...aceite}',"criar-pix{pedido_id:pedido}","criar-checkout{plano,...aceite}","gerenciar-assinatura{acao}"]);
});

const invocar=vi.fn(),rpc=vi.fn();let sessao:object|null={};
vi.mock("../treino/imagens",async original=>({...await original<object>(),contaPed:()=>({url:"https://teste.invalid",chave:"publica"})}));
vi.mock("../treino/PainelConta",()=>({iniciar:()=>({auth:{getSession:async()=>({data:{session:sessao}})},functions:{invoke:invocar},rpc})}));
beforeEach(()=>{invocar.mockReset();rpc.mockReset();sessao={}});
const recusa=(status:number,corpo:unknown)=>({data:null,error:{context:Response.json(corpo,{status})}});
test("servidor: envia o contrato, lê o erro e não chama nada sem sessão",async()=>{
  const {servico}=await import("./servico");
  invocar.mockResolvedValueOnce({data:bruto,error:null});
  await servico.criarPix("anual","529.982.247-25");
  expect(invocar).toHaveBeenLastCalledWith("criar-pix",{body:{plano:"anual",cpf:"52998224725",aceite_confirmado:true,aceite_termos_versao:condicoes.versao}});
  invocar.mockResolvedValueOnce(recusa(409,{erro:"plano_existente"}));
  await expect(servico.criarCartao("mensal")).rejects.toMatchObject({codigo:"plano_existente"});
  invocar.mockResolvedValueOnce(recusa(401,{message:"jwt"}));
  await expect(servico.criarCartao("mensal")).rejects.toMatchObject({codigo:"sessao"});
  invocar.mockResolvedValueOnce({data:null,error:new Error("rede")});
  await expect(servico.consultarPix(pedido)).rejects.toMatchObject({codigo:"falha"});
  rpc.mockResolvedValueOnce({data:null,error:{code:"PGRST202"}});
  await expect(servico.assinatura()).rejects.toMatchObject({codigo:"falha"});
  invocar.mockClear();sessao=null;
  await expect(servico.criarPix("anual","52998224725")).rejects.toMatchObject({codigo:"sessao"});
  expect(invocar).not.toHaveBeenCalled();
});
test("renovação antecipada: só com a palavra do servidor, e a devolução diz o que sobra",()=>{
  const agora=Date.parse("2027-01-28T00:00:00Z"),ate="2027-02-01T00:00:00Z",desde="2027-01-25T00:00:00Z";
  const a=lerAssinatura({ativa:true,plano:"mensal",ate,meio:"pix",renovar:true,renovar_desde:desde,desistir_centavos:7980,desistir_resta:null},agora);
  expect(a).toEqual({ativa:true,plano:"mensal",ate,meio:"pix",renovar:true,renovarDesde:desde,desistirCentavos:7980});
  expect(lerAssinatura({ativa:true,plano:"mensal",ate,renovar:true},agora).renovar).toBeUndefined();
  expect(lerAssinatura({ativa:true,plano:"mensal",ate,meio:"boleto",renovar_desde:desde,desistir_resta:ate},agora)).toEqual({ativa:true,plano:"mensal",ate,renovar:false,renovarDesde:desde,desistirResta:ate});
});

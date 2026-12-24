import { PRECOS, type IdPlano } from "./precos.ts";

/** Eventos já confirmados. fimEm é a data civil de acesso (AAAA-MM-DD), não o instante do webhook. */
export type EventoEmailPed = { nome?: string | null; plano: IdPlano } & (
  | { tipo: "compra" | "renovacao"; meio: "pix" | "cartao"; fimEm: string }
  | { tipo: "vencimento"; fimEm: string }
  | { tipo: "cancelamento"; fimEm?: string }
  | { tipo: "reembolso" }
);

export function saudacao(nome?: string | null) {
  const primeiro = nome?.normalize("NFC").trim().split(/\s+/, 1)[0];
  if (!primeiro || !/^\p{L}[\p{L}’'-]{1,19}$/u.test(primeiro)) return "Oi!";
  const apelido = primeiro[0].toLocaleUpperCase("pt-BR") + primeiro.slice(1).toLocaleLowerCase("pt-BR");
  return "Oi, " + apelido + "!";
}

function dataCivil(data: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("data_de_acesso_invalida");
  const dia = new Date(data + "T00:00:00Z");
  if (!Number.isFinite(dia.valueOf()) || dia.toISOString().slice(0,10) !== data) {
    throw new Error("data_de_acesso_invalida");
  }
  return dia.toLocaleDateString("pt-BR", { dateStyle: "long", timeZone: "UTC" });
}

function mensagem(e: EventoEmailPed) {
  if (!Object.hasOwn(PRECOS, e.plano)) throw new Error("plano_invalido");
  const plano = "plano " + e.plano;
  switch (e.tipo) {
    case "compra":
    case "renovacao": {
      if (e.meio !== "pix" && e.meio !== "cartao") throw new Error("meio_de_pagamento_invalido");
      const renovou = e.tipo === "renovacao";
      const meio = e.meio === "pix" ? "via Pix" : "no cartão";
      return {
        assunto: renovou ? "Sua assinatura do Ped Questões foi renovada" : "Seu acesso ao Ped Questões está liberado",
        paragrafos: [
          renovou ? "Agradecemos por continuar estudando com a gente!" : "Agradecemos por escolher o Ped Questões para estudar Pediatria!",
          "O pagamento " + meio + " foi aprovado. Seu " + plano + " está ativo até " + dataCivil(e.fimEm) + ".",
          renovou ? "Se quiser rever o ritmo de estudo, abra seu cronograma." :
            "Para começar, experimente montar seu cronograma com a data da prova e o tempo que você tem para estudar.",
        ],
        link: "https://pedquestoes.com.br/#/cronograma",
      };
    }
    case "vencimento":
      return {
        assunto: "Um lembrete sobre seu acesso ao Ped Questões",
        paragrafos: [
          "O período atual do seu " + plano + " termina em " + dataCivil(e.fimEm) + ".",
          "Queremos avisar você com antecedência para você poder organizar os próximos dias de estudo.",
        ],
      };
    case "cancelamento":
      return {
        assunto: "Cancelamento confirmado no Ped Questões",
        paragrafos: [
          "O cancelamento do seu " + plano + " foi confirmado." +
            (e.fimEm === undefined ? "" : " Seu acesso continua até " + dataCivil(e.fimEm) + "."),
          "Agradecemos pelo tempo que você passou estudando com a gente. Se quiser voltar, a porta fica aberta.",
        ],
      };
    case "reembolso":
      return {
        assunto: "Reembolso confirmado no Ped Questões",
        paragrafos: [
          "O Mercado Pago confirmou o reembolso do pagamento do seu " + plano + ".",
          "Agradecemos por ter experimentado o Ped Questões.",
        ],
      };
    default:
      throw new Error("evento_de_email_invalido");
  }
}

function escapar(t: string) {
  return t.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replaceAll('"',"&quot;").replaceAll("'","&#39;");
}
export const ASSINATURA = "Um abraço,\nEquipe Ped Questoes";
export const bloco = (conteudo: string) => '<p style="margin:0 0 14px">' + conteudo + '</p>';
/** A folha de toda carta do Ped. O corpo já chega em HTML escapado. */
export const moldura = (assunto: string, corpo: string) => `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(assunto)}</title></head>
<body style="margin:0;background:#fff">
<div style="max-width:560px;padding:16px 14px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.55;color:#3b2a3a">
${corpo}
</div></body></html>`;

/** Carta pessoal como no Orto. Sem valores, identificadores, imagens externas ou rastreadores. */
export function emailPed(e: EventoEmailPed) {
  const { assunto, paragrafos, link } = mensagem(e);
  const partes = [saudacao(e.nome), ...paragrafos];
  const texto = [...partes, ...(link ? [link] : []), ASSINATURA].join("\n\n");
  const corpo = [
    ...partes.map(t => bloco(escapar(t))),
    ...(link ? [bloco('<a href="' + link + '" style="color:#17665d">Abrir meu cronograma</a>')] : []),
    bloco(escapar(ASSINATURA).replace("\n","<br>")),
  ].join("\n");
  return { assunto, texto, html: moldura(assunto, corpo) };
}

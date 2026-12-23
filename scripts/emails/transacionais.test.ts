import { expect, it } from "vitest";
import { emailPed, type EventoEmailPed } from "../../supabase/functions/_shared/emails-ped.ts";
import { PRECOS, type IdPlano } from "../../supabase/functions/_shared/precos.ts";

const fimEm = "2028-02-29";

it("entrega cartas pessoais equivalentes em HTML e texto para cada plano e evento", () => {
  for (const plano of Object.keys(PRECOS) as IdPlano[]) {
    const eventos: EventoEmailPed[] = [
      { tipo: "compra", meio: "pix", plano, fimEm },
      { tipo: "compra", meio: "cartao", plano, fimEm },
      { tipo: "renovacao", meio: "pix", plano, fimEm },
      { tipo: "renovacao", meio: "cartao", plano, fimEm },
      { tipo: "vencimento", plano, fimEm },
      { tipo: "cancelamento", plano, fimEm },
      { tipo: "cancelamento", plano },
      { tipo: "reembolso", plano },
    ];
    for (const evento of eventos) {
      const carta = emailPed({ ...evento, nome: "  ÉRICA Oliveira " });
      expect(carta.assunto).toContain("Ped Questões");
      expect(carta.html).not.toMatch(/<img|<script|<button/i);
      for (const parte of [carta.html, carta.texto]) {
        expect(parte).toContain("Oi, Érica!");
        expect(parte).toContain("plano " + plano);
        expect(parte).toContain("Tales, do Ped Questões");
        expect(parte).not.toMatch(/R\$|Oliveira|Orto|undefined|null/);
        expect(parte.includes("29 de fevereiro de 2028")).toBe("fimEm" in evento);
        expect(parte.match(/https:\/\/pedquestoes\.com\.br\/#\/cronograma/g) ?? []).toHaveLength("meio" in evento ? 1 : 0);
        if ("meio" in evento) expect(parte).toContain(evento.meio === "pix" ? "via Pix" : "no cartão");
      }
    }
  }
});

it("omite nomes suspeitos e escapa nomes com apóstrofo sem coletar o sobrenome", () => {
  const evento = { tipo: "reembolso", plano: "mensal" } as const;
  for (const nome of [null, "", "email@example.com", "<img src=x>", "https://example.com", "12345678"]) {
    const carta = emailPed({ ...evento, nome });
    expect(carta.texto.startsWith("Oi!\n")).toBe(true);
    expect(carta.html).not.toMatch(/<img|example\.com|12345678/);
  }
  expect(emailPed({ ...evento, nome: "D'Ávila" }).html).toContain("D&#39;ávila");
});

it("recusa eventos inválidos em vez de enviar confirmações incorretas", () => {
  const e = { tipo: "compra", plano: "mensal", meio: "pix", fimEm } as const;
  for (const valor of ["2027-02-29","2027-04-31","2027-02-28T03:00:00Z",""]) {
    expect(() => emailPed({ ...e, fimEm: valor })).toThrow("data_de_acesso_invalida");
  }
  for (const alteracao of [{plano:"toString"}, {meio:"boleto"}, {tipo:"pendente"}]) {
    expect(() => emailPed({ ...e, ...alteracao } as EventoEmailPed)).toThrow();
  }
});

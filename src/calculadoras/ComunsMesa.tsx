import type { Fonte } from "../../nucleo/dosesPediatricas";
export const fmt = (n: number) =>
  Number(n.toPrecision(14)).toLocaleString("pt-BR", {
    maximumFractionDigits: 6,
    roundingMode: "floor",
  } as Intl.NumberFormatOptions);
export const intervalo = (ns: number[]) => ns.map(fmt).join(" a ");
export function Selo({ fonte }: { fonte: Fonte[] | Fonte }) {
  const grupos = new Map<string, Set<string>>();
  for (const x of Array.isArray(fonte) ? fonte : [fonte]) {
    const nome = x.obra
      .replace("USP 2023: Pronto-Socorro (ICr HCFMUSP), 4a ed.", "USP 2023, 4ª ed.")
      .replace("SOPERJ 2023: Urgências e emergências pediátricas", "SOPERJ 2023")
      .replace("Tratado de Pediatria SBP, 6a ed., vol. ", "SBP, 6ª ed., v. ");
    const rotulo = nome + (x.ano && !nome.includes(String(x.ano)) ? ", " + x.ano : "");
    if (!grupos.has(rotulo)) grupos.set(rotulo, new Set());
    if (x.pagina) grupos.get(rotulo)!.add(String(x.pagina));
  }
  return (
    <small className="ms-fonte">
      {Array.from(grupos, ([nome, p]) => nome + (p.size ? ", p. " + [...p].join(", ") : "")).join(" · ")}
    </small>
  );
}
export function SimNao({ nome, valor, mudar }: { nome: string; valor?: boolean; mudar: (v: boolean) => void }) {
  return (
    <div className="ms-sn" role="group" aria-label={nome}>
      <span>{nome}</span>
      {[true, false].map((b) => (
        <button key={String(b)} aria-pressed={valor === b} onClick={() => mudar(b)}>
          {b ? "Sim" : "Não"}
        </button>
      ))}
    </div>
  );
}
export function Confirma({ nome, valor, mudar }: { nome: string; valor?: boolean; mudar: (v: boolean) => void }) {
  return (
    <label className="ms-check">
      <input type="checkbox" checked={!!valor} onChange={(e) => mudar(e.target.checked)} />
      {nome}
    </label>
  );
}
export type Pessoa = { peso: number; meses: number };

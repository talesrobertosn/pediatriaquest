export function inicioEmMeses(idade: string): number | undefined {
  if (idade === "Ao nascer") return 0;
  const partes = /^(\d+)(?: a \d+)? (mês|meses|anos?)$/i.exec(idade);
  return partes ? Number(partes[1]) * (partes[2].startsWith("ano") ? 12 : 1) : undefined;
}
